import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";

type Option = {
  label: string;
  path: string;
};

type SegmentedControlProps = {
  options: Option[];
};

export default function SegmentedControl({ options }: SegmentedControlProps) {
  const location = useLocation();
  const navigate = useNavigate();

  // Default span for large screens
  const [columns, setColumns] = useState(`repeat(${options.length}, 1fr)`);

  useEffect(() => {
    const updateColumns = () => {
      const width = window.innerWidth;

      if (width <= 964) {
        setColumns("repeat(1, 1fr)");
      } else if (width <= 1456) {
        setColumns("repeat(2, 1fr)");
      } else if (width <= 1600) {
        setColumns("repeat(3, 1fr)");
      } else {
        // Desktop: evenly divide by option count
        setColumns(`repeat(${options.length}, 1fr)`);
      }
    };

    updateColumns();
    window.addEventListener("resize", updateColumns);
    return () => window.removeEventListener("resize", updateColumns);
  }, [options.length]);

  return (
    <s-box padding="base">
      <s-section padding="base">
        <s-grid gridTemplateColumns={columns} gap="small">
          {options.map((option, index) => (
            <div key={index}>
              <button
                type="button"
                className={`segmented-control ${
                  location.pathname === option.path ? "active" : ""
                }`}
                onClick={() => navigate(option.path)}
              >
                {option.label}
              </button>
            </div>
          ))}
          <style>
            {`
              .segmented-control {
                border: none;
                background: transparent;
                width: 100%;
                padding: 10px 0;
                border-radius: 0.5rem;
                // fontSize: 1rem;
                font-weight: 600;
                text-align: center;
                white-space: nowrap;
                transition: background 0.15s ease;
              }

              .segmented-control:hover {
                cursor: pointer;
                background: #EBEBEB;
              }

              .segmented-control.active {
                background: #EBEBEB;
              }
            `}
          </style>
        </s-grid>
      </s-section>
    </s-box>
  );
}
