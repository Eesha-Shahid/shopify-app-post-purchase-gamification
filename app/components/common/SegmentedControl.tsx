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
  const span = options.length > 0 ? Math.max(1, Math.floor(12 / options.length)) : 12;

  return (
    <s-box padding="base">
      <s-section padding="base">
        <s-grid gridTemplateColumns="repeat(12, 1fr)" gap="small">
          {options.map((option, index) => (
            <div
              key={index}
              className="segmented-grid-item"
              style={{ gridColumn: `span ${span}` }}
            >
              <button
                type="button"
                style={{ fontWeight: '600', fontSize: '0.9rem' }}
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

              /* <= 600px: full width */
              @media (max-width: 650px) {
                .segmented-grid-item {
                  grid-column: span 12 !important;
                }
              }

              /* 601px - 900px: two per row */
              @media (min-width: 651px) and (max-width: 1300px) {
                .segmented-grid-item {
                  grid-column: span 6 !important;
                }
              }
            `}
          </style>
        </s-grid>
      </s-section>
    </s-box>
  );
}
