# OpenStreetMap import (19 Dec 2026)

Every named restaurant, fast-food outlet, cafe, food court, ice-cream parlour, bakery and sweet shop that
OpenStreetMap has in and around Rawalpindi (box 33.40-33.675 N, 72.92-73.30 E, which includes the
Islamabad sectors next to Rawalpindi), plus Gujar Khan, Taxila and the Kahuta road.

- `raw1.txt`, `raw2.txt`, `raw3.txt`: the extract from the Overpass API, one place per line:
  `name|type|cuisine|street|lat|lon` (type: r restaurant, f fast food, c cafe, fc food court,
  i ice cream, b bakery, cf confectionery). Banquet halls, private messes and placeholder names
  ("Resturant", "Bakery") were left out.
- `process.py`: removes duplicates (same name within 120 m), works out the city and area, guesses the
  kind of place (nihari, bakery, pizza ...) and matches chain branches to the hand-written catalog.
- `emit.py`: writes `src/data/catalog/osmPlaces.ts`.

Re-run from the repo root:

    python3 scripts/osm/process.py . && python3 scripts/osm/emit.py .
    npx vite-node scripts/export_catalog_csv.ts   # docs/*.csv (Excel)
    npx vite-node scripts/export_catalog.ts       # backend/data/catalog.json

Data (c) OpenStreetMap contributors, ODbL 1.0. Menus for OSM places are typical items with estimated
prices (src/data/catalog/osmMenus.ts) and their ratings are placeholders until real reviews exist.
