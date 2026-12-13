/** An on/off switch with its text label beside it. */
export default function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="switch"
      onClick={onChange}
    >
      <span className="switch--track" aria-hidden="true">
        <span className="switch--thumb" />
      </span>
      <span className="switch--label">{label}</span>
    </button>
  );
}
