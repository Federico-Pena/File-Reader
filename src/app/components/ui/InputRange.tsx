interface InputRangeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function InputRange({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
  disabled,
}: InputRangeProps) {
  return (
    <label
      className={`flex w-full flex-col gap-1.5 text-xs text-muted-foreground ${
        disabled ? "opacity-60" : ""
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span>{label}</span>
        <span className="tabular-nums text-foreground">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
      />
    </label>
  );
}
