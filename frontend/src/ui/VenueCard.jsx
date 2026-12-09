import { price, rating, titleCase, wait } from "../format";
import { href } from "../router";
import Reasons from "./Reasons";
import ScoreBadge from "./ScoreBadge";
import VenuePhoto from "./VenuePhoto";

// One venue in a list. The whole card is one link to the venue profile.
// Missing facts are left out of each line, so there is never a stray "·" or "null".
export default function VenueCard({ venue, reasonLimit = 2 }) {
  const facts = [titleCase(venue.amenity), venue.borough, price(venue.price_tier)].filter(Boolean);
  const distance = venue.distance_km !== null && venue.distance_km !== undefined ? `${venue.distance_km} km` : "";
  const live = [distance, wait(venue.wait_minutes), rating(venue.google_rating, venue.google_review_count)].filter(Boolean);
  const closedTonight = venue.open_tonight === false;
  return (
    <a className="venue-card venue-card-with-photo" href={href("/venue", { osm_id: venue.osm_id })}>
      <VenuePhoto venue={venue} />
      <div className="venue-card-body">
      <div className="venue-card-top">
        <h3 className="venue-name">{venue.name}</h3>
        <ScoreBadge score={venue.score} size="sm" />
      </div>
      {facts.length > 0 && <p className="venue-facts">{facts.join(" · ")}</p>}
      {(venue.tonight_hours || live.length > 0) && (
        <p className="venue-live">
          {venue.tonight_hours && (
            <span className={closedTonight ? "hours-closed" : "hours-open"}>{venue.tonight_hours}</span>
          )}
          {venue.tonight_hours && live.length > 0 && " · "}
          {live.join(" · ")}
        </p>
      )}
      {reasonLimit > 0 && <Reasons reasons={venue.reasons} limit={reasonLimit} />}
      </div>
    </a>
  );
}
