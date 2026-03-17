/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { STATUS_LABELS } from "app/constants";
import { capitalize } from "app/utils";
import { useEffect, useRef, useState } from "react";

type Option = {
  label: string;
  value: string;
  status: number;
};

type CampaignSelectorProps = {
  options: Option[];
  selected: string | null;
  onChange: (value: string) => void;
};

const CampaignSelector = ({
  options,
  selected,
  onChange,
}: CampaignSelectorProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);

  const selectedOption = options.find((opt) => opt.value === selected);

  const handleSelect = (value: string) => {
    onChange(value);
    setOpen(false);
  };

  const calculateTone = (status: number) => {
    switch (status) {
      case 1:
        return "success";
      case 2:
        return "info";
      case 3:
        return "warning";
      case 4:
        return "neutral";
      case 5:
        return "critical";
      default:
        return "neutral";
    }
  };

  const renderStatus = (status: number) => (
    <s-badge
      tone={calculateTone(status)}
      icon={status == 1 ? "enabled" : undefined}
    >
      {status == 5 ? "Deleted" : capitalize(STATUS_LABELS[status])}
    </s-badge>
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("click", handleClickOutside);

    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full"
      style={{
        maxWidth: "250px",
        margin: "0 auto",
      }}
    >
      <div
        className={`flex justify-between items-center cursor-pointer campaign-selector ${open ? "open" : ""}`}
        onClick={() => setOpen((prev) => !prev)}
        style={{
          padding: "8px 12px",
          borderRadius: "10px",
          border: "0.5px solid rgba(227, 227, 227, 1)",
        }}
      >
        <div className="flex items-center" style={{ gap: "8px" }}>
          <span>{selectedOption?.label || "Select an option"}</span>
          {selectedOption && renderStatus(selectedOption.status)}
        </div>
        <s-icon type="select" />
      </div>

      {open && (
        <div
          className="absolute w-full z-10 overflow-hidden bg-white py-1 px-1.5"
          style={{
            top: "100%",
            marginTop: "4px",
            borderRadius: "10px",
            border: "1px solid rgba(227, 227, 227, 1)",
            boxShadow: "0px 12px 20px -8px rgba(26, 26, 26, 0.24)",
          }}
        >
          {options.length === 0 ? (
            <div style={{ padding: "8px 12px", color: "#888" }}>
              No items available
            </div>
          ) : (
            options.map((option) => (
              <div
                key={option.value}
                className={`campaign-option flex items-center cursor-pointer my-0.5 ${
                  selected === option.value ? "selected" : ""
                }`}
                onClick={() => handleSelect(option.value)}
                style={{
                  padding: "8px 12px",
                  gap: "8px",
                  borderRadius: "8px",
                }}
              >
                <span>{option.label}</span>
                {renderStatus(option.status)}
              </div>
            ))
          )}
        </div>
      )}
      <style>
        {`
        .campaign-selector {
          box-shadow: 0px -1px 0px 0px #b5b5b5 inset, 0px 0px 0px 1px rgba(0, 0, 0, 0.1) inset, 0px 0.5px 0px 1.5px #FFF inset;
          background-color: #fff;
        }
        .campaign-selector:hover {
          background-color: rgba(247, 247, 247, 1);
          border-color: rgba(250, 250, 250, 1);
          box-shadow: 0px 1px 0px 0px #EBEBEB inset, -1px 0px 0px 0px #EBEBEB inset, 1px 0px 0px 0px #EBEBEB inset, 0px -1px 0px 0px #CCC inset;
        }
        .campaign-selector.open {
          box-shadow: -1px 0px 1px 0px rgba(26, 26, 26, 0.122) inset, 1px 0px 1px 0px rgba(26, 26, 26, 0.122) inset, 0px 2px 1px 0px rgba(26, 26, 26, 0.2) inset;
        }

        .campaign-option {
          padding: 8px 12px;
          gap: 5px;
          border-radius: 8px;
          background-color: #fff;
        }

        .campaign-option:hover {
          background-color: #f1f1f1;
        }

        .campaign-option.selected {
          background-color: #ebebeb;
        }
      `}
      </style>
    </div>
  );
};

export default CampaignSelector;