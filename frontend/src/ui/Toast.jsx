import { useEffect, useState } from "react";

// One short message at the bottom of the screen that goes away after 4 seconds.
// const { toast, show } = useToast();  ...  show("Report sent");  ...  {toast}
// Optional action: show("Report not sent.", { label: "Retry", onClick: submit })
export function useToast() {
  const [note, setNote] = useState(null);
  useEffect(() => {
    if (!note) return undefined;
    const timer = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(timer);
  }, [note]);
  const show = (message, action) => setNote(message ? { message, action } : null);
  // The status region stays mounted so screen readers announce each new message.
  const toast = (
    <div className="toast-region" role="status">
      {note && (
        <div className="toast">
          <span>{note.message}</span>
          {note.action && (
            <button type="button" className="button button-text"
              onClick={() => { setNote(null); note.action.onClick(); }}>
              {note.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
  return { toast, show };
}
