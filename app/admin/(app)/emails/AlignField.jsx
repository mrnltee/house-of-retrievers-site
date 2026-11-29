"use client";

/** Left, centred (the house look) or right-aligned wording; the logo, QR and button stay centred. */
export default function AlignField({ value, onChange }) {
  const current = value === "left" || value === "right" ? value : "center";
  return (
    <fieldset className="field align-field">
      <legend className="field-head">Text alignment <small>Left reads better for lists and guidelines. The logo, QR and button stay centred.</small></legend>
      <input type="hidden" name="align" value={current} />
      <div className="segmented" role="radiogroup" aria-label="Text alignment">
        {[["left", "Left"], ["center", "Centred"], ["right", "Right"]].map(([key, label]) => (
          <label key={key} className={current === key ? "is-on" : ""}>
            <input type="radio" name="alignChoice" value={key} checked={current === key} onChange={() => onChange(key)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
