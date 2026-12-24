# 2027 Global Photo, Film & Event Studio Rental Price Observatory (Open Data)

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25611941.svg)](https://doi.org/10.5281/zenodo.25611941)
[![License: CC0-1.0](https://img.shields.io/badge/Data_License-CC0_1.0-lightgrey.svg)](https://creativecommons.org/publicdomain/zero/1.0/)

Primary-source international benchmark dataset published under **CC0-1.0 Universal Public Domain Dedication** by **Annodine Studio** (`SAS ANNODINE STUDIO`, Saint-Ouen-sur-Seine / Paris, France).

- **DOI:** [10.5281/zenodo.25611941](https://doi.org/10.5281/zenodo.25611941)
- **Zenodo Record:** [https://zenodo.org/records/25611941](https://zenodo.org/records/25611941)
- **Interactive Observatory:** [https://www.annodinestudio.fr/en/2027-pricing-index/](https://www.annodinestudio.fr/en/2027-pricing-index/)
- **Coverage:** **58 verified commercial rate cards** across **56 distinct operators** (55 with verified floor area) in **7 global creative hubs** (Paris Intra-Muros, Greater Paris 93, London, New York, Milan, Tokyo, Seoul).

## Files & Integrity Checksums

These files are bit-for-bit identical to the published Zenodo archive (`v1.0.0`, collected `2026-12-24`):

| File | Format | Records | SHA-256 |
| :--- | :---: | :---: | :--- |
| `global-studio-pricing-2027.json` | JSON (UTF-8) | 58 studios + 7 hub aggregates | `7defae7683008ecea144c09dee8c37c1ec932517b349b012f77cb2afb2e11949` |
| `global-studio-pricing-2027.csv` | CSV (RFC 4180) | 58 rows × 36 columns | `8829bb544f1c68b921c153a5d22256bf03719fa39460b753d5ad021d379d88e8` |

## Methodology & Architectural Honesty Notes

1. **Zero Imputation:** Unpublished floor areas, ceiling heights, half-day prices, or cyclorama availability are strictly encoded as `null` (empty CSV cell).
2. **Pre-Tax EUR Normalization:** Tax-inclusive tariffs (UK VAT 20%, Japan 10%, South Korea 10%) are stripped to B2B pre-tax equivalents and converted using ECB reference FX rates of `2026-12-23` (`1 EUR = 1.0678 USD | 0.83670 GBP | 172.73 JPY | 1,429.46 KRW`), incorporating mandatory studio-imposed surcharges. Hourly-only cards (`n = 13`) are normalized to an 8-hour commercial day (`pricing_basis = "hourly_x_8h"`).
3. **Subject-Studio Bias Control (`is_subject_studio`):** Annodine Studio's 3 published configurations (`Studio 1 — 90 m²`, `Studio 2 — 150 m²`, `2 Studios — 240 m²`) are explicitly flagged `is_subject_studio = true` so analysts can compare both the full Greater Paris 93 cohort (`n = 11`, median €880.00) and independent peers only (`n = 8`, median €840.00).
4. **Architectural Clarification (More Architecture & Design Floorplans):** Annodine Studio explicitly records `has_cyclorama = false` (no fixed concrete cyclorama; mobile 2.75 × 11 m BD paper rolls and 3 × 6 m / 3 × 3 m textured backdrops). Main shooting stages and common areas (Studio 1 Atelier C 77.83 m² net / 90 m² commercial, Studio 2 Atelier E 95.48 m² ground main stage, 60.14 m² reception hall, 16.22 × 2.84 m corridor) provide step-free ground-floor PMR access; Studio 2 (Atelier E) additionally includes a 24.52 m² mezzanine (entresol) and a 31.00 m² first floor (151 m² total across 3 levels).

## Citation

**APA:**
> Annodine Studio. (2026). *2027 Annual Global Photo, Film & Event Studio Rental Price Observatory (Paris, Greater Paris 93, London, New York, Milan, Tokyo, Seoul)* (Version 1.0.0) [Dataset]. Zenodo. https://doi.org/10.5281/zenodo.25611941

**BibTeX:**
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
