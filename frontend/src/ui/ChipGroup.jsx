import Icon from "./Icon";

// Move focus and the selection with the arrow keys, like a group of radio buttons.
export function arrowSelect(event, options, onChange) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const radios = [...event.currentTarget.querySelectorAll('[role="radio"]')];
  const from = radios.indexOf(event.target); // step from the focused option
  const next = (Math.max(from, 0) + step + options.length) % options.length;
  radios[next].focus();
  onChange(options[next]);
}

// Wrapping chips where one is selected: for single-select inputs with more than 5 options.
// Optional: `hint` (line under the chips), `allowNone` (tapping the selected chip clears it, sends null).
export default function ChipGroup({ label, options, value, onChange, format = (option) => option, hint, allowNone }) {
  const pick = (option) => onChange(allowNone && option === value ? null : option);
  return (
    <fieldset className="chip-group">
      <legend>{label}</legend>
      <div className="chips" role="radiogroup" aria-label={label}
        onKeyDown={(event) => arrowSelect(event, options, onChange)}>
        {options.map((option) => {
          const on = option === value;
          return (
            <button type="button" key={String(option)} role="radio" aria-checked={on}
              className={`chip ${on ? "chip-on" : ""}`} onClick={() => pick(option)}>
              {on && <Icon name="check" size={16} />}
              {format(option)}
            </button>
          );
        })}
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </fieldset>
  );
}
