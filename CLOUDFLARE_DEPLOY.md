# Cloudflare PvP deploy (free / $5 Workers)

SpaceForce Blitz uses a Worker, two Durable Objects (`MatchRoom`, `Matchmaker`), D1 for ratings/telemetry, and R2 for JSON replays. The GitHub Pages client stays playable offline until `VITE_PVP_API_URL` is set.

## 1. Install Wrangler and log in

```bash
npm install
npx wrangler login
```

## 2. Create D1 and R2 (free tier)

```bash
npx wrangler d1 create spaceforce
npx wrangler r2 bucket create spaceforce-replays
```

Copy the D1 `database_id` into `worker/wrangler.toml` (`REPLACE_WITH_D1_DATABASE_ID`).

## 3. Apply schema and deploy

```bash
npx wrangler d1 migrations apply spaceforce --remote --config worker/wrangler.toml
npx wrangler deploy --config worker/wrangler.toml
```

Wrangler prints a URL such as `https://spaceforce-pvp.<account>.workers.dev`.

Local Worker dev:

```bash
npx wrangler d1 migrations apply spaceforce --local --config worker/wrangler.toml
npx wrangler dev --config worker/wrangler.toml
```

Then run the Vite app with:

```bash
VITE_PVP_API_URL=http://127.0.0.1:8787 npm run dev
```

## 4. Point GitHub Pages at the Worker

In the GitHub repo: **Settings → Secrets and variables → Actions → Variables**

- Name: `VITE_PVP_API_URL`
- Value: `https://spaceforce-pvp.<account>.workers.dev`

The Pages workflow already forwards that variable into `npm run build`. Until it is set, the production build keeps Daily Seed, Hotseat/AI Blitz, local replays, and the built-in Caster demo.

## 5. HTTP / WebSocket map

| Path | Purpose |
| --- | --- |
| `GET /api/leaderboard` | Top 100 Glicko-2 |
| `GET /api/balance` | Faction win-rates and average victory turns |
| `GET/POST /api/daily` | Daily Seed Solo Ladder |
| `GET /api/replays/:id` | JSON replay from R2 |
| `GET /ws/queue` | Ranked queue + challenge board |
| `GET /ws/room/:code` | Authoritative 1v1 room + spectators |

Durable Objects use the WebSocket Hibernation API (`acceptWebSocket`) so idle rooms stay cheap on the Free / $5 plan.
