// Every screen in the app. `tab` puts it in the tab bar, with that icon.
import Preferences from "./screens/Preferences";
import Tonight from "./screens/Tonight";
import VenueProfile from "./screens/VenueProfile";

export const ROUTES = [
  { path: "/tonight", label: "Tonight", tab: "sparkle", Screen: Tonight },
  { path: "/prefs", label: "Set the vibe", Screen: Preferences },
  { path: "/venue", label: "Venue", Screen: VenueProfile },
];
