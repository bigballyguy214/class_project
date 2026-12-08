import { arrowSelect } from "./ChipGroup";

// A row of equal segments where exactly one is selected. For inputs with 5 or fewer options.
// Tab reaches each segment, Space or Enter picks it, arrow keys move the selection.
export default function Segmented({ label, options, value, onChange, format = (option) => option, hint }) {
  return (
    <fieldset className="segmented-group">
      <legend>{label}</legend>
      <div className="segmented" role="radiogroup" aria-label={label}
        onKeyDown={(event) => arrowSelect(event, options, onChange)}>
        {options.map((option) => (
          <button
            type="button"
            key={String(option)}
            role="radio"
            aria-checked={option === value}
            className={`segment ${option === value ? "segment-on" : ""}`}
            onClick={() => onChange(option)}
          >
            {format(option)}
          </button>
        ))}
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </fieldset>
  );
}
