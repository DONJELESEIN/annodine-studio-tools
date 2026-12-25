# Annodine Studio Tools & Public MCP Server

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-donjelesein-annodine-studio-tools-657deae5/badge.svg)](https://www.tensorblock.co/mcp/servers/github-donjelesein-annodine-studio-tools-657deae5)

[![DONJELESEIN/annodine-studio-tools MCP server](https://glama.ai/mcp/servers/DONJELESEIN/annodine-studio-tools/badges/score.svg)](https://glama.ai/mcp/servers/DONJELESEIN/annodine-studio-tools)

[![License: MIT](https://img.shields.io/badge/Code_License-MIT-blue.svg)](LICENSE)
[![Data License: CC0-1.0](https://img.shields.io/badge/Data_License-CC0_1.0-lightgrey.svg)](data/observatory-2027/LICENSE-CC0-1.0.txt)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25611941.svg)](https://doi.org/10.5281/zenodo.25611941)
[![MCP Live](https://img.shields.io/badge/MCP-Streamable_HTTP_Live-brightgreen.svg)](https://www.annodinestudio.fr/mcp)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-success.svg)](package.json)

Clean-room, **zero-dependency**, **MIT-licensed** JavaScript (Node.js ESM & Cloudflare Workers) production engineering toolkit, **open-data 2027 Global Studio Pricing Observatory (CC0-1.0)**, and **live read-only Model Context Protocol (MCP) server** by **[Annodine Studio Paris](https://www.annodinestudio.fr/en/)** (`SAS ANNODINE STUDIO`, 6 Rue Eugène Berthoud, 93400 Saint-Ouen-sur-Seine — Porte de Clignancourt, 10 min from Paris 18th).

- **Live Remote MCP Endpoint:** [`https://www.annodinestudio.fr/mcp`](https://www.annodinestudio.fr/mcp) *(JSON-RPC 2.0 Streamable HTTP · 8 read-only tools · zero API key · 0 cookies)*
- **Interactive Web Production Tools:** [https://www.annodinestudio.fr/en/tools/](https://www.annodinestudio.fr/en/tools/)
- **2027 Global Studio Pricing Observatory:** [https://www.annodinestudio.fr/en/2027-pricing-index/](https://www.annodinestudio.fr/en/2027-pricing-index/)
- **Zenodo Open Dataset Archive:** [https://zenodo.org/records/25611941](https://zenodo.org/records/25611941) · DOI [`10.5281/zenodo.25611941`](https://doi.org/10.5281/zenodo.25611941)
- **Wave 4 Multilingual Production Platform:** **125 live URLs** · **13 languages** · **4 international PFW showroom hubs** · **8 FR/EN equipment guides** · **31 official studio photos** in the XML Image Sitemap ([`sitemap.xml`](https://www.annodinestudio.fr/sitemap.xml))
- **Studio Website:** [https://www.annodinestudio.fr/en/](https://www.annodinestudio.fr/en/)

---

## Connect to the Live Remote MCP Server

No API key, no OAuth flow, no local install required. Point any MCP-compatible client directly at **`https://www.annodinestudio.fr/mcp`** (Streamable HTTP, JSON-RPC 2.0, read-only, zero cookies).

### Claude Code (CLI)

```bash
claude mcp add --transport http annodine-studio https://www.annodinestudio.fr/mcp
```

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "annodine-studio": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://www.annodinestudio.fr/mcp"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "annodine-studio": {
      "url": "https://www.annodinestudio.fr/mcp"
    }
  }
}
```

### Windsurf (`~/.codeium/windsurf/mcp_config.json`)

```json
{
  "mcpServers": {
    "annodine-studio": {
      "serverUrl": "https://www.annodinestudio.fr/mcp"
    }
  }
}
```

### Direct JSON-RPC 2.0 Verification (`curl`)

```bash
curl -s -X POST https://www.annodinestudio.fr/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

---

## 8 Read-Only MCP Tools

| # | Tool Name | What It Computes |
| :---: | :--- | :--- |
| 1 | `estimate_paris_studio_quote` | Exact integer-cent EUR production quote (with optional indicative USD/GBP FX), `two_hours` / `half_day` (5h) / `full_day` (10h), 66 live gear items (29 free + 37 paid), progressive e-commerce retouching, +25% weekend surcharge, multi-day tiers, lighting assistant, catering, French VAT 20%, and 6-month subscription savings. |
| 2 | `search_annodine_equipment` | Search and filter the verified 66-item on-site inventory (37 paid rentals + 29 items included free with studio hire) by keyword, category, or pricing tier. |
| 3 | `calculate_studio_footprint` | Exact optical trigonometry (`FOV = 2 * atan(sensor / (2 * focal))`) across 7 sensor formats and 6 subject presets to compute camera-to-subject distance, backdrop width, required stage depth/width/ceiling, and recommend Studio 1, Studio 2, or Dual Studios. |
| 4 | `compare_studio_lighting_and_power` | Compare technical specifications and daily rental rates across 9 flagship strobes and LEDs (Profoto, Godox, Aputure, Nanlite) and audit 230V 16A/32A circuit loads with overload alerts. |
| 5 | `generate_production_document` | Generate bilingual (FR/EN) production documents in JSON, Markdown, and XSS-safe print HTML: Call Sheet, **Dual-Stage Simultaneous Call Sheet** (with automatic Studio 1 + Studio 2 crew & critical gear conflict detection), Model Release (with legal disclaimer), Location/Event Checklist, and Technical Rider. |
| 6 | `get_studio_technical_rider` | Return the official bilingual (FR/EN) Annodine Studio Technical Rider with verified architectural dimensions, transit access, 66-item equipment fleet summary, and explicit `[To be confirmed on site]` honesty fields. |
| 7 | `calculate_lighting_photometrics_and_sun` | Continuous axial illuminance (`bare`, `hyper`, `fresnel15`, or inverse-square) and metered flash exposure (`lx.s` required — stored watt-seconds alone never fabricate exposure), exact incident aperture (`T = sqrt(H * ISO / C)` with optical transmission), Key:Fill ratios, plus Paris / Saint-Ouen (`48.906321° N, 2.344833° E` IGN) solar elevation, azimuth, Paris DST ephemeris, and glazing beam penetration. |
| 8 | `render_studio_lighting_diagram` | Generate standalone, strictly XML-escaped vector SVG overhead lighting floorplans with optical FOV cone, camera/subject/backdrop/lights/modifiers, plus optional Photometrics Lux/T-Stop box and Paris Solar Azimuth indicator. |

---

## Included Open-Source Engines (Zero Dependencies)

| Module | Path | Capabilities |
| :--- | :--- | :--- |
| **Verified Studio & Gear Catalog** | [`data/catalog.mjs`](data/catalog.mjs) | 4 spaces, 3 six-month subscriptions, 4 trade packs, 66 live equipment items (29 included free + 37 paid rentals). |
| **Photometry, Solar Path, Optics & SVG** | [`engines/optics-lighting-engine.mjs`](engines/optics-lighting-engine.mjs) & [`engines/incident.mjs`](engines/incident.mjs) | Optical FOV trig, axial log-log manufacturer photometry (Aputure / Amaran / Nanlite), strict flash `lx.s` exposure physics, Paris IGN solar daylight & DST solver, 230V 16A/32A power load check, and standalone SVG renderer. |
| **Public B2B Quote Engine** | [`engines/quote-engine.mjs`](engines/quote-engine.mjs) | 100% safe-integer cent arithmetic (basis points, zero floating-point drift), weekend +25%, progressive e-commerce retouching, subscription comparison, and XSS-escaped print HTML. |
| **Bilingual Production Docs & Rider** | [`engines/production-docs-engine.mjs`](engines/production-docs-engine.mjs) | FR/EN Call Sheet, Dual-Stage Call Sheet with interval overlap & pooled inventory conflict detector, Model Release, Location/ERP/Ecoprod Checklist, and Technical Rider. |
| **MCP Server & Isomorphic Router** | [`mcp/annodine-mcp.mjs`](mcp/annodine-mcp.mjs), [`server/`](server/), [`cloudflare/`](cloudflare/) | Identical Web-Standards HTTP router running on Node.js (`>=20.10.0`) or Cloudflare Workers with zero `node:fs` edge imports, `HEAD 200`, `0 Set-Cookie`, and strict security headers. |

---

## Verified Studio Specifications (Architectural Honesty)

All floorplan dimensions are verified from **More Architecture & Design** architectural drawings and **IGN** GPS coordinates (`48.906321° N, 2.344833° E`):

- **Studio 1 (`Atelier C`):** `90 m²` commercial (`77.83 m²` net plan: `12.675 m × 6.475 m`), `3.60 m` ceiling, `2.06 m` double doors, overhead skylights, white brick wall, ground-floor PMR access.
- **Studio 2 (`Atelier E`):** `150 m²` commercial (`151.00 m²` plan across 3 levels: `95.48 m²` ground-floor main stage `8.645 m × 8.00 m` / `5.385 m` column-free / `11.465 m` alcove axis + `24.52 m²` mezzanine entresol + `31.00 m²` first floor), `3.40 m` ceiling, `5.50 m` glazed courtyard bays, ground-floor PMR access to main stage.
- **Common Areas & Full Complex (`430 m²` total):** `60.14 m²` reception hall + `16.22 m × 2.84 m` corridor with ground-floor PMR access to main shooting stages and common areas (Studio 2 spans 3 levels as detailed above).
- **No Fixed Concrete Cyclorama:** Both stages operate with mobile backdrops (**14 BD seamless paper rolls `2.75 × 11 m`** and **3 hand-painted textured backdrops `3 × 6 m` / `3 × 3 m`**) — `has_cyclorama: false` is explicitly encoded across the catalog and open dataset.
- **On-Site Equipment:** 66 verified references (**29 included free** + **37 paid rentals**); external crew gear is welcome at **€0 surcharge**.

---

## Live Production Platform (Wave 4 — 125 URLs · 13 Languages · 31 Official Photos)

Alongside this open-source toolkit and live `/mcp` server, [`www.annodinestudio.fr`](https://www.annodinestudio.fr/) runs **Wave 4** live on Cloudflare Pages (`0` first-party cookies, self-hosted typography, XML Image Sitemap with **31 verified official studio & production photographs** across **125 public URLs**):

- **13 Languages with Reciprocal `hreflang`:** French (`/`), English (`/en/`), Japanese (`/ja/paris-photo-studio`), Korean (`/ko/paris-photo-studio`), Simplified Chinese (`/zh/paris-photo-studio`, China-clean with zero blocked Google/Acuity/Stripe/Facebook/YouTube requests), Traditional Chinese (`/zh-hant/paris-photo-studio`), Arabic RTL (`/ar/paris-photo-studio`), German (`/de/fotostudio-paris`), Italian (`/it/studio-fotografico-parigi`), Spanish (`/es/estudio-fotografico-paris`), Dutch (`/nl/fotostudio-parijs`), Swedish (`/sv/fotostudio-paris`), and Portuguese (`/pt/estudio-fotografico-paris`).
- **4 International Paris Fashion Week (PFW) Showroom Hubs:**
  - Japanese: [`/ja/paris-fashion-week-showroom`](https://www.annodinestudio.fr/ja/paris-fashion-week-showroom)
  - Korean: [`/ko/paris-fashion-week-showroom`](https://www.annodinestudio.fr/ko/paris-fashion-week-showroom)
  - Simplified Chinese: [`/zh/paris-fashion-week-showroom`](https://www.annodinestudio.fr/zh/paris-fashion-week-showroom)
  - Arabic (RTL): [`/ar/paris-fashion-week-showroom`](https://www.annodinestudio.fr/ar/paris-fashion-week-showroom)
- **8 Bilingual Technical Equipment Guides (FR + EN):**
  - **Profoto Pro-D3 & B3 Strobes:** [FR `/location-profoto-paris`](https://www.annodinestudio.fr/location-profoto-paris) · [EN `/en/profoto-lighting-rental-paris`](https://www.annodinestudio.fr/en/profoto-lighting-rental-paris)
  - **Aputure 600D Pro, Amaran 300C & Nanlite LEDs:** [FR `/location-aputure-nanlite-led-paris`](https://www.annodinestudio.fr/location-aputure-nanlite-led-paris) · [EN `/en/aputure-nanlite-led-rental-paris`](https://www.annodinestudio.fr/en/aputure-nanlite-led-rental-paris)
  - **Eizo ColorEdge 24" & Conecart Tethering Station:** [FR `/station-capture-eizo-tethering-paris`](https://www.annodinestudio.fr/station-capture-eizo-tethering-paris) · [EN `/en/eizo-capture-tethering-station-paris`](https://www.annodinestudio.fr/en/eizo-capture-tethering-station-paris)
  - **BD 2.75 × 11 m Paper Backdrops & Hand-Painted Canvas:** [FR `/fonds-papier-toiles-peintes-studio-paris`](https://www.annodinestudio.fr/fonds-papier-toiles-peintes-studio-paris) · [EN `/en/paper-backdrops-painted-canvas-paris`](https://www.annodinestudio.fr/en/paper-backdrops-painted-canvas-paris)
- **XML Sitemap & LLM Discovery:** [`sitemap.xml`](https://www.annodinestudio.fr/sitemap.xml) (`125` URLs · `31` official photos) · [`llms.txt`](https://www.annodinestudio.fr/llms.txt) · [`llms-full.txt`](https://www.annodinestudio.fr/llms-full.txt) · Zenodo DOI [`10.5281/zenodo.25611941`](https://doi.org/10.5281/zenodo.25611941).

---

## 2027 Global Studio Pricing Observatory (CC0-1.0 Open Data)

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25611941.svg)](https://doi.org/10.5281/zenodo.25611941)

Included verbatim in [`data/observatory-2027/`](data/observatory-2027/) under **CC0-1.0 Universal Public Domain Dedication** — **58 verified 2026–2027 commercial photo, film & event studio rate cards** across **56 distinct operators** in **7 global creative hubs** (ECB FX `2026-12-23`, zero imputed values):

| Creative Hub | Listings (`n` / w/ m²) | Median Full-Day (EUR ex. VAT) | IQR P25–P75 | Median EUR / m² / Day |
| :--- | :---: | ---: | ---: | ---: |
| **Paris Intra-Muros** | 8 (7 m²) | **€1,200.00** | €1,000.00 – €1,377.50 | **€6.88** |
| **Greater Paris / Seine-Saint-Denis (93)** *(all)* | 11 (9 m²) | **€880.00** | €675.00 – €975.00 | **€5.23** |
| *↳ Greater Paris (93) — independent peers excl. Annodine* | *8 (6 m²)* | ***€840.00*** | *€512.50 – €962.50* | ***€4.20*** |
| **London** | 9 (9 m²) | **€741.01** | €509.94 – €956.14 | **€7.85** |
| **New York (All Boroughs)** | 8 (8 m²) | **€1,194.05** | €728.60 – €1,732.54 | **€6.66** |
| **Milan** | 8 (8 m²) | **€495.00** | €430.00 – €637.50 | **€6.38** |
| **Tokyo** | 7 (7 m²) | **€833.67** | €738.73 – €1,241.24 | **€6.07** |
| **Seoul** | 7 (7 m²) | **€279.83** | €236.32 – €419.74 | **€2.43** |
| **Global 7-Hub Reference (56 operators)** | **56 (53 m²)** | **€749.60** | €446.14 – €1,112.50 | **€6.03** |

Explore the interactive Observatory at **[annodinestudio.fr/en/2027-pricing-index/](https://www.annodinestudio.fr/en/2027-pricing-index/)** or download directly from **[Zenodo (DOI 10.5281/zenodo.25611941)](https://doi.org/10.5281/zenodo.25611941)**.

### Cite the Dataset

```bibtex
@dataset{annodine_studio_2026_25611941,
  author       = {{Annodine Studio}},
  title        = {{2027 Annual Global Photo, Film \& Event Studio Rental Price Observatory (Paris, Greater Paris 93, London, New York, Milan, Tokyo, Seoul)}},
  month        = dec,
  year         = 2026,
  publisher    = {Zenodo},
  version      = {1.0.0},
  doi          = {10.5281/zenodo.25611941},
  url          = {https://doi.org/10.5281/zenodo.25611941}
}
```

---

## Local Development & Self-Hosting

Requires **Node.js `>=20.10.0`** — zero `npm install` needed (`dependencies: {}`).

```bash
git clone https://github.com/DONJELESEIN/annodine-studio-tools.git
cd annodine-studio-tools

# Run the complete unit, physics, open-data, HTTP & MCP test suite
npm test

# Start the local HTTP API & MCP server (default http://127.0.0.1:8787)
npm start
```

### Programmatic ESM Usage

```js
import {
  calculateQuote,
  calculatePhotometricsAndExposure,
  calculateParisSolarDaylight,
  generateStudioTechnicalRider,
} from './index.mjs';

const quote = calculateQuote({
  spaceId: 'studio-1',
  durationType: 'full_day',
  days: 1,
  equipmentIds: [{ id: 'profoto-pro-d3', qty: 2 }, 'v-flat'],
  lang: 'en',
});

const exposure = calculatePhotometricsAndExposure({
  fixtureId: 'aputure-600d-pro',
  profile: 'bare',
  distanceM: 3,
  iso: 400,
  shutterDenom: 50,
});

const sun = calculateParisSolarDaylight({
  year: 2027,
  month: 6,
  day: 21,
  hourLocal: 14,
  windowOrientationDeg: 180,
});
```

### HTTP API Endpoints (Self-Hosted or Cloudflare Workers)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET`, `HEAD` | `/health` | Service health, catalog count (66), MCP tool count (8) |
| `GET`, `HEAD` | `/.well-known/mcp/server.json` | Standard MCP discovery manifest |
| `GET`, `HEAD` | `/llms.txt` | Concise factual LLM reference for Annodine Studio |
| `GET`, `HEAD` | `/api/catalog` | Verified spaces, packs, subscriptions & 66 gear items (`?q=&category=&pricing=`) |
| `GET`, `HEAD` | `/api/observatory-2027` | 2027 Global Studio Pricing Observatory JSON dataset (CC0-1.0) |
| `POST` | `/mcp` | JSON-RPC 2.0 Streamable HTTP read-only MCP endpoint (8 tools) |
| `POST` | `/api/quote` | Integer-cent B2B quote calculator (`?format=html` for print HTML) |
| `POST` | `/api/docs/generate` | Bilingual FR/EN production documents (`?format=html` or `?format=markdown`) |
| `POST` | `/api/optics-lighting` | Optical shooting footprint & 230V 16A/32A electrical load calculator |
| `POST` | `/api/photometrics` | Axial & inverse-square Lux, exact incident F/T-stop & Key:Fill calculator |
| `POST` | `/api/solar-daylight` | Paris / Saint-Ouen (`48.906321° N, 2.344833° E`) solar azimuth, elevation & glazing beam solver |
| `POST` | `/api/lighting-diagram.svg` | Standalone vector SVG overhead lighting floorplan |

---

## License

- **Source Code:** [MIT License](LICENSE) — Copyright (c) 2026 Annodine Studio (`SAS ANNODINE STUDIO`).
- **2027 Global Studio Pricing Observatory Dataset (`data/observatory-2027/`):** [CC0-1.0 Universal Public Domain Dedication](data/observatory-2027/LICENSE-CC0-1.0.txt) · DOI [`10.5281/zenodo.25611941`](https://doi.org/10.5281/zenodo.25611941).
