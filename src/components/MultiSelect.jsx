import React, { useEffect, useRef, useState } from "react";

// Checkbox dropdown with a leading "ALL" option.
// value: array of selected strings (empty array = ALL implicit)
// options: array of strings
// onChange: (newArray) => void; pass [] to mean ALL
export default function MultiSelect({ label, value, options, onChange, disabled, placeholder = "All" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const isAll = !value || value.length === 0;

  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const toggle = (opt) => {
    if (isAll) {
      // selecting an item starts a fresh list with just that one (ALL gets deselected)
      onChange([opt]);
      return;
    }
    if (value.includes(opt)) {
      const next = value.filter((v) => v !== opt);
      onChange(next);
    } else {
      const next = [...value, opt];
      // If all options are now selected, collapse to ALL ([])
      if (next.length === options.length) onChange([]);
      else onChange(next);
    }
  };

  const toggleAll = () => {
    if (isAll) onChange([options[0]]); // un-ALL by picking the first only
    else onChange([]); // back to ALL
  };

  const summary = isAll ? placeholder : value.length === 1 ? value[0] : `${value.length} selected`;

  return (
    <div className="relative" ref={ref}>
      <div className="mono text-[10px] uppercase text-stone-500 mb-1">{label}</div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="w-full border border-stone-900 bg-white px-2 py-1.5 mono text-xs flex items-center justify-between disabled:opacity-50"
      >
        <span className="truncate text-left">{summary}</span>
        <span className="ml-2 text-stone-500">▾</span>
      </button>
      {open && !disabled && (
        <div
          className="absolute z-30 mt-1 left-0 right-0 max-h-64 overflow-auto bg-white border border-stone-900 shadow-lg"
          style={{ minWidth: 220 }}
        >
          <label className="flex items-center gap-2 px-2 py-1.5 mono text-xs cursor-pointer bg-stone-100 sticky top-0 border-b border-stone-300">
            <input type="checkbox" checked={isAll} onChange={toggleAll} />
            <span className="font-semibold">ALL</span>
          </label>
          {options.map((opt) => (
            <label key={opt} className="flex items-center gap-2 px-2 py-1.5 mono text-xs cursor-pointer hover:bg-stone-50">
              <input type="checkbox" checked={!isAll && value.includes(opt)} onChange={() => toggle(opt)} />
              <span className="truncate">{opt}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
