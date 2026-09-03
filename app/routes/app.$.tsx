import { ButtonVariant } from "app/constants/enums";
import { useNavigate } from "react-router";

export const handle = {
  hideNav: true,
};

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gray-50 px-6 py-12"
      style={{
        backgroundImage:
          "radial-gradient(circle at 1px 1px, rgb(0 0 0 / 0.04) 1px, transparent 0)",
        backgroundSize: "24px 24px",
      }}
    >
      {/* soft glow behind the card */}
      <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-indigo-100 blur-3xl opacity-60" />

      <div className="relative w-full max-w-md rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-xl shadow-gray-200/50">
        <div className="mx-auto mt-6 mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-indigo-50 ring-1 ring-indigo-100">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            className="h-9 w-9 text-indigo-500"
          >
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="m20 20-3.5-3.5" />
          </svg>
        </div>

        <h1 className="text-xl font-semibold text-gray-900">Page not found</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-gray-500">
          That app page doesn’t exist. It may have been moved or the link is out
          of date.
        </p>

        <div className="mt-8 flex items-center justify-center gap-3">
          <s-button
            variant={ButtonVariant.Primary}
            onClick={() => navigate("/app")}
          >
            Go to dashboard
          </s-button>
          <s-button
            variant={ButtonVariant.Secondary}
            onClick={() => navigate(-1)}
          >
            Go back
          </s-button>
        </div>

        <div className="mt-8 border-t border-gray-100 pt-5">
          <p className="text-xs text-gray-400">
            Still stuck? <s-link href="/app/support">Contact support</s-link> or
            email{" "}
            <s-link href="mailto:info@shopxr.org">info@shopxr.org</s-link>
          </p>
        </div>
      </div>
    </div>
  );
}
