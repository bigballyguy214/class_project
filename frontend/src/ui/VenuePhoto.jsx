import { useEffect, useState } from "react";
import { getJSON } from "../api";
import "./VenuePhoto.css";

// Whether the server has Google photos set up. Asked once per visit and shared by every photo.
let photosOn = null;
function usePhotosOn() {
  const [on, setOn] = useState(photosOn instanceof Promise ? false : Boolean(photosOn));
  useEffect(() => {
    if (photosOn === null) photosOn = getJSON("/api/choices").then((choices) => Boolean(choices.photos)).catch(() => false);
    let current = true;
    Promise.resolve(photosOn).then((value) => current && setOn(value));
    return () => {
      current = false;
    };
  }, []);
  return on;
}

// A colour pair per vibe, so the drawn cover still says something about the place.
const COVERS = {
  "High-energy dance floor": ["#7C3AED", "#DB2777"],
  "Chill lounge": ["#0E7490", "#1E3A8A"],
  "Live music/performance": ["#B45309", "#9F1239"],
  "Underground/experimental": ["#334155", "#4C1D95"],
};
const PLAIN = ["#1F2937", "#374151"];

const initials = (name) =>
  (name || "?").split(/\s+/).filter((word) => /^[A-Za-z0-9]/.test(word)).slice(0, 2).map((word) => word[0].toUpperCase()).join("");

// The venue's Google photo when there is one; otherwise (or until it loads) a cover drawn from its name and vibe.
// `size` is "thumb" (list cards) or "hero" (top pick and venue profile).
export default function VenuePhoto({ venue, size = "thumb" }) {
  const on = usePhotosOn();
  const [state, setState] = useState("loading"); // loading, shown, failed
  const [from, to] = COVERS[venue.vibe] || PLAIN;
  const tryPhoto = on && venue.google_place_id && state !== "failed";
  return (
    <div className={`venue-photo venue-photo-${size}`} style={{ "--from": from, "--to": to }}>
      <span className="venue-photo-initials" aria-hidden="true">{initials(venue.name)}</span>
      {tryPhoto && (
        <img
          src={`/api/photo?osm_id=${encodeURIComponent(venue.osm_id)}`}
          alt={`Photo of ${venue.name}`}
          loading="lazy"
          className={state === "shown" ? "is-shown" : ""}
          onLoad={() => setState("shown")}
          onError={() => setState("failed")}
        />
      )}
    </div>
  );
}
