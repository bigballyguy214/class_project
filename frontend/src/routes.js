// Every screen in the app. `tab` puts it in the tab bar, with that icon.
import Admin from "./screens/Admin";
import Browse from "./screens/Browse";
import Leaderboard from "./screens/Leaderboard";
import Owner from "./screens/Owner";
import Preferences from "./screens/Preferences";
import Scout from "./screens/Scout";
import Tonight from "./screens/Tonight";
import VenueProfile from "./screens/VenueProfile";

export const ROUTES = [
  { path: "/tonight", label: "Tonight", tab: "sparkle", Screen: Tonight },
  { path: "/browse", label: "Browse", tab: "search", Screen: Browse },
  { path: "/scout", label: "Scout", tab: "binoculars", Screen: Scout },
  { path: "/ranks", label: "Ranks", tab: "trophy", Screen: Leaderboard },
  { path: "/owner", label: "Venues", tab: "store", Screen: Owner },
  { path: "/prefs", label: "Set the vibe", Screen: Preferences },
  { path: "/venue", label: "Venue", Screen: VenueProfile },
  { path: "/admin", label: "Review claims", Screen: Admin },
];
