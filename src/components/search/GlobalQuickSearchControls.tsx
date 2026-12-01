"use client";

import {
  RotateCcw,
  Search,
  X,
} from "lucide-react";

interface GlobalQuickSearchControlsProps {
  value: string;

  placeholder: string;

  ariaLabel: string;

  onSearchChange: (value: string) => void;

  onReset: () => void;

  autoFocus?: boolean;
}

/**
 * Controles mínimos para las pestañas Articles y Sets del
 * buscador global: un único campo de texto con limpieza.
 */
export default function GlobalQuickSearchControls({
  value,
  placeholder,
  ariaLabel,
  onSearchChange,
  onReset,
  autoFocus = false,
}: GlobalQuickSearchControlsProps) {
  const hasSearch = value.trim().length > 0;

  return (
    <div
      className="
        shrink-0
        border-b
        border-slate-700/60
        bg-[#0B132B]
        px-3
        py-2
      "
    >
      <div className="flex items-center gap-1.5">
        <div className="relative min-w-0 flex-1">
          <Search
            className="
              pointer-events-none
              absolute
              left-2
              top-1/2
              h-3.5
              w-3.5
              -translate-y-1/2
              text-slate-500
            "
          />

          <input
            value={value}
            onChange={(event) =>
              onSearchChange(
                event.target.value
              )
            }
            placeholder={placeholder}
            maxLength={80}
            aria-label={ariaLabel}
            autoFocus={autoFocus}
            className="
              h-8
              w-full
              rounded-md
              border
              border-slate-700/80
              bg-[#070D1F]
              pl-7
              pr-7
              text-[11px]
              text-slate-100
              outline-none
              transition-colors
              placeholder:text-slate-500
              focus:border-blue-400
              focus:ring-2
              focus:ring-blue-500/20
            "
          />

          {value && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange("")}
              className="
                absolute
                right-1.5
                top-1/2
                flex
                h-5
                w-5
                -translate-y-1/2
                items-center
                justify-center
                rounded-full
                bg-slate-800
                text-slate-400
                transition-colors
                hover:text-white
              "
            >
              <X className="h-2.5 w-2.5" />
            </button>
          )}
        </div>

        {hasSearch && (
          <button
            type="button"
            onClick={onReset}
            title="Clear search"
            className="
              inline-flex
              h-8
              shrink-0
              items-center
              gap-1
              rounded-md
              border
              border-slate-700/80
              bg-[#070D1F]
              px-2
              text-[9px]
              font-bold
              uppercase
              tracking-wide
              text-slate-400
              transition-colors
              hover:border-red-500/50
              hover:text-red-300
            "
          >
            <RotateCcw className="h-3 w-3" />

            <span className="hidden sm:inline">
              Reset
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
