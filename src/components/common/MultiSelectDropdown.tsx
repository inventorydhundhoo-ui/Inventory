import { useEffect, useMemo, useRef, useState } from "react";

export interface MultiSelectOption {
  value: string;
  label: string;
}

interface MultiSelectDropdownProps {
  options: MultiSelectOption[];
  values: string[];
  onChange: (values: string[]) => void;
  allLabel: string;
  selectedNoun: string;
  disabled?: boolean;
  className?: string;
}

export function MultiSelectDropdown({
  options,
  values,
  onChange,
  allLabel,
  selectedNoun,
  disabled = false,
  className = "",
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const selectedLabels = useMemo(
    () =>
      values
        .map((value) => options.find((option) => option.value === value)?.label)
        .filter((label): label is string => Boolean(label)),
    [options, values]
  );

  const summary = useMemo(() => {
    if (selectedLabels.length === 0) return allLabel;
    if (selectedLabels.length === 1) return selectedLabels[0];

    const joined = selectedLabels.join(", ");
    return joined.length <= 30
      ? joined
      : `${selectedLabels.length} ${selectedNoun} selected`;
  }, [allLabel, selectedLabels, selectedNoun]);

  const toggle = (value: string) => {
    if (values.includes(value)) {
      onChange(values.filter((selected) => selected !== value));
    } else {
      onChange([...values, value]);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="form-control w-full min-w-0 sm:w-auto sm:min-w-40 sm:max-w-56 flex items-center justify-between gap-2 text-left disabled:opacity-50"
      >
        <span className="truncate">{summary}</span>
        <span className="text-gray-400">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 min-w-full w-max max-w-[min(18rem,calc(100vw-2rem))] max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          <button
            type="button"
            onClick={() => onChange([])}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-gray-50"
          >
            <input
              type="checkbox"
              checked={values.length === 0}
              readOnly
              tabIndex={-1}
              className="pointer-events-none"
            />
            <span>{allLabel}</span>
          </button>

          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => toggle(option.value)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-gray-50"
            >
              <input
                type="checkbox"
                checked={values.includes(option.value)}
                readOnly
                tabIndex={-1}
                className="pointer-events-none"
              />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}