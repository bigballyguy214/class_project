import { useEffect, useRef, useState } from "react";
import { price, titleCase } from "../format";
import ChipGroup, { MultiChipGroup } from "../ui/ChipGroup";
import Icon from "../ui/Icon";
import Segmented from "../ui/Segmented";

// The six filters. `key` is the URL and API parameter, `name` the label on screen.
export const SECTIONS = [
  { key: "open", name: "Open tonight" }, // first: the quickest way to rule out places that are closed
  { key: "borough", name: "Borough" },
  { key: "genre", name: "Music" },
  { key: "vibe", name: "Vibe" },
  { key: "price", name: "Price" },
  { key: "amenity", name: "Type" },
];

// Music and vibe can hold several values. In the URL they are joined with "|" (no option contains one).
export const MULTI_FILTERS = ["genre", "vibe"];
export const splitValues = (value) => (value ? value.split("|") : []);

// How a chosen filter value reads on a chip: the value, or "Music (3)" when several are on.
export function valueLabel(key, value) {
  if (MULTI_FILTERS.includes(key)) {
    const values = splitValues(value);
    const name = SECTIONS.find((section) => section.key === key).name;
    return values.length > 1 ? `${name} (${values.length})` : values[0];
  }
  if (key === "price") return price(Number(value));
  if (key === "amenity") return titleCase(value);
  if (key === "open") return "Open tonight";
  return value;
}

// Open/close state for the phone sheet: Esc closes it, Tab stays inside it, and focus goes back to the button that opened it.
export function useSheet() {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState("");
  const panel = useRef(null);
  const opener = useRef(null);

  function show(section = "") {
    opener.current = document.activeElement;
    setTarget(section);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    opener.current?.focus();
  }

  useEffect(() => {
    if (!open) return undefined;
    const sheet = panel.current;
    sheet.focus({ preventScroll: true });
    if (target) sheet.querySelector(`[data-section="${target}"]`)?.scrollIntoView({ block: "start" });
    document.body.style.overflow = "hidden";

    function onKey(event) {
      if (event.key === "Escape") return close();
      if (event.key !== "Tab") return;
      const items = [...sheet.querySelectorAll("button, select, input, a[href]")].filter((item) => !item.disabled);
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === sheet)) {
        last.focus();
        event.preventDefault();
      } else if (!event.shiftKey && active === last) {
        first.focus();
        event.preventDefault();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return { open, show, close, panel };
}

// The filter controls. A bottom sheet on phones, a fixed panel beside the list from 768px (see Browse.css).
export default function BrowseFilters({ sheet, choices, choicesError, filters, savedOnly, onChange, onReset, total }) {
  const options = choices && {
    borough: choices.boroughs,
    genre: choices.primary_genre_pref,
    vibe: choices.preferred_vibe,
    amenity: choices.amenities,
  };
  const anyOn = SECTIONS.some((section) => filters[section.key]);
  // Tapping the chosen option again clears it.
  const pick = (key) => (option) => onChange(key, String(option) === filters[key] ? "" : String(option));
  // Multi-select: the sheet stays open, so several genres can be picked in one go.
  const pickMany = (key) => (values) => onChange(key, values.join("|"));
  const showLabel = total === null ? "Show places" : `Show ${total.toLocaleString()} ${total === 1 ? "place" : "places"}`;

  return (
    <>
      {sheet.open && <div className="filter-backdrop" onClick={sheet.close} />}
      <aside
        ref={sheet.panel}
        tabIndex={-1}
        className={`filter-panel ${sheet.open ? "is-open" : ""}`}
        aria-label="Filters"
        role={sheet.open ? "dialog" : undefined}
        aria-modal={sheet.open || undefined}
      >
        <div className="filter-grab" aria-hidden="true" />
        <div className="filter-head">
          <h2>Filters</h2>
          <button type="button" className="filter-close" aria-label="Close filters" onClick={sheet.close}>
            <Icon name="x" />
          </button>
        </div>

        <div className="filter-body">
          {!choices && <p className="meta">{choicesError ? "Could not load the filter options." : "Loading options…"}</p>}
          {choices && (
            <>
              <div data-section="open" className="filter-section">
                <ChipGroup label="Hours" options={["1"]} value={filters.open} onChange={pick("open")} format={() => "Open tonight"} />
              </div>
              <div data-section="saved" className="filter-section">
                <ChipGroup label="Saved" options={["1"]} value={savedOnly ? "1" : ""}
                  onChange={() => onChange("saved", savedOnly ? "" : "1")} format={() => "Saved on this device"} />
              </div>
              <div data-section="borough" className="filter-section">
                <ChipGroup label="Borough" options={options.borough} value={filters.borough} onChange={pick("borough")} />
              </div>
              <div data-section="genre" className="filter-section">
                <MultiChipGroup label="Music (pick any)" options={options.genre} value={splitValues(filters.genre)}
                  onChange={pickMany("genre")} />
                <p className="meta">Shows venues playing any of them. Music is known for about 1 in 4 venues.</p>
              </div>
              <div data-section="vibe" className="filter-section">
                <MultiChipGroup label="Vibe (pick any)" options={options.vibe} value={splitValues(filters.vibe)}
                  onChange={pickMany("vibe")} />
              </div>
              <div data-section="price" className="filter-section">
                <Segmented label="Price" options={[1, 2, 3, 4]} value={Number(filters.price) || null} onChange={pick("price")} format={price} />
              </div>
              <div data-section="amenity" className="filter-section">
                <ChipGroup label="Type" options={options.amenity} value={filters.amenity} onChange={pick("amenity")} format={titleCase} />
              </div>
            </>
          )}
        </div>

        <div className="filter-foot">
          <button type="button" className="button button-primary filter-show" onClick={sheet.close}>{showLabel}</button>
          <button type="button" className="button button-text" onClick={onReset} disabled={!anyOn}>Reset</button>
        </div>
      </aside>
    </>
  );
}
