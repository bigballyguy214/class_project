# Nightlife Autopilot — Group 7

Flask app with one HTML page. Input preferences, get a sorted list of venues scored by [Litwee/Model](https://github.com/Litwee/Model). Fitting stays in that repository. Venue rows come from the Railway Postgres `Project` database.

```bash
python3 app.py
```

Set `DATABASE_URL` in a local `.env` file (gitignored). Do not commit it. Open http://localhost:8000.
