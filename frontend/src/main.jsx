import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import PhoneFrame from "./PhoneFrame.jsx";
import "./index.css";

const WIDE = window.matchMedia("(min-width: 768px)");
const insideFrame = window.self !== window.top;
if (insideFrame) document.documentElement.classList.add("in-phone"); // hides the scrollbar, as on a phone

// Phones get the app full screen. Wider screens get the same app inside a phone frame.
function Root() {
  const [wide, setWide] = useState(WIDE.matches);
  useEffect(() => {
    const onChange = () => setWide(WIDE.matches);
    WIDE.addEventListener("change", onChange);
    return () => WIDE.removeEventListener("change", onChange);
  }, []);
  return wide && !insideFrame ? <PhoneFrame /> : <App />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
