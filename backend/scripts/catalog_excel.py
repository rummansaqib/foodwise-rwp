"""Catalog <-> Excel.

  python scripts/catalog_excel.py export FoodWise_Restaurants_Menus.xlsx
  python scripts/catalog_excel.py import FoodWise_Restaurants_Menus.xlsx     (then: python -m app.seed_data)

The workbook is the place where REAL data is entered: fill the yellow columns (verified lat/lng,
phone, website, real prices) from the restaurant's own site/app, Google Maps or Foodpanda, set
`verified` to YES, and import. Rows left as ESTIMATE keep being shown as estimates.
"""
import json, sys
from pathlib import Path
from urllib.parse import quote
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment

CATALOG = Path(__file__).resolve().parents[1] / "data" / "catalog.json"
R_COLS = ["id", "name", "area", "latitude", "longitude", "phone", "website", "has_own_app_or_site",
          "google_maps_link", "foodpanda_search_link", "menu_source", "verified"]
M_COLS = ["id", "restaurant_id", "restaurant", "item", "category", "price_rs", "serves_persons", "price_source", "verified"]
INPUT = {"latitude", "longitude", "phone", "website", "has_own_app_or_site", "menu_source", "price_rs", "price_source", "verified"}


def _head(ws, cols):
    ws.append(cols)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor="2F6F4F" if c.value not in INPUT else "B7791F")
        c.alignment = Alignment(wrap_text=True, vertical="center")
    ws.freeze_panes = "C2"


def export(path):
    cat = json.loads(CATALOG.read_text())
    wb = Workbook()
    ws = wb.active; ws.title = "Restaurants"; _head(ws, R_COLS)
    for r in cat["restaurants"]:
        q = quote(f"{r['name']}, {r['area']}, Rawalpindi")
        ws.append([r["id"], r["name"], r["area"], round(r["latitude"], 6), round(r["longitude"], 6),
                   r.get("phone", ""), r.get("website", ""), r.get("has_own_app_or_site", ""),
                   f"https://www.google.com/maps/search/?api=1&query={q}",
                   f"https://www.foodpanda.pk/restaurants/new?q={quote(r['name'])}",
                   r.get("menu_source", "ESTIMATE"), r.get("verified", "NO")])
    wm = wb.create_sheet("Menus"); _head(wm, M_COLS)
    names = {r["id"]: r["name"] for r in cat["restaurants"]}
    for m in cat["menuItems"]:
        wm.append([m["id"], m["restaurantId"], names.get(m["restaurantId"], ""), m["name"], m["category"],
                   m["price"], m["servesPersons"], m.get("price_source", "ESTIMATE"), m.get("verified", "NO")])
    wh = wb.create_sheet("How to use")
    for line in ["Yellow columns are for real data. Green columns come from the app.",
                 "Restaurants WITHOUT an own site/app: open the foodpanda_search_link, copy the menu prices into the Menus sheet, price_source = FOODPANDA.",
                 "Restaurants WITH a site/app: copy the prices from it, price_source = RESTAURANT SITE.",
                 "Coordinates: right-click the place in Google Maps and copy the two numbers into latitude / longitude.",
                 "Set verified = YES for rows you checked. Then run: python scripts/catalog_excel.py import <file>.xlsx and python -m app.seed_data.",
                 "Restaurants with no main dishes get their meals from starters/sides automatically (no change needed)."]:
        wh.append([line])
    for sh, widths in ((ws, [8, 26, 16, 11, 11, 16, 28, 14, 40, 40, 16, 10]), (wm, [10, 12, 24, 34, 16, 10, 8, 16, 10])):
        for i, w in enumerate(widths):
            sh.column_dimensions[chr(65 + i)].width = w
    wh.column_dimensions["A"].width = 130
    wb.save(path)
    print(f"wrote {path}: {len(cat['restaurants'])} restaurants, {len(cat['menuItems'])} menu items")


def _rows(ws):
    it = ws.iter_rows(values_only=True); head = next(it)
    return [dict(zip(head, row)) for row in it if row[0]]


def import_(path):
    cat = json.loads(CATALOG.read_text())
    wb = load_workbook(path, data_only=True)
    rest = {r["id"]: r for r in cat["restaurants"]}
    menu = {m["id"]: m for m in cat["menuItems"]}
    n_r = n_m = 0
    for row in _rows(wb["Restaurants"]):
        r = rest.get(row["id"])
        if not r: continue
        for k in ("latitude", "longitude"):
            if isinstance(row.get(k), (int, float)): r[k] = float(row[k])
        for k in ("phone", "website", "has_own_app_or_site", "menu_source", "verified"):
            if row.get(k) not in (None, ""): r[k] = str(row[k])
        n_r += 1
    for row in _rows(wb["Menus"]):
        m = menu.get(row["id"])
        if not m: continue
        if isinstance(row.get("price_rs"), (int, float)) and row["price_rs"] > 0: m["price"] = int(row["price_rs"])
        if row.get("price_source"): m["price_source"] = str(row["price_source"])
        if row.get("verified"): m["verified"] = str(row["verified"])
        n_m += 1
    CATALOG.write_text(json.dumps(cat, ensure_ascii=False))
    print(f"updated {n_r} restaurants, {n_m} menu items -> run: python -m app.seed_data")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("export", "import"):
        sys.exit(__doc__)
    (export if sys.argv[1] == "export" else import_)(sys.argv[2])
