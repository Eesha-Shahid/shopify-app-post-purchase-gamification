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

  return (
    <>
      <div className="segmented-wrapper">
        {options.map((option) => {
          const isActive = location.pathname === option.path;

          return (
            <button
              key={option.path}
              type="button"
              className={`segment ${isActive ? "active" : ""}`}
              onClick={() => navigate(option.path)}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <style>
        {`
          .segmented-wrapper {
            display: flex;
            gap: 4px;
            padding: 0.75rem;
            background: #ffffff;
            border-radius: 0.75rem;
            margin: 1rem;
            box-shadow:
              0 .3125rem .3125rem -.15625rem rgba(0,0,0,.03),
              0 .1875rem .1875rem -.09375rem rgba(0,0,0,.02),
              0 .125rem .125rem -.0625rem rgba(0,0,0,.02),
              0 .0625rem .0625rem -.03125rem rgba(0,0,0,.03),
              0 .03125rem .03125rem 0 rgba(0,0,0,.04),
              0 0 0 .0625rem rgba(0,0,0,.06);
          }

          .segment {
            flex: 1;
            text-align: center;
            border: none;
            background: transparent;
            padding: 10px 0;
            border-radius: 9px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            color: #303030;
            white-space: nowrap;
            transition: background 0.15s ease, box-shadow 0.15s ease;
          }

          .segment:hover {
            background: #EBEBEB;
          }

          .segment.active {
            background: #EBEBEB;
          }
        `}
      </style>
    </>
  );
}
