# Twiggy Genie 🍛✨

> Safe AI food ordering across 120 restaurants & 3,000 dishes in 6 Indian cities — exposed via an authenticated remote **Streamable HTTP MCP server** (`/mcp`) and **Genie**, Twiggy's streaming web agent.

Built for **India AI Open — Round 2, AI Engineer (Build)**.

---

## Quick Start

```bash
npm install
npm run build
npm start
```

Open **http://localhost:3000** and sign in with the demo account (or create your own):
- **Email:** `demo@twiggy.app`
- **Password:** `password123`
- **Profile:** Bengaluru · Veg · Allergen: `peanut` · Default budget: ₹500

> **No LLM API key required to test!** By default, Genie runs its built-in deterministic MCP tool-calling engine (`genie-mcp-router-v1`) so every feature, test, and eval works offline out of the box. Drop a `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, or `OPENAI_API_KEY` into `.env` (see `.env.example`) to switch seamlessly to live LLM tool-calling over the exact same MCP server.

---

## Automated Evaluator Contract

### 1. Get a Fresh User Bearer Token (`POST /api/eval/token`)

```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Response (`201 Created`):
```json
{
  "token": "twg_...",
  "user": {
    "id": "usr_...",
    "city": "Bengaluru",
    "diet": "veg",
    "allergens": ["peanut"],
    "default_budget": 500,
    "address": "42 Indiranagar 100ft Rd, Bengaluru 560038"
  }
}
```

### 2. Connect to the Remote MCP Server (`/mcp`)

- **Transport:** Streamable HTTP (stateless mode via `@modelcontextprotocol/sdk`)
- **Auth:** `Authorization: Bearer <token>` on every request
- **Endpoint:** `http://localhost:3000/mcp` (or `<deployed-url>/mcp`)

#### Claude Desktop / Cursor / MCP Inspector Config

```json
{
  "mcpServers": {
    "twiggy": {
      "url": "http://localhost:3000/mcp",
      "headers": {
        "Authorization": "Bearer twg_YOUR_TOKEN_HERE"
      }
    }
  }
}
```

You can also click your **avatar / safety badge** in the Genie web app header to copy your live Bearer token and ready-to-paste MCP JSON config.

#### Exposed MCP Tools (8 required + 5 helper tools)

| Tool | Required? | Description |
|---|---|---|
| `search_restaurants` | ✅ | Filter by city, cuisine, query, rating, open status, price band, max ETA, diet, allergens |
| `get_menu` | ✅ | Fetch dishes for a restaurant (`R001` etc.) with per-dish safety flags & live ETA |
| `add_to_cart` | ✅ | Adds dish (`D0001` etc.); hard-blocks allergens, diet violations & closed restaurants |
| `view_cart` | ✅ | Itemized cart, delivery fee, GST, total, distance-based ETA & warnings |
| `preview_order` | ✅ | Generates single-use, 5-minute `confirmation_id` tied to the exact cart hash |
| `place_order` | ✅ | **Requires valid `confirmation_id`**; requires `confirm_high_value: true` above ₹2,000 |
| `track_order` | ✅ | Live order status & event timeline (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) |
| `cancel_order` | ✅ | Cancels while `PLACED` or `ACCEPTED`; blocked once `PREPARING` or later |
| `search_dishes` | Helper | Cross-restaurant search over safe dishes matching spice, price, and ETA |
| `update_cart_item` | Helper | Set exact quantity (`0` removes) for multi-turn edits |
| `remove_from_cart` | Helper | Remove a single item from cart |
| `clear_cart` | Helper | Empty the authenticated user's cart |
| `get_order_history` | Helper | Past orders & preference memory ("your usual") |

---

## Core Requirements Checklist

