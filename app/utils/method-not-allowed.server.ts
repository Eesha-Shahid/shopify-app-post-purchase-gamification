export function methodNotAllowed(
  request: Request,
  allowed: string[] = ["POST"],
) {
  const wantsHtml = request.headers.get("accept")?.includes("text/html");

  if (wantsHtml) {
    const url = new URL(request.url);

    return new Response(
      `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>405 — Method Not Allowed</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              background-color: #f9fafb;
              background-image: radial-gradient(circle at 1px 1px, rgba(0,0,0,0.04) 1px, transparent 0);
              background-size: 24px 24px;
              min-height: 100vh;
              display: flex;
              align-items: center;
              justify-content: center;
              padding: 24px;
              position: relative;
              overflow: hidden;
            }
            .glow {
              position: absolute;
              width: 280px;
              height: 280px;
              background: #e0e7ff;
              border-radius: 50%;
              filter: blur(70px);
              opacity: 0.6;
              pointer-events: none;
            }
            .card {
              position: relative;
              width: 100%;
              max-width: 440px;
              background: #ffffff;
              border: 1px solid #f0f0f0;
              border-radius: 16px;
              padding: 40px;
              text-align: center;
              box-shadow: 0 10px 25px rgba(0,0,0,0.06);
            }
            .icon-wrap {
              margin: 0 auto 20px;
              width: 64px;
              height: 64px;
              border-radius: 50%;
              background: #eef2ff;
              border: 1px solid #e0e7ff;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            .badge {
              display: inline-block;
              background: #eef2ff;
              color: #6366f1;
              font-size: 12px;
              font-weight: 600;
              letter-spacing: 0.05em;
              padding: 4px 12px;
              border-radius: 9999px;
              margin-bottom: 16px;
            }
            h1 {
              font-size: 20px;
              font-weight: 600;
              color: #111827;
              margin: 0 0 8px;
            }
            p {
              font-size: 14px;
              color: #6b7280;
              line-height: 1.6;
              margin: 0;
            }
            .meta {
              margin-top: 20px;
              padding: 12px 14px;
              background: #f9fafb;
              border: 1px solid #f0f0f0;
              border-radius: 10px;
              font-size: 12px;
              color: #6b7280;
              text-align: left;
              word-break: break-all;
            }
            .meta code {
              color: #4338ca;
              font-family: ui-monospace, "SF Mono", Menlo, monospace;
            }
            .footer {
              margin-top: 28px;
              padding-top: 18px;
              border-top: 1px solid #f0f0f0;
              font-size: 12px;
              color: #9ca3af;
            }
            .footer a {
              color: #6366f1;
              font-weight: 500;
              text-decoration: none;
            }
            .footer a:hover {
              color: #4f46e5;
              text-decoration: underline;
            }
          </style>
        </head>
        <body>
          <div class="glow"></div>
          <div class="card">
            <div class="icon-wrap">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="1.5">
                <rect x="3" y="11" width="18" height="10" rx="2" />
                <path stroke-linecap="round" d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>

            <h1>This endpoint isn't meant to be opened directly</h1>
            <p>
              You've reached a ShopXR API route used by app integrations —
              it only responds to <strong>${allowed.join(", ")}</strong> requests,
              not a regular page visit.
            </p>

            <div class="meta">
              <div><strong>Path:</strong> <code>${url.pathname}</code></div>
              <div style="margin-top:4px;"><strong>Allowed methods:</strong> <code>${allowed.join(", ")}</code></div>
            </div>

            <div class="footer">
              Looking for the app itself? Open it from your
              <strong>Shopify admin → Apps</strong>.<br />
              Still stuck? <a href="mailto:support@shopxr.app">support@shopxr.app</a>
            </div>
          </div>
        </body>
      </html>`,
      {
        status: 405,
        headers: { "Content-Type": "text/html", Allow: allowed.join(", ") },
      },
    );
  }

  return Response.json(
    { error: "Method Not Allowed", data: null },
    { status: 405, headers: { Allow: allowed.join(", ") } },
  );
}