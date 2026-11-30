<div align="center">

<img src="docs/assets/banner.svg" alt="ShopXR Post-Purchase Games: every order earns a game" width="100%" />

<br />

[![Shopify App](https://img.shields.io/badge/Shopify-embedded_app-95BF47?style=flat-square&logo=shopify&logoColor=white)](https://shopify.dev/docs/apps)
[![React Router](https://img.shields.io/badge/React_Router-7-CA4245?style=flat-square&logo=reactrouter&logoColor=white)](https://reactrouter.com)
[![Prisma](https://img.shields.io/badge/Prisma-Postgres-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io)
[![BullMQ](https://img.shields.io/badge/BullMQ-Redis-DC382D?style=flat-square&logo=redis&logoColor=white)](https://docs.bullmq.io)
[![Three.js](https://img.shields.io/badge/React_Three_Fiber-3D-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://r3f.docs.pmnd.rs)
[![Playwright](https://img.shields.io/badge/Playwright-previews-2EAD33?style=flat-square&logo=playwright&logoColor=white)](https://playwright.dev)
[![Fly.io](https://img.shields.io/badge/Fly.io-app_+_worker-7B3BE2?style=flat-square&logo=flydotio&logoColor=white)](https://fly.io)

**A Shopify app that turns every order into game credits.** Shoppers play a short mini-game after checkout<br />and win coupons, free products or custom prizes. Merchants pay 1.9% of the orders it earns credits on.

</div>

---

## Contents

1. [Overview](#overview)
2. [How it works](#how-it-works)
3. [Storefront touchpoints](#storefront-touchpoints): theme app extension, checkout UI extension, app proxy, setup guide
4. [The admin app](#the-admin-app): dashboard, campaign editor, orders, settings, onboarding
5. [The games](#the-games)
6. [Game credits](#game-credits): earning, scoping, upsells, refunds, cancellations
7. [The prize engine](#the-prize-engine)
8. [Billing](#billing)
9. [Architecture](#architecture) and [background workers](#background-workers)
10. [Merchant lifecycle](#merchant-lifecycle), [analytics](#analytics) and [feature flags](#feature-flags)
11. [Data model and migration history](#data-model)
12. [Getting started](#getting-started)
13. [Environments and scripts](#environments-and-scripts)
14. [Database migrations](#database-migrations)
15. [Deployment](#deployment)
16. [Security and reliability](#security-and-reliability)
17. [Known limitations](#known-limitations)

---

## Overview

Most stores go quiet once the order confirmation loads. **ShopXR Post-Purchase Games** (listed as *ShopXR: Post-Purchase Games*) turns that moment into a reward loop:

- **Shoppers** see their game credits grow in the cart and checkout ("Add $12.00 more to get an additional credit"). After paying, they press **Play to Claim**, play one of five mini-games and win a prize. A bar and a floating widget remind them of credits they haven't used.
- **Merchants** create a campaign in a few minutes. They pick a game, decide how much spend earns one credit and which products count, set the prizes and odds, and schedule it. The dashboard shows the revenue, average order value and customer lifetime value the campaign drives.

The app runs embedded in the Shopify admin. It adds two **checkout UI extension** targets and four **theme app extension** blocks to the store, and sends shoppers to a separate, mobile-first **game app**.

| | |
| --- | --- |
| **Games** | 5 (Treasure Box, Blind Box, 3D Treasure Box, Scratch Card, Gachapon) |
| **Prize types** | Coupon code, free product, custom prize, no prize |
| **Storefront surfaces** | 4 theme blocks + 2 checkout targets |
| **Background queues** | 7 (BullMQ on Redis) |
| **Pricing** | 30-day free trial, then $1 every 30 days + 1.9% of each order that earns credits |

## How it works

<img src="docs/assets/journey.svg" alt="Customer journey: cart, order, credits, game link, play, win" width="100%" />

| Step | What the shopper sees | What happens underneath |
| --- | --- | --- |
| **1. Cart & checkout** | Credit progress in the cart page, the cart drawer and checkout. | Theme blocks call the app proxy; the checkout block calls `/api/checkout-progress`. Both read the active campaign's `creditPerAmount`, and the cart blocks also apply its credit scope. |
| **2. Order placed** | — | `orders/create` is verified and queued on `orders` (job ID `order-{shop}-{id}`, 5 attempts, exponential backoff). Orders without a customer (draft, POS, API) are skipped. |
| **3. Credits issued** | — | The worker loads the order's line items and their collections, keeps the ones in the campaign's scope and stores `credits = floor(eligible spend ÷ creditPerAmount)` on an `OrderAndPrize` row. If at least 1 credit is earned, it bills the 1.9% usage charge and emails the game link. |
| **4. Game link** | **Play to Claim** on the thank-you page, and a *"You've Earned Game Credits – Play & Win Now!"* email. | The link is `VITE_APP_URL?shop=…&token=<checkout token>&hmac=<HMAC-SHA256(token, SHOPIFY_API_SECRET)>`. |
| **5. Play** | The game opens full screen on any device. | `/api/game/start` loads the campaign, its visuals and prizes. Every `/api/game/play` spends one credit and draws the prize on the server. |
| **6. Win** | A congratulations screen with the prize. | Fulfilment is queued: coupon by email, free product added to the original order, or a custom-prize email plus an order note. |

After checkout the credits keep following the order: an **upsell** edit adds credits, a **refund** recalculates them, and a **cancellation** sets them to zero. The merchant's fee follows every change (see [Game credits](#game-credits) and [Billing](#billing)).

## Storefront touchpoints

<img src="docs/assets/storefront.svg" alt="Cart Credit Progress, Drawer Credit Progress, checkout progress, Play to Claim, Game Bar, Icon Widget" width="100%" />

### Theme app extension (`extensions/announcement-bar`)

Four Liquid blocks. They have no theme-editor settings of their own: everything they show comes from the app at runtime, so merchants only switch them on.

| Block | Type | Where it appears | What it does |
| --- | --- | --- | --- |
| **Cart Credit Progress** | App block (`target: section`) | Cart page, placed above the subtotal | Reads `/cart.js`, sends the line items to the app proxy and shows *"You will earn **3** game credits. Add **$12.00** more to get an additional credit, for more chances to win amazing prizes."* With credit scoping, it names the eligible products or collections. If nothing in the cart counts, it says so. *"win amazing prizes"* opens the prize popup. |
| **Drawer Credit Progress** | App embed (`target: body`) | Inside the theme's slide-out cart drawer | Finds the drawer footer using common theme selectors (`.cart-drawer__footer`, `cart-drawer .totals`, `.cart-drawer__summary`, `.drawer__footer`) and inserts the same message. A `MutationObserver` plus light polling re-renders it when the cart changes, with a guard against double renders. It reports whether the theme is compatible (see below). |
| **Game Bar** | App embed (`target: body`) | Fixed to the bottom of every page | For **logged-in** customers with unused credits: *"You have **3** game credits remaining. Click to play and claim your prizes now!"* It links straight into the game, and the page gets bottom padding so nothing is covered. |
| **Icon Widget** | App embed (`target: body`, `icon-widget.css`) | Floating on every page | A round icon drawn for the active game (gift, treasure box, blind box, scratch card or gachapon). Clicking it opens **"Prizes You Can Win"**: each prize with its image (or the game's default art), *"The more you shop, the more chances you get to win!"* and *"$25 spent earns you 1 Game Credit"*, including the scoped products. Display, background colour, icon colour, left or right side, and vertical and horizontal offsets come from **Settings**. The vertical offset accounts for the theme header and is recalculated on scroll and resize. |

#### App proxy

All four blocks talk to one endpoint, `/apps/proxy` (prefix `apps`, subpath `proxy`), served by `app/routes/app.proxy` and authenticated with `authenticate.public.appProxy`. The `block` query parameter picks what to return:

| `block` | Returns |
| --- | --- |
| `game_bar` | The logged-in customer's remaining credits and game link (none for guests) |
| `icon_widget` | Widget settings plus the active campaign's `creditPerAmount`, scope and prizes |
| `cart_progress` | `creditPerAmount`. Given `lineItems`, the scoped subtotal, the scope label and whether scoping applies (`app/api/cart-progress.server.ts`) |
| `theme_ping` | Stores `COMPATIBLE` / `NOT_COMPATIBLE` for the current theme ID and name in `ThemeCompatibility` |

**Theme compatibility.** Cart drawers differ from theme to theme. The drawer block pings once per theme to say whether it found a place to render. The dashboard shows that result for the merchant's live theme, so they know whether to add the cart-page block instead.

### Checkout UI extension (`extensions/post-purchase-gamification`)

A Preact extension (`api_version 2026-07`, network and API access enabled, English and French locales) with two targets:

| Target | Module | What it shows |
| --- | --- | --- |
| `purchase.checkout.block.render` | `checkout-progress.tsx` | An info banner: *"You'll earn 3 game credits with this purchase! Spend $12.00 more to earn another game credit."* It hides itself when no campaign is active. |
| `purchase.thank-you.block.render` | `gamification-button.tsx` | *"🎉 Congratulations! You earned 3 game credits with your order. Play now to claim a free reward!"*, a **Play to Claim** button and a preview of the game. It shows a static sample in the checkout editor and renders nothing when the order earned no credits. |

How the thank-you block gets its data:

1. It reads the backend URL from a shop metafield (`$app:gamification.app_backend_url`). The app writes this metafield on every install (`afterAuth`), so one build works for staging and production.
2. It calls `GET /api/checkout?orderID=…` with the **checkout session token**. The server verifies it with `authenticate.public.checkout`, and CORS only allows `https://extensions.shopifycdn.com`.
3. The order webhook may not have finished yet, and an upsell edit may still be processing (HTTP `425`). So the block **retries up to 5 times, 2 seconds apart**, before giving up quietly.
4. The preview image is the campaign's **generated screenshot** when there is one (see [preview generation](#background-workers)), otherwise a default GIF for that game.

### Setting up the storefront

The dashboard's **Storefront setup** card checks which pieces are switched on using App Bridge (`shopify.app.extensions()`). For anything missing, it shows the steps and a deep link:

- **Theme app embeds** → `themes/current/editor?context=apps`: switch on Drawer Credit Progress, Game Bar and Icon Widget, then save.
- **Thank you page** → `settings/checkout/editor?page=thank-you&context=apps`: add the *Post-purchase gamification* block.
- **Cart page (optional)** → `themes/current/editor?previewPath=/cart`: add *Cart Credit Progress* above the subtotal.

Once everything is on, the card turns into *"Storefront setup complete!"*.

## The admin app

Embedded with App Bridge and Polaris web components (`<s-page>`, `<s-section>`, `<s-banner>`…). Every admin page checks billing first and sends merchants without an active plan to Shopify's approval screen.

| Page | Route | What merchants do there |
| --- | --- | --- |
| **Dashboard** | `app.dashboard` | Welcome message, **Storefront setup** checklist, theme-compatibility status and four metrics for any date range: revenue from gamification, total game plays, average order value and average customer lifetime value. |
| **Campaigns** | `app.gamification-campaigns` | List of campaigns with status tabs (all, active, draft, scheduled, ended), search and sorting. |
| **Create / edit campaign** | `app.create-gamification-campaign`, `app.gamification-campaign.$id` | The campaign editor (below), with a live game preview. |
| **Orders & Prizes Won** | `app.orders` | Every order that earned credits, filtered by campaign: order, customer, order status, spent and refunded amounts, prizes won, remaining credits, date. Each row opens a detail modal. |
| **Settings** | `app.settings` | Icon Widget appearance and position, with an unsaved-changes bar. Defaults: shown, black background, white icon, right side, 25% vertical and 25% horizontal offset. |
| **Support** | `app.support` | A contact form that emails the ShopXR team through the `emails` queue. |

**Onboarding.** After a merchant approves the plan, a one-time **welcome popup** opens with a getting-started video, the setup guide, a link to book a call and WhatsApp support. `Shop.hasSeenWelcomePopup` remembers it has been shown, and an uninstall resets it.

### The campaign editor

| Section | Fields |
| --- | --- |
| **Basics** | Name, status (draft or live) |
| **Game Selection** | One of the five games, with a description and preview of each |
| **Game Credit System** | *Every $XX spend = 1 game credit*, plus **which purchases count**: *All products*, or *Specific products or collections* picked with the Shopify resource picker. Specific products can be narrowed to selected variants. |
| **Campaign Schedule Dates** | Start date and time, and an optional end date and time, in the shop's own time zone. Campaigns whose dates overlap another active or scheduled campaign are rejected, so only one campaign runs at a time. |
| **Prizes** | Prize name, type (coupon code, free product, custom prize, no prize), optional image, optional congratulatory message, and **winning probability**: a *percentage* (all percentage prizes must add up to 100) or a *game credit count* ("the Nth play wins this"). Coupons use a discount code the merchant created in Shopify. Free products use one or more selected products. |
| **Game visuals** (optional) | Desktop and mobile background images, closed and open gift-box images, text and button fonts, and colours for the congratulations message and the *Play again* button and its border. Images are uploaded to Shopify Files. |

A campaign's status is worked out from its dates: **scheduled** before the start, **active** between start and end, **ended** after the end, or **draft** if the merchant keeps it unpublished.

## The games

<img src="docs/assets/games.svg" alt="Treasure Box, Blind Box, 3D Treasure Box, Scratch Card, Gachapon" width="100%" />

| `gameType` | Game | Mechanic | Built with |
| :---: | --- | --- | --- |
| 1 | **Treasure Box** | Three chests, pick one | React + GSAP |
| 2 | **Blind Box** | Three mystery boxes, tap one | React + GSAP |
| 3 | **3D Treasure Box** | A real 3D chest (`Treasure-Box.glb`) unlocks in a castle scene | Three.js, React Three Fiber, drei, GSAP |
| 4 | **Scratch Card** | Scratch a canvas layer to reveal the prize, with sound | Canvas 2D + audio |
| 5 | **Gachapon** | Pull the lever, a capsule drops and opens | React + CSS keyframes |

The storefront versions live in `shopxr-gamification-app/` (Vite, React, zustand, deployed to Netlify). The admin has its own copies in `app/components/games/` for the live preview. Prototypes for a claw machine, a flappy-bird game with a leaderboard, whack-a-mole and a 3D lane runner are also there, but can't be selected yet.

## Game credits

All credit maths lives in `redis/utils/scoped-credit.ts` and the order, order-edit and order-status workers.

| Event | Rule |
| --- | --- |
| **Order created** | `credits = floor(eligible spend ÷ creditPerAmount)`. With *All products*, every line item counts. With *Specific*, a line item counts if its product is selected in full, its variant is selected, or it belongs to a selected collection. The matching line items are saved on the order (`scopedLineItems`) so later refunds can be matched to them. |
| **Upsell after checkout** (`orders/edited`) | Credits are recalculated from the **whole current order**, not added on top. Removals reduce them too. If an order that earned 0 credits now qualifies, it gets the full treatment: credits, game-link email and usage charge. |
| **Refund** (`refunds/create`) | *All* scope: `max(floor((subtotal − refunded products) ÷ creditPerAmount) − used, 0)`. *Specific* scope: the same, using only the refunded amounts of the scoped line items. Shipping and tax never count. Status becomes *partially refunded* or *refunded*. |
| **Cancellation** (`orders/cancelled`) | Remaining credits drop to 0 and the status becomes *cancelled*. A late refund webhook can't bring credits back. |

Each update runs as a conditional write (`NOT status = cancelled`), and the upsell path uses a row lock. That way, duplicate or out-of-order webhooks can't overwrite each other.

## The prize engine

<img src="docs/assets/prize-engine.svg" alt="Guards, transaction, prize tiers and fulfilment for each play" width="100%" />

The game front end never decides who wins. It sends "play" and animates whatever the server returns (`startGameSession` / `claimGamePrize` in `app/api/order-and-prize.server.ts`).

1. **Guards.** The link's HMAC must match, the game session must still be open, the game type must match the campaign and the order must have credit left.
2. **One transaction** (`db.$transaction`):
   - Spend a credit with a conditional update (`where remainingCredit > 0`), so two taps can't both spend the last credit.
   - Increment the campaign's `playCount` and store it as this session's `playNumber`.
   - Pick the prize in three tiers:

     | Tier | Prize mode | Rule |
     | --- | --- | --- |
     | 1 | **Game credit count** (`mode 2`) | Guaranteed: the prize whose value equals this `playNumber` wins (*"the 100th play wins the iPhone"*). |
     | 2 | **Percentage** (`mode 1`) | Weighted random draw across the percentage prizes. |
     | 3 | Fallback | *No Prize · "Better luck next time!"* |

   - Save a **snapshot** of the prize on the `GameSession`, so editing or deleting a prize later never rewrites what someone won.
3. **Fulfilment** is queued, never done inline:

| Prize type | Shopper gets | How |
| --- | --- | --- |
| **Coupon** | The merchant's discount code by email (*"You've Unlocked a Special Discount!"*) | `emails` → Resend `discount-code` template |
| **Free product** | The product shipped with their order | `cart` → `orderEditBegin` → `orderEditAddVariant` → 100% line-item discount → commit, with a staff note and customer notification |
| **Custom prize** | Anything off-catalogue, e.g. *"a brand-new iPhone 17"* (*"You've Unlocked a Special Prize!"*) | `emails` (custom-prize template with image) + `notes`, which writes an order note so staff can follow up |
| **No prize** | *"Better luck next time"* | — |

## Billing

<img src="docs/assets/billing.svg" alt="Install, plan approval, usage charges, upsell charges, refund credits and cancellation credits" width="100%" />

Billing uses Shopify's app subscriptions (`app/shopify.server.ts`, `redis/api/shopify/billing.server.ts`):

- **Plan** `UsagePlan`: **$1 every 30 days** plus a usage line item capped at **$100,000** per period (*"1.9% of the total amount"*).
- **Free trial: 30 days, once per shop.** `Shop.trialEndsAt` is set on the first install and kept on uninstall. A reinstall gets only the days left (`getRemainingTrialDays`), which closes the "reinstall for a new trial" loophole.
- **Test mode** is decided by the store, not the environment. Development stores (`plan.partnerDevelopment`) always get test charges and test credits.
- **Usage charge per order:** 1.9% of the order subtotal, recorded once an order earns at least one credit. The charge ID is stored in `OrderAndPrize.usageChargeId`, so a retried job never bills twice.
- **Upsell charge:** 1.9% of the net amount an edit adds, once per edit (`editUsageCharges`). `pendingEditId` makes the thank-you block wait (HTTP `425`) while an edit is being processed.
- **Refunds → app credit:** 1.9% of the refunded **merchandise** (shipping and tax excluded) is credited back through the **Shopify Partner API** (`appCreditCreate`). Refund IDs already credited are kept in `refundAppCredits`. The shop's Partner ID is looked up once and cached on `Shop.partnerShopId`.
- **Cancellation → app credit:** whatever usage on that order hasn't been credited yet is returned, using the real amounts of its usage records, so refund-then-cancel never credits twice.
- **Currency:** each amount is converted to the subscription's billing currency when the order's shop or presentment currency differs.

## Architecture

<img src="docs/assets/architecture.svg" alt="Shopify, Fly.io app and worker processes, Postgres, Redis, Netlify game app, Resend, GitHub Actions" width="100%" />

| Piece | Where | Responsibility |
| --- | --- | --- |
| **Admin app** | `app/routes/app.*` | The pages above. Every loader authenticates with `authenticate.admin` and checks billing. |
| **Storefront API** | `app/routes/api.checkout*.tsx`, `app.proxy` | Checkout extension endpoints (checkout session token, CORS limited to `extensions.shopifycdn.com`) and the app proxy for the theme blocks. |
| **Game API** | `app/routes/api.game.{start,play,claim}.tsx` | Used by the game app. Authenticated by the signed link (`X-Game-Hmac`), CORS limited to `VITE_APP_URL`. |
| **Webhooks** | `app/routes/webhooks.*` | Verify, enqueue, return `200`. If queueing fails (for example, Redis is down) they return an error so Shopify retries. Order topics are registered from code on install (`initializeWebhooks`); app, scope and GDPR topics come from `shopify.app.toml`. |
| **Crons** | `api.cron.sync-analytics`, `api.cron.backfill-previews` | Protected by the `x-cron-secret` header and triggered from GitHub Actions. |
| **Workers** | `redis/worker/*` | Seven BullMQ queues (below), run by a separate Fly process. |
| **Game app** | `shopxr-gamification-app/` | Reads `?shop&token&hmac` and talks only to the Game API. |

### Background workers

Queue names get a `-staging` suffix outside production (`redis/queue-env.ts`), so staging and production can share one Redis without taking each other's jobs.

| Queue | Fed by | Job |
| --- | --- | --- |
| `orders` | `orders/create` | Work out scoped credits, create `OrderAndPrize`, bill the usage charge, queue the game-link email |
| `order-edit` | `orders/edited` | Recalculate credits after an upsell, charge 1.9% on the added amount, under a row lock |
| `order-status` | `orders/cancelled`, `refunds/create` | Recalculate or zero credits, update status, issue Partner API app credits |
| `emails` | order worker, prize fulfilment, support form | Resend emails: game link, discount code, custom prize, support request |
| `cart` | free-product prizes | Add the prize variant to the original order with a 100% discount |
| `notes` | custom prizes | Write an order note for staff |
| `preview-generation` | campaign create/edit, backfill cron | Open the campaign's game in headless **Playwright Chromium** using an internal test order, start it, screenshot the game area at 2× and upload it to Shopify Files as the campaign's preview. The old file is deleted. |

Most jobs retry 3–5 times with exponential backoff, and job IDs are built from the shop, order and edit IDs, so the same event is processed once. Orders fetched from Shopify are cached in Redis to save API calls.

## Merchant lifecycle

`Shop` records each install (`installedAt`, contact name, email and phone, `uninstalledAt`).

- **Install / reinstall** (`afterAuth`): registers webhooks, writes the backend-URL metafield, upserts the shop, sends a `shop_installed` event to **Resend** (which starts the welcome automation), removes the contact from the churned audience and marks them `installed`.
- **Uninstall** (`app/uninstalled`): deletes sessions, sets `uninstalledAt` with a one-time atomic write so duplicate deliveries do nothing, resets the welcome popup and sends `shop_uninstalled` for the goodbye email and churned audience.
- Staging sends `_staging` event names, and `TEST_EMAIL_OVERRIDE` sends all mail to one inbox during testing.

## Analytics

A nightly GitHub Action (`sync-analytics.yml`, 23:59 UTC) calls `/api/cron/sync-analytics`. It saves one `ShopAnalytics` row per shop per month: average order value, repeat-customer rate, customer lifetime value, revenue from gamified orders, ShopXR revenue, monthly revenue, games played and credits issued. Mid-month runs compute month-to-date figures. `backfill-analytics.yml` recomputes chosen past months on demand. Every run is logged in `CronLog`.

Production analytics leave out Shopify **test orders** (`-test:true`); staging only counts them. Internal orders used for preview screenshots (`isInternalTest`) never appear in analytics or in Orders & Prizes.

## Feature flags

`FeatureFlag` + `FeatureFlagShop` with `isFeatureEnabled(key, shop)` (`app/utils/feature-flag.server.ts`). Each flag has a master switch, a 0–100% gradual rollout (each shop is hashed into a stable bucket) and a per-shop whitelist that always wins.

## Data model

```mermaid
erDiagram
    GamificationCampaign ||--o{ Prize : offers
    GamificationCampaign ||--o{ OrderAndPrize : "credits orders"
    OrderAndPrize ||--o{ GameSession : "one per play"
    Prize |o--o{ GameSession : "won in"
    File |o--o| Prize : image
    File |o--o| GamificationCampaign : "backgrounds, gift boxes, preview"
    FeatureFlag ||--o{ FeatureFlagShop : whitelists

    Shop {
        string domain PK
        string contactEmail
        datetime installedAt
        datetime uninstalledAt
        datetime trialEndsAt
        string partnerShopId
        bool hasSeenWelcomePopup
    }
    GamificationCampaign {
        int id PK
        string shop
        int status "active, draft, scheduled, ended"
        datetime start
        datetime end
        int gameType "1-5"
        int creditPerAmount
        enum scopeType "ALL, SPECIFIC"
        json scopedResources "products, variants, collections"
        int playCount
        string generatedPreviewImageID
    }
    Prize {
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
        json scopedLineItems
        string gameToken UK
        string hmac UK
        int status "active, cancelled, refunded, partial"
        string usageChargeId
        json editUsageCharges
        string pendingEditId
        json refundAppCredits
        bool isInternalTest
    }
    GameSession {
        string sessionID UK
        enum status "PENDING, COMPLETED"
        int playNumber
        json prizeSnapshot
    }
```

Campaigns, orders, widget settings and analytics are keyed by the shop's domain, which is also `Shop`'s primary key. Other tables: `WidgetSettings` (Icon Widget look per shop), `ThemeCompatibility` (per shop and theme), `ShopAnalytics` and `CronLog` (nightly metrics), `Session` (Shopify sessions) and `User` / `UserSession` / `Account` / `Verification` (internal auth tables).

### Migration history

35 Prisma migrations in `prisma/migrations`, January–November 2026:

| Period | What changed |
| --- | --- |
| Jan 2026 | Initial tables (campaigns, prizes, orders and prizes, files, sessions), soft-deleted prizes, widget settings, auth tables |
| Feb–Mar 2026 | Monthly shop analytics, cron log, soft-deleted campaigns, prize snapshots, order status |
| Apr–Jul 2026 | Prize reservations (later replaced), a usage-record table (added then removed), credit details on orders, the `GameSession` table |
| Aug 2026 | `usageChargeId`, game stats in analytics, campaign visual customisation |
| Oct 2026 | Internal test-order flag, generated preview images, credit scoping (`scopeType`, `scopedResources`, `scopedLineItems`), theme compatibility (re-keyed by theme), feature flags, upsell usage charges |
| Nov 2026 | Refund app credits, the `Shop` table with Partner ID, contact details, install/uninstall timestamps, `trialEndsAt` and `pendingEditId` |

## Project structure

```text
.
├── app/
│   ├── routes/                 # admin pages, game + storefront APIs, webhooks, crons, app proxy
│   ├── api/                    # campaigns, prizes, orders, sessions, analytics, cart progress, theme checks
│   │   └── shopify/            # Admin GraphQL: order edits, files, metafields, shop details
│   ├── components/
│   │   ├── gamification-campaign/  # form, credit scope picker, prizes, scheduler, visuals, live preview
│   │   ├── games/              # admin previews of each game (+ prototypes)
│   │   ├── common/             # ExtensionNotice (setup guide), GetStartedModal, date pickers…
│   │   └── dashboard/ orders_and_prizes/ settings/ support/
│   ├── utils/                  # trial, feature flags, theme-extension helpers, logger
│   └── shopify.server.ts       # app config, billing plan, afterAuth (install flow)
├── redis/
│   ├── queue.ts  queue-env.ts  client.ts  cache.ts
│   ├── worker/                 # orders, order-edit, order-status, emails, cart, notes, preview-generation
│   ├── utils/                  # scoped-credit.ts, finalize-order-credit.ts
│   └── api/                    # worker-side Shopify (billing, Partner API, orders) + Resend (email, audiences)
├── extensions/
│   ├── post-purchase-gamification/   # checkout UI extension (Preact): checkout + thank-you targets
│   └── announcement-bar/             # theme app extension: 4 Liquid blocks, game icons, assets
├── shopxr-gamification-app/    # the storefront game SPA (Vite, R3F, zustand) → Netlify
├── prisma/                     # schema + 35 migrations
├── scripts/                    # branch-guarded dev/deploy scripts (local, staging, prod)
├── .github/workflows/          # Netlify deploys, analytics sync/backfill, preview backfill
├── Dockerfile  fly.toml  fly.staging.toml
└── shopify.app.toml  shopify.app.staging.toml  shopify.web.toml
```

## Getting started

### Prerequisites

- Node.js **20.10+** and npm
- [Shopify CLI](https://shopify.dev/docs/api/shopify-cli), a [Partner account](https://partners.shopify.com) and a development store
- PostgreSQL and Redis
- A [Resend](https://resend.com) API key
- For campaign previews: Playwright Chromium (`npx playwright install chromium`)

### 1. Install

```bash
git clone https://github.com/Eesha-Shahid/shopify-app-post-purchase-gamification.git
cd shopify-app-post-purchase-gamification
npm install
(cd shopxr-gamification-app && npm install)
```

### 2. Configure

`.env.local` for local development (`npm run dev:local` copies it to `.env`):

```bash
# Shopify app
SHOPIFY_API_KEY=
SHOPIFY_API_SECRET=                # also signs game links
SHOPIFY_APP_URL=
SCOPES=read_product_listings,read_products,write_products,read_files,write_files,write_app_proxy,read_themes,write_themes,read_orders,read_all_orders,write_orders,read_customers,write_customers,write_order_edits
SHOPIFY_ADMIN_APP_SLUG=post-purchase-gamification   # billing return URLs
# SHOP_CUSTOM_DOMAIN=

# Shopify Partner API (refund and cancellation app credits)
SHOPIFY_PARTNER_ORGANIZATION_ID=
SHOPIFY_PARTNER_API_TOKEN=         # needs the "View financials" permission
SHOPIFY_PARTNER_APP_ID=

# Data
DATABASE_URL=postgresql://user:password@localhost:5432/gamification
REDIS_URL=redis://localhost:6379

# Email
RESEND_API_KEY=
RESEND_WELCOME_AUDIENCE_ID=
RESEND_CHURNED_AUDIENCE_ID=
# TEST_EMAIL_OVERRIDE=you@example.com   # send every email here while testing

# Game app + crons
VITE_APP_URL=http://localhost:5173  # where the game app runs (link base + CORS origin)
CRON_SECRET=                        # any long random string

NODE_ENV=development                # "production" drops the queue suffix and filters test orders
```

`shopxr-gamification-app/.env`:

```bash
VITE_SHOPIFY_APP_URL=https://<your-tunnel-or-app-url>
```

### 3. Database

```bash
npm run setup            # prisma generate && prisma migrate deploy
```

### 4. Run

```bash
npm run dev:local        # Shopify CLI with .env.local (tunnel, admin, extensions)
npm run workers          # all 7 workers in watch mode
cd shopxr-gamification-app && npm run dev
```

Install the app on your development store and approve the plan (development stores are only ever test-charged). Then:

1. Create a campaign and make it active.
2. Follow the dashboard's **Storefront setup**: switch on the app embeds, add the thank-you block and, if you like, the cart block.
3. Place an order to get credits, a Play to Claim button and the game-link email.

## Environments and scripts

There are three environments, each with its own env file, Shopify app config and branch guard:

| Environment | Env file | Shopify config | Allowed branch |
| --- | --- | --- | --- |
| Local | `.env.local` | active CLI config | any branch **except** `main` / `staging` |
| Staging | `.env.staging` | `shopify.app.staging.toml` (*ShopXR: Gamification Staging*) | a `staging` branch |
| Production | `.env.production` | `shopify.app.toml` | `main` |

The `dev:*` and `deploy:*` scripts check the current branch, swap the right env file into `.env`, and put the original back on exit, so you can't accidentally run production with staging settings.

| Script | What it does |
| --- | --- |
| `npm run dev:local` / `dev:staging` / `dev:prod` | `shopify app dev` with that environment's settings |
| `npm run deploy:staging` / `deploy:prod` | `shopify app deploy` of app config and both extensions |
| `npm run staging` / `prod` | Switch the active Shopify CLI config |
| `npm run workers` | All seven workers with `tsx watch` via `concurrently` |
| `npm run worker:<name>` | One worker: `order`, `order-edit`, `order-status`, `email`, `cart`, `note`, `preview-generation` |
| `npm run worker:prod` | `prisma generate` + every worker in one process (`redis/worker/index.ts`) |
| `npm run setup` | Generate the Prisma client and apply migrations |
| `npm run migrate:staging` / `migrate:prod` | Apply migrations with that environment's `DATABASE_URL` |
| `npm run typecheck` | React Router typegen + `tsc --noEmit` |
| `npm run graphql-codegen` | Regenerate Admin API types |

## Database migrations

```bash
# 1. Change prisma/schema.prisma, then create a migration locally
npx prisma migrate dev --name add_something

# 2. Commit the new folder in prisma/migrations

# 3. Apply it to staging, then production
npm run migrate:staging
npm run migrate:prod
```

Production also applies pending migrations when the app starts: `docker-start` runs `npm run setup` before `react-router-serve`. Keep migrations backwards-compatible, because the worker process may still be running the previous release for a moment.

## Deployment

| Component | Target | How |
| --- | --- | --- |
| **App + workers** | Fly.io: `fly.toml` (production, `sin`), `fly.staging.toml` | A multi-stage `Dockerfile`: build on `node:20-alpine`, run on `node:20-bookworm-slim` with Playwright Chromium installed. Two process groups from one image: `app` (`npm run docker-start`, 1 GB, health check `GET /health`, at least 1 machine) and `worker` (`npm run worker:prod`, 1 GB). |
| **Shopify config + extensions** | Partner Dashboard | `npm run deploy:staging` / `npm run deploy:prod` |
| **Game app** | Netlify | `.github/workflows/main.yml`: `main` deploys production through the shared `shopxr-lib/common` workflow; `staging` deploys to a `staging` alias. |
| **Crons** | GitHub Actions | `sync-analytics.yml` (nightly), `backfill-analytics.yml` (manual, choose months), `backfill-preview.yml` (manual, choose production or staging) |

```bash
fly deploy                              # production
fly deploy --config fly.staging.toml    # staging
fly secrets set DATABASE_URL=... REDIS_URL=... SHOPIFY_API_SECRET=... RESEND_API_KEY=... \
  SHOPIFY_PARTNER_API_TOKEN=... CRON_SECRET=...
```

## Security and reliability

- **Signed game links.** HMAC-SHA256 of the order's checkout token with the app secret. The Game API rejects anything else.
- **Each caller has its own authentication:** App Bridge session tokens for the admin, `authenticate.public.checkout` for the checkout blocks, `authenticate.public.appProxy` for theme blocks, Shopify HMAC for webhooks, a shared secret for crons.
- **Narrow CORS.** Checkout endpoints answer only `extensions.shopifycdn.com`; game endpoints answer only the game app.
- **Never twice.** Atomic credit spending inside transactions, deterministic job IDs, stored usage-charge IDs, credited-refund lists and an atomic uninstall claim. Duplicate webhooks, retries and double taps can't double-spend, double-bill or double-credit.
- **Fast webhooks.** Handlers only verify and enqueue. All the work happens in workers with retries.
- **Privacy.** Handlers for `customers/data_request`, `customers/redact` and `shop/redact`. `app-store-review-requirements.md` tracks the App Store review checklist.

## Known limitations

- The **checkout progress** banner uses the full checkout subtotal. It doesn't yet apply credit scoping the way the cart blocks and the order worker do.
- **Preview screenshots** are generated for Treasure Box and Blind Box. Other games use a default GIF on the thank-you page.
- The **Game Bar** only appears for logged-in customers, because guest credits can't be looked up from the storefront.
- **Feature flags** are in place, but no flags are wired into the app yet.
- The claw, flappy-bird, whack-a-mole and 3D lane games are prototypes and can't be picked in a campaign.

## Tech stack

**Admin & API**: React Router 7, Shopify App React Router, App Bridge, Polaris web components, Tailwind, dnd-kit, react-color, zod<br />
**Data & jobs**: Prisma, PostgreSQL, Redis (ioredis), BullMQ, Resend (email + audiences), Playwright<br />
**Games**: React 18, Three.js, React Three Fiber, drei, GSAP, Canvas 2D, zustand, Vite<br />
**Shopify surfaces**: Admin GraphQL API, Billing API, Partner API, Order Editing, Files, Metafields, Checkout UI extensions (Preact), Theme app extensions (Liquid), App Proxy, webhooks<br />
**Infra**: Fly.io, Netlify, GitHub Actions, Docker

---

<div align="center">
<sub>Built by <a href="https://github.com/Eesha-Shahid">Eesha Shahid</a> at <a href="https://shopxr.org">ShopXR</a>.</sub>
</div>