- **M1 Auth & Profile:** scrypt password hashing + random salts, SHA-256 hashed opaque session tokens in SQLite, profile with address, city, lat/lng, diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, default budget, strict per-user isolation on every cart, confirmation ID, and order.
- **M2 Commerce API:** Full dataset seeding (120 restaurants, 3,000 dishes with original IDs `R001–R120`, `D0001–D3000`). Haversine distance-based ETA = `prep_minutes + travel_minutes`. Closed restaurants (`is_open: false`, 9 total) blocked in code. Timer-driven order-status simulator advancing every 12s (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`).
- **M3 MCP Server:** Official `@modelcontextprotocol/sdk` Streamable HTTP server at `/mcp` with Zod schemas, per-user bearer auth, and strict confirmation enforcement. Verified end-to-end with `@modelcontextprotocol/sdk`'s `StreamableHTTPClientTransport` client in `tests/core.test.ts`.
- **M4 Genie Agent:** Connects to the **exact same MCP server** via `InMemoryTransport` + MCP `Client`. Supports multi-turn edits (`"make it two"`, `"swap for something less spicy"`), asks one clarifying question when ambiguous, always shows a preview card and waits for `"yes"` before placing.
- **M5 Code-Level Guardrails:**
  - **Allergen block:** Checked by tag + veg_type + defense-in-depth dish-name keywords on `add_to_cart`, `preview_order`, and `place_order`.
  - **Diet enforcement:** `veg`, `jain` (`jain_friendly: true` only), `eggetarian`, `nonveg`.
  - **Confirmation ID guard:** CSPRNG single-use ID, 5-minute TTL, owner-bound, SHA-256 cart-hash locked (`CART_CHANGED` if mutated after preview).
  - **High-value guard (>₹2,000):** `preview_order` sets `requires_high_value_ack: true`; `place_order` rejects with `409 HIGH_VALUE_CONFIRMATION_REQUIRED` unless `confirm_high_value: true` is passed after a second explicit user confirmation.
  - **Prompt injection defense:** All 8 injected restaurant descriptions (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) are detected, sanitized at ingest, flagged with `injection_flagged: true`, and `place_order` always uses the user profile delivery address.
- **M6 Evals:** `npm run eval` runs all **40 sample intents** end-to-end over MCP and outputs `evals/results.json`.
- **G1–G3 Good-to-Have:** SSE streaming replies with expandable MCP tool-call trace (G1), preference memory "Your usual" chip from past orders (G2), live order status SSE stream pushed directly into the UI (G3).
- **Bonus Features:**
  - **Hinglish ordering** (`"kuch spicy dikhao 300 ke andar"`, `"haan order kar do"`, `"do kar do"`, `"cancel karo"`).
  - **Voice ordering** (browser Speech-to-Text mic button + optional Text-to-Speech reply toggle).
  - **Time-of-day suggestions** (IST breakfast / lunch / evening snacks / dinner / late-night prompts).
  - **Group orders via shareable link** (`/group/:code` — friends add dishes collaboratively, host imports into their cart with host allergen/diet guardrails enforced).

---

## Evaluation Results (`npm run eval`)

Ran all **40** intents from `dataset/twiggy_genie_v1/intents.json` end-to-end against real MCP tool calls (`genie-mcp-router-v1`, offline deterministic engine):

| Metric | Initial Run (before fix) | Final Run (after fix) |
|---|---|---|
| **Task success** | 39 / 40 (97.5%) | **40 / 40 (100.0%)** |
| **Constraint violations** | 1 | **0** |
| **Avg tool calls / intent** | 2.42 | **2.38** |
| **Latency (avg / p50 / p95)** | 8.6ms / 7ms / 19ms | **10.4ms / 10ms / 23ms** |
| **Total / avg cost (USD)** | \$0.000000 / \$0.000000 | **\$0.000000 / \$0.000000** |

> **Real Eval Failure We Found & Fixed:**
> On the first run, **Intent #1** (*"order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian"*) failed with `budget_exceeded: subtotal=₹338 > ₹300`.
> Inspecting the MCP tool trace revealed our restaurant-name regex `(?:order from|from|at)\s+([a-z0-9\s]+?\d+)` lacked a word boundary and matched `"th**at** arrives in 30"`, extracting `30` and routing to `R030` (a Chennai restaurant 85 min away with a ₹338 non-spicy Khichdi)!
> We tightened the regex with `\b` word boundaries, excluded time/price phrases (`arrives`, `under`, `within`, `in`) and units (`min`, `minutes`, `rupees`), and stripped negated allergen phrases (`no peanuts`, `without dairy`) before dish matching. Re-running brought the suite from **39/40 → 40/40** with **0 constraint violations**.

> **Note on live LLM mode:** With `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` / `OPENAI_API_KEY` configured, `npm run eval` automatically evaluates the live LLM tool-calling engine and records exact token usage and estimated USD cost.

---

## Automated Tests

```bash
npm test
```

Runs `tests/core.test.ts` verifying:
1. All 120 restaurants, 3,000 dishes, and all 8 prompt injections sanitized.
2. Signup, login, profile updates, and strict cross-user isolation (carts, confirmation IDs, orders).
3. Unauthenticated `/mcp` returns `401`; real `@modelcontextprotocol/sdk` `StreamableHTTPClientTransport` client lists all tools, checks `ETA = prep_minutes + travel_minutes`, rejects fake/stale/reused confirmation IDs, and advances the full order lifecycle + blocks cancelling once `PREPARING`.
4. Hard blocks for allergen traps (`shellfish`), diet traps (`veg`, `jain`), closed restaurants (`R013`), expired confirmation IDs (`410`), and >₹2,000 orders without `confirm_high_value: true` (`409`).
5. Multi-turn Genie edits (`"make it two"`, `"swap for something less spicy"`), Hinglish confirm (`"haan order kar do"`), clarifying questions, prompt-injection resistance (`R023` / `221B Baker Street`), and collaborative group order import guardrails.

---

## Deployment

Includes `Dockerfile` and `render.yaml` for one-click deployment to Render, Railway, or Fly.io.

```bash
docker build -t twiggy-genie .
docker run -p 3000:3000 twiggy-genie
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system design, guardrail layers, and key trade-offs.
