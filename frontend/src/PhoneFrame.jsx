import { useEffect, useRef } from "react";
import "./PhoneFrame.css";

// On a laptop the app is shown inside a phone, because it is designed as a phone app.
// The frame loads this same page in an iframe 390px wide, so every screen lays out exactly as on a phone.
// On a real phone this component is never used (see main.jsx).
export default function PhoneFrame() {
  const frame = useRef(null);
  const start = useRef(window.location.pathname + (window.location.hash || "#/tonight"));

  useEffect(() => {
    // Keep the address bar in step with the screen shown inside the phone, so links can be copied and shared.
    function copyHashUp() {
      const inner = frame.current.contentWindow.location.hash;
      if (inner !== window.location.hash) window.history.replaceState(null, "", inner);
    }
    function watchInner() {
      frame.current.contentWindow.addEventListener("hashchange", copyHashUp);
      copyHashUp();
    }
    // If someone edits the address bar by hand, send the phone there.
    function copyHashDown() {
      const inner = frame.current.contentWindow.location;
      if (inner.hash !== window.location.hash) inner.replace(window.location.pathname + window.location.hash);
    }
    const element = frame.current;
    element.addEventListener("load", watchInner);
    window.addEventListener("hashchange", copyHashDown);
    return () => {
      element.removeEventListener("load", watchInner);
      window.removeEventListener("hashchange", copyHashDown);
    };
  }, []);

  return (
    <div className="stage">
      <div className="phone">
        <iframe ref={frame} className="phone-screen" src={start.current} title="Nightlife Autopilot" />
      </div>
      <p className="stage-note">Nightlife Autopilot is a phone app. Open this link on your phone to use it full screen.</p>
    </div>
  );
}
