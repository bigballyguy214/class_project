"""Review venue owners' verification claims.
Run from the repo root:
  python3 scripts/review_owner_claims.py                 # list claims waiting for review
  python3 scripts/review_owner_claims.py approve 12      # approve claim 12
  python3 scripts/review_owner_claims.py reject 12 "Could not reach the venue"
Uses DATABASE_URL from .env.

Before approving, check the claim: call the venue's public phone number and ask for the person by name,
or confirm the email is on the venue's own website domain. Approving lets that browser post updates for the venue.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import db

with db.connect() as connection:
    connection.execute(open("sql/003_owner_claims.sql").read())

    if len(sys.argv) == 1:
        claims = connection.execute(
            """SELECT c.id, c.osm_id, v.name AS venue, c.owner_name, c.email, c.role, c.proof, c.created_at
               FROM owner_claims c LEFT JOIN venues v USING (osm_id)
               WHERE c.status = 'pending' ORDER BY c.created_at"""
        ).fetchall()
        if not claims:
            print("No claims waiting for review")
        for claim in claims:
            print(f"#{claim['id']}  {claim['venue']} ({claim['osm_id']})  sent {claim['created_at']:%Y-%m-%d %H:%M}")
            print(f"    {claim['owner_name']}, {claim['role']}, {claim['email']}")
            print(f"    Proof: {claim['proof']}")
        sys.exit(0)

    if len(sys.argv) < 3 or sys.argv[1] not in ("approve", "reject") or not sys.argv[2].isdigit():
        sys.exit(__doc__)
    status = "approved" if sys.argv[1] == "approve" else "rejected"
    note = sys.argv[3] if len(sys.argv) > 3 else None
    row = connection.execute(
        """UPDATE owner_claims SET status = %s, review_note = %s, reviewed_at = now()
           WHERE id = %s RETURNING id, owner_name, osm_id""",
        (status, note, int(sys.argv[2])),
    ).fetchone()
    if not row:
        sys.exit(f"No claim #{sys.argv[2]}")
    print(f"Claim #{row['id']} ({row['owner_name']}, {row['osm_id']}) is now {status}")
