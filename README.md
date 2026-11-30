<div align="center">

<img src="docs/assets/banner.svg" alt="ShopXR Post-Purchase Games: every order earns a game" width="100%" />

<br />

[![Shopify App](https://img.shields.io/badge/Shopify-embedded_app-95BF47?style=flat-square&logo=shopify&logoColor=white)](https://shopify.dev/docs/apps)
[![React Router](https://img.shields.io/badge/React_Router-7-CA4245?style=flat-square&logo=reactrouter&logoColor=white)](https://reactrouter.com)
[![Prisma](https://img.shields.io/badge/Prisma-Postgres-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io)
[![BullMQ](https://img.shields.io/badge/BullMQ-Redis-DC382D?style=flat-square&logo=redis&logoColor=white)](https://docs.bullmq.io)
[![Three.js](https://img.shields.io/badge/React_Three_Fiber-3D-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://r3f.docs.pmnd.rs)
[![Fly.io](https://img.shields.io/badge/Fly.io-app_+_worker-7B3BE2?style=flat-square&logo=flydotio&logoColor=white)](https://fly.io)
[![Netlify](https://img.shields.io/badge/Netlify-game_app-00C7B7?style=flat-square&logo=netlify&logoColor=white)](https://netlify.com)

**A Shopify app that turns every order into game credits.** Shoppers play a short mini-game after checkout<br />and win coupons, free products or custom prizes. Merchants pay a small share of the orders it brings in.

[How it works](#how-it-works) · [Games](#the-games) · [Prize engine](#the-prize-engine) · [Architecture](#architecture) · [Getting started](#getting-started) · [Deployment](#deployment)

</div>

---

## Why

Most stores go quiet once the order confirmation loads. **ShopXR Post-Purchase Games** fills that gap with a reward loop:

- **Shoppers** get a reason to add one more item ("$12 more for your next game credit"), a fun moment after paying, and a prize that brings them back.
- **Merchants** set up a campaign in a few minutes. They pick a game, set the spend per credit and choose the prizes. The dashboard shows the revenue, average order value and customer lifetime value the campaign drives.

The app runs embedded in the Shopify admin. It adds blocks to checkout and the online store theme. The games themselves run in a separate, lightweight web app built for phones.

## How it works

<img src="docs/assets/journey.svg" alt="Customer journey: cart, order, credits, game link, play, win" width="100%" />

| Step | What the shopper sees | What happens underneath |
| --- | --- | --- |
| **1. Cart & checkout** | A progress message in checkout and in the theme's cart or drawer: *"You'll earn 4 game credits. $12 more for the next one."* | The checkout UI extension (`purchase.checkout.block.render`) and the theme blocks fetch the active campaign's `creditPerAmount`. |
| **2. Order placed** | Nothing yet | The `orders/create` webhook is verified and pushed onto the BullMQ `orders` queue. The job ID is `order-{shop}-{id}`, so Shopify retries never create a duplicate. Orders with no customer attached (draft, POS, API) are skipped. |
| **3. Credits issued** | | The order worker stores an `OrderAndPrize` row with `credits = floor(subtotal ÷ creditPerAmount)`. If the order earns at least one credit, it records the 1.9% usage charge with Shopify Billing. |
| **4. Game link** | A **Play** button on the thank-you page and a "your game is ready" email | The link carries `shop`, `token` (the checkout token) and `hmac = HMAC-SHA256(token, SHOPIFY_API_SECRET)`. Nobody can forge a link for an order they didn't place. |
| **5. Play** | The game opens full screen on any device | `/api/game/start` loads the campaign, theme and prize list. Each `/api/game/play` call spends one credit and draws the prize on the server. |
| **6. Win** | A congratulations screen with the prize | Fulfilment is queued: a coupon by email, a free product added to the original order, or a custom prize email plus an order note for the merchant. |

Credits follow the order after it's placed. A **cancellation** sets the remaining credits to zero. A **partial refund** recalculates them as `max(floor(net ÷ creditPerAmount) − used, 0)`, so a refund can't leave a shopper with credits they didn't pay for.

## The games

<img src="docs/assets/games.svg" alt="Treasure Box, Blind Box, 3D Treasure Box, Scratch Card, Gachapon" width="100%" />

Each campaign runs one game. The merchant can preview it live in the campaign editor and change its look: background images for desktop and mobile, custom gift box art, fonts and the colours of the congratulations text and "Play again" button.

| `gameType` | Game | Mechanic | Built with |
| :---: | --- | --- | --- |
| 1 | **Treasure Box** | Three chests, pick one | React + GSAP |
| 2 | **Blind Box** | Three mystery boxes, tap one | React + GSAP |
| 3 | **3D Treasure Box** | A real 3D chest (`Treasure-Box.glb`) unlocks in a castle scene | Three.js, React Three Fiber, drei, GSAP |
| 4 | **Scratch Card** | Scratch a canvas layer to reveal the prize, with sound | Canvas 2D + audio |
| 5 | **Gachapon** | Pull the lever, a capsule drops and opens | React + CSS keyframes |

Prototypes for a claw machine, a flappy-bird game with a leaderboard, whack-a-mole and a 3D lane runner live in `app/components/games/`. They can't be selected in a campaign yet.

## The prize engine

<img src="docs/assets/prize-engine.svg" alt="Guards, transaction, prize tiers and fulfilment for each play" width="100%" />

The game front end never decides who wins. It sends "play" and animates whatever the server returns. Every play goes through `startGameSession` and `claimGamePrize` in `app/api/order-and-prize.server.ts`:

1. **Guards.** The link's HMAC must match, the game session must still be open, the game type must match the campaign and the order must have credit left.
2. **One transaction** (`db.$transaction`):
   - Spend a credit with a conditional update (`where remainingCredit > 0`). Two taps at once can't both spend the last credit.
   - Increment the campaign's `playCount` and store it as this session's `playNumber`.
   - Pick the prize in three tiers:

     | Tier | Prize mode | Rule |
     | --- | --- | --- |
     | 1 | **Game credit count** (`mode 2`) | Guaranteed: the prize whose value equals this `playNumber` wins, e.g. *"the 100th play wins the iPhone"*. |
     | 2 | **Percentage** (`mode 1`) | Weighted random draw across all percentage prizes. |
     | 3 | Fallback | *No Prize · "Better luck next time!"* |

   - Save a **snapshot** of the prize on the `GameSession`, so editing or deleting a prize later never rewrites what someone won.
3. **Fulfilment** is queued, never done inline:

| Prize type | Shopper gets | How |
| --- | --- | --- |
| **Coupon** | The merchant's discount code, by email | `emails` queue → Resend `discount-code` template |
| **Free product** | The product shipped with their order | `cart` queue → `orderEditBegin` → `orderEditAddVariant` → 100% line discount → commit, with customer notification |
| **Custom prize** | Anything off-catalogue (*"a brand-new iPhone 17"*) | `emails` queue (custom-prize template) + `notes` queue writes an order note so staff can follow up |
| **No prize** | A "better luck next time" message | — |

## Architecture

<img src="docs/assets/architecture.svg" alt="Shopify, Fly.io app and worker processes, Postgres, Redis, Netlify game app, Resend" width="100%" />

| Piece | Where | Responsibility |
| --- | --- | --- |
| **Admin app** | `app/routes/app.*` | Dashboard, campaign list and editor, orders & prizes, widget settings, support form. Embedded with App Bridge and Polaris web components (`<s-page>`, `<s-section>`…). Every admin route is gated by an active billing plan. |
| **Storefront API** | `app/routes/api.checkout*.tsx`, `app.proxy` | Serves the checkout extension (authenticated with the checkout session token; CORS limited to `extensions.shopifycdn.com`) and the theme blocks through the app proxy at `/apps/proxy`. |
| **Game API** | `app/routes/api.game.*` | `start`, `play`, `claim` for the game app. Authenticated by the signed link (`X-Game-Hmac`); CORS limited to `VITE_APP_URL`. |
| **Webhooks** | `app/routes/webhooks.*` | Verify, enqueue, return `200` fast. Covers orders, refunds, cancellations, uninstall, scope updates and the three mandatory GDPR topics. |
| **Workers** | `redis/worker/*` | Five BullMQ workers (`orders`, `emails`, `cart`, `notes`, `order-status`) with retries and exponential backoff. Queue names get a `-staging` suffix outside production, so both environments can share one Redis. |
| **Game app** | `shopxr-gamification-app/` | Vite + React + zustand single-page app on Netlify. Reads `?shop&token&hmac`, then talks only to the Game API. |
| **Checkout extension** | `extensions/post-purchase-gamification/` | Preact UI extension with two targets: the credit-progress block in checkout and the **Play** button on the thank-you page. It reads the backend URL from a shop metafield (`$app:gamification.app_backend_url`) that is set on install. |
| **Theme extension** | `extensions/announcement-bar/` | Liquid app blocks: **Game Bar** (remaining credits), **Icon Widget** (floating game shortcut), **Cart Credit Progress** and **Drawer Credit Progress**. |
| **Analytics** | `app/api/analytics.server.ts` | A nightly GitHub Action calls `/api/cron/sync-analytics` (guarded by `x-cron-secret`) to save each shop's monthly AOV, repeat-customer rate, CLV, revenue from games, games played and credits issued in `ShopAnalytics`. Runs are logged in `CronLog`. |

### Billing

The app uses Shopify's usage-based billing (`app/shopify.server.ts`):

- **$1 every 30 days**, plus
- **1.9% of each qualifying order's subtotal**, recorded as an `appUsageRecord` when an order earns at least one credit (capped at $100,000 per period).

If the shop's currency differs from the billing currency, the order amount is converted first. The charge ID is stored on the order (`usageChargeId`), so a retried job never bills twice. Billing runs in test mode when `NODE_ENV=staging`.

### Data model

```mermaid
erDiagram
    GamificationCampaign ||--o{ Prize : offers
    GamificationCampaign ||--o{ OrderAndPrize : "credits orders"
    OrderAndPrize ||--o{ GameSession : "one per play"
    Prize |o--o{ GameSession : "won in"
    File |o--o| Prize : image
    File |o--o| GamificationCampaign : "backgrounds, gift boxes"

    GamificationCampaign {
        int id PK
        string shop
        int status "active, draft, scheduled, ended"
        datetime start
        datetime end
        int gameType "1-5"
        int creditPerAmount "spend per credit"
        int playCount "drives guaranteed prizes"
        bool gameVisualsEnabled
    }
    Prize {
        int id PK
        int type "coupon, free product, custom, none"
        int winningProbabilityMode "1 percent, 2 Nth play"
        int winningProbabilityValue
        string discountCode
        bigint[] products
    }
    OrderAndPrize {
        bigint id PK "Shopify order id"
        int originalCredit
        int remainingCredit
        int creditUsage
        string gameToken UK
        string hmac UK
        int status "active, cancelled, refunded, partial"
        string usageChargeId
    }
    GameSession {
        string sessionID UK
        enum status "PENDING, COMPLETED"
        int playNumber
        json prizeSnapshot
    }
```

`WidgetSettings` stores each shop's storefront icon style and position. `ShopAnalytics` and `CronLog` hold the nightly metrics. `Session` is the Shopify session store used by `@shopify/shopify-app-session-storage-prisma`.

## Project structure

```text
.
├── app/
│   ├── routes/                 # admin pages, game + storefront APIs, webhooks, app proxy
│   ├── api/                    # server modules: campaigns, prizes, orders, sessions, analytics
│   │   └── shopify/            # Admin GraphQL queries/mutations (order edits, files, metafields)
│   ├── components/
│   │   ├── gamification-campaign/  # campaign form, prize list, live game preview, visuals editor
│   │   ├── games/              # in-admin previews of each game (+ prototypes)
│   │   └── dashboard/ orders_and_prizes/ settings/ support/ common/
│   ├── constants/  definitions/  utils/
│   └── shopify.server.ts       # app config, billing plan, afterAuth hooks
├── redis/
│   ├── queue.ts  queue-env.ts  client.ts  cache.ts
│   ├── worker/                 # orders, emails, cart, notes, order-status
│   └── api/                    # worker-side Shopify + Resend clients and email templates
├── extensions/
│   ├── post-purchase-gamification/   # checkout UI extension (Preact)
│   └── announcement-bar/             # theme app extension (Liquid blocks)
├── shopxr-gamification-app/    # the storefront game SPA (Vite, R3F, zustand) → Netlify
├── prisma/                     # schema + migrations
├── scripts/                    # guarded dev/deploy scripts for staging and production
├── .github/workflows/          # Netlify deploys, nightly analytics sync, backfill
├── fly.toml  fly.staging.toml  Dockerfile
└── shopify.app.toml  shopify.app.staging.toml
```

## Getting started

### Prerequisites

- Node.js **20.10+** and npm
- [Shopify CLI](https://shopify.dev/docs/api/shopify-cli), a [Partner account](https://partners.shopify.com) and a development store
- PostgreSQL and Redis (local or hosted)
- A [Resend](https://resend.com) API key for emails

### 1. Install

```bash
git clone https://github.com/Eesha-Shahid/shopify-app-post-purchase-gamification.git
cd shopify-app-post-purchase-gamification
npm install
(cd shopxr-gamification-app && npm install)
```

### 2. Configure

Create `.env` in the repo root:

```bash
# Shopify (filled in by `shopify app dev` / `shopify app env`)
SHOPIFY_API_KEY=
SHOPIFY_API_SECRET=            # also signs game links
SHOPIFY_APP_URL=
SCOPES=read_products,write_products,read_orders,read_all_orders,write_orders,write_order_edits,read_customers,write_customers,read_files,write_files,read_themes,write_themes,write_app_proxy,read_product_listings
SHOPIFY_ADMIN_APP_SLUG=post-purchase-gamification   # used for billing return URLs
# SHOP_CUSTOM_DOMAIN=          # optional

# Data
DATABASE_URL=postgresql://user:password@localhost:5432/gamification
REDIS_URL=redis://localhost:6379

# Services
RESEND_API_KEY=
VITE_APP_URL=http://localhost:5173   # where the game app runs (CORS origin + link base)
CRON_SECRET=                         # any long random string

NODE_ENV=development                 # "staging" turns on test billing
```

And `shopxr-gamification-app/.env`:

```bash
VITE_SHOPIFY_APP_URL=https://<your-tunnel-or-app-url>
```

Staging and production settings live in `.env.staging` and `.env.production`. They are git-ignored and read by the `migrate:*`, `dev:*` and `deploy:*` scripts.

### 3. Set up the database

```bash
npm run setup            # prisma generate && prisma migrate deploy
```

### 4. Run it

You need three terminals:

```bash
npm run dev              # Shopify CLI: tunnel, admin app, extensions
npm run workers          # all five BullMQ workers in watch mode
cd shopxr-gamification-app && npm run dev   # the game app on :5173
```

Install the app on your dev store from the CLI link and approve the plan (development stores are never charged). Then create a campaign and set it live. In the **checkout editor**, add the progress block to checkout and the **Play** block to the Thank you page. In the **theme editor**, add any of the theme blocks. Place a test order to receive credits and a game link.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | `shopify app dev` against the active config |
| `npm run dev:staging` / `dev:prod` | Same, but checks you're on the right branch and swaps in `.env.staging` / `.env.production` (then restores `.env`) |
| `npm run workers` | Runs every worker with `tsx watch` via `concurrently` |
| `npm run worker:<name>` | One worker: `order`, `email`, `cart`, `note`, `order-status` |
| `npm run setup` | Generate the Prisma client and apply migrations |
| `npm run migrate:staging` / `migrate:prod` | Apply migrations with that environment's `DATABASE_URL` |
| `npm run deploy:staging` / `deploy:prod` | Deploy app config and extensions with the matching `shopify.app*.toml` |
| `npm run staging` / `prod` | Switch the active Shopify CLI config |
| `npm run typecheck` | React Router typegen + `tsc --noEmit` |
| `npm run graphql-codegen` | Regenerate Admin API types |

## Deployment

| Component | Target | How |
| --- | --- | --- |
| **App + workers** | Fly.io: `fly.toml` (prod, `sin` region) / `fly.staging.toml` | One image (`Dockerfile`, `node:20-alpine`) runs two process groups: `app` (`npm run docker-start`: migrate, then `react-router-serve`, 1 GB, health check on `/health`) and `worker` (`npm run worker:prod`, 512 MB). |
| **Shopify config & extensions** | Partner dashboard | `npm run deploy:staging` / `npm run deploy:prod` |
| **Game app** | Netlify | `.github/workflows/main.yml`: pushes to `main` deploy production through the shared `shopxr-lib/common` workflow; pushes to `staging` deploy to a `staging` alias. |
| **Analytics sync** | GitHub Actions | `sync-analytics.yml` runs nightly at 23:59 UTC. `backfill-analytics.yml` fills past months on demand. Both need `SHOPIFY_APP_URL` and `CRON_SECRET` secrets. |

```bash
fly deploy                              # production
fly deploy --config fly.staging.toml    # staging
fly secrets set DATABASE_URL=... REDIS_URL=... SHOPIFY_API_SECRET=... RESEND_API_KEY=... CRON_SECRET=...
```

## Security & reliability

- **Signed game links.** Each link is an HMAC of the order's checkout token, made with the app secret. The game API rejects anything else.
- **Each caller has its own authentication.** The admin uses App Bridge session tokens, checkout calls use `authenticate.public.checkout`, theme blocks use `authenticate.public.appProxy`, webhooks verify Shopify's HMAC, and the cron endpoint needs a shared secret.
- **Tight CORS.** Checkout endpoints only answer `extensions.shopifycdn.com`. Game endpoints only answer the game app's origin.
- **No double spending or double billing.** Credits use a guarded atomic decrement inside a transaction. Webhook jobs use deterministic IDs. Usage charges are recorded once per order.
- **Fast webhooks.** Handlers only verify and enqueue, so Shopify never times out. If enqueueing fails (Redis down), the handler returns non-2xx so Shopify retries.
- **Privacy.** Handlers for `customers/data_request`, `customers/redact` and `shop/redact` are in place. `app-store-review-requirements.md` tracks the App Store review checklist.

## Tech stack

**Admin & API**: React Router 7, Shopify App React Router, App Bridge, Polaris web components, Tailwind, dnd-kit, react-color, zod<br />
**Data & jobs**: Prisma, PostgreSQL, Redis (ioredis), BullMQ, Resend<br />
**Games**: React 18, Three.js, React Three Fiber, drei, GSAP, Canvas 2D, zustand, Vite<br />
**Shopify surfaces**: Admin GraphQL API, Billing API, Order Editing, Files, Metafields, Checkout UI extensions (Preact), Theme app extensions (Liquid), App Proxy<br />
**Infra**: Fly.io, Netlify, GitHub Actions, Docker

---

<div align="center">
<sub>Built by <a href="https://github.com/Eesha-Shahid">Eesha Shahid</a> at <a href="https://shopxr.org">ShopXR</a>.</sub>
</div>
