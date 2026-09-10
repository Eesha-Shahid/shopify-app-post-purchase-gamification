/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useEffect, useMemo, useRef, useState } from "react";
import { Typography } from "app/components";
import { loadGoogleFont } from "app/utils/font";
import { CallbackEvent } from "@shopify/polaris-types";

interface FontSelectProps {
  id?: string;
  label?: string;
  width?: `${number}px` | `${number}%` | `0` | "none";
  currentValue: string;
  onChange: (value: string) => void;
  options: string[];
}

const FontOption = ({
  font,
  isSelected,
  onSelect,
}: {
  font: string;
  isSelected: boolean;
  onSelect: () => void;
}) => {
  useEffect(() => {
    loadGoogleFont(font);
  }, [font]);

  return (
    <div
      className={`font-option ${isSelected ? "selected" : ""}`}
      onClick={onSelect}
      style={{ fontFamily: font === "Default" ? undefined : font }}
    >
      <span>{font}</span>
      {isSelected && <s-icon type="check" />}
    </div>
  );
};

const FontSelect = ({
  id,
  label,
  width,
  currentValue,
  onChange,
  options,
}: FontSelectProps) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const allOptions = useMemo(() => ["Default", ...options], [options]);
  const filtered = useMemo(
    () =>
      allOptions.filter((f) =>
        f.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [allOptions, query],
  );

  const displayValue = currentValue || "Default";

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <s-stack rowGap="small">
      {label && <Typography type="heading" text={label} size="sm" />}

      <div ref={wrapperRef} style={{ position: "relative", width: width ?? "fit-content" }}>
        <div
          onClick={() => setOpen((prev) => !prev)}
          style={{ cursor: "pointer" }}
        >
          <s-box
            paddingInline="small"
            background="base"
            border="base"
            borderRadius="base"
            borderColor="strong"
            maxInlineSize={width}
          >
            <s-stack direction="inline" alignItems="center" justifyContent="space-between">
              <text
                style={{
                  fontFamily: displayValue === "Default" ? undefined : displayValue,
                  marginBlock: "5.5px",
                }}
              >
                {displayValue}
              </text>
              <s-icon type="chevron-down" color="subdued" />
            </s-stack>
          </s-box>
        </div>

        {open && (
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 4px)",
              left: 0,
              zIndex: 400,
              minWidth: "240px",
              background: "#fff",
              borderRadius: "8px",
              border: "1px solid rgba(0,0,0,0.1)",
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            }}
          >
            <s-box padding="small">
              <s-stack rowGap="small">
                <s-text-field
                  placeholder="Search fonts..."
                  value={query}
                  icon="search"
                  autocomplete="off"
                  onInput={(e: CallbackEvent<"s-text-field">) =>
                    setQuery((e.target as HTMLInputElement).value)
                  }
                />
                <div style={{ maxHeight: "260px", overflowY: "auto" }}>
                  {filtered.length === 0 ? (
                    <s-box padding="small">
                      <s-text color="subdued">No fonts found</s-text>
                    </s-box>
                  ) : (
                    filtered.map((font) => (
                      <FontOption
                        key={font}
                        font={font}
                        isSelected={displayValue === font}
                        onSelect={() => {
                          onChange(font);
                          setOpen(false);
                          setQuery("");
                        }}
                      />
                    ))
                  )}
                </div>
              </s-stack>
            </s-box>
          </div>
        )}
      </div>

      <style>
      {`
        .font-option {
          padding: 7px 10px;
          border-radius: 8px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .font-option:hover {
          background-color: #f1f1f1;
        }
        .font-option.selected {
          background-color: #ebebeb;
          font-weight: 600;
        }
      `}
      </style>
    </s-stack>
  );
};

export default FontSelect;