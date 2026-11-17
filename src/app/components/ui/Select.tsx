import { Fragment, useId } from "react";
import { ChevronDownIcon } from "./Icons";

interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
  group?: string;
}

interface SelectProps {
  label: string;
  placeholder?: string;
  value?: string;
  onChange: (value: string | undefined) => void;
  options: SelectOption[];
  id?: string;
  disabled?: boolean;
  placement?: "top" | "bottom";
}

export function Select({
  label,
  placeholder,
  value,
  onChange,
  options,
  id,
  disabled,
  placement = "bottom",
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  const groups = new Map<string, SelectOption[]>();
  for (const option of options) {
    const group = option.group ?? "";
    const groupOptions = groups.get(group);

    if (groupOptions) {
      groupOptions.push(option);
    } else {
      groups.set(group, [option]);
    }
  }

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={selectId} className="text-xs text-muted-foreground">
        {label}
      </label>

      <div className="relative">
        <select
          id={selectId}
          value={value ?? ""}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value || undefined)}
          className={`
            peer h-10 items-center w-full cursor-pointer appearance-none truncate rounded-xl
            border border-input bg-background pl-3 pr-9 text-sm text-foreground
            transition-colors outline-none
            hover:border-ring/50
            focus-visible:border-ring
            disabled:cursor-not-allowed disabled:opacity-50
            supports-[appearance:base-select]:[appearance:base-select]
            picker:[appearance:base-select]
            picker:rounded-xl picker:border picker:border-border
            picker:bg-popover picker:p-1 picker:text-popover-foreground
            picker:shadow-lg
            picker:max-h-[min(18rem,50dvh)] picker:max-w-[calc(100vw-2rem)]
            picker:overflow-y-auto picker:overscroll-contain
            picker-icon:hidden

            ${
              placement === "top"
                ? "picker:mb-1.5 picker:[position-area:block-start_center]"
                : "picker:mt-1.5"
            }
            picker-group:px-2 picker-group:pb-1 picker-group:pt-2
            picker-group:text-xs picker-group:font-semibold
            picker-group:text-muted-foreground
            picker-option:cursor-pointer picker-option:rounded-lg
            picker-option:px-2.5 picker-option:py-2 picker-option:text-sm
            picker-option:text-foreground
            picker-option:hover:bg-accent picker-option:hover:text-accent-foreground
            picker-option:focus:bg-accent picker-option:focus:text-accent-foreground
            picker-option:checked:font-semibold
            picker-checkmark:ml-auto picker-checkmark:text-primary
          `}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}

          {Array.from(groups, ([group, groupOptions]) => {
            const renderedOptions = groupOptions.map((option) => (
              <option
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </option>
            ));

            if (!group) {
              return <Fragment key="ungrouped">{renderedOptions}</Fragment>;
            }

            return (
              <optgroup key={group} label={group}>
                {renderedOptions}
              </optgroup>
            );
          })}
        </select>

        <ChevronDownIcon className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-transform duration-200 peer-open:rotate-180" />
      </div>
    </div>
  );
}
