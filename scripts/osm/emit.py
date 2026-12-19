import json, sys, pathlib
REPO = pathlib.Path(sys.argv[1])
d = json.load(open(pathlib.Path(__file__).parent / 'places.json'))
q = lambda s: "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
L = ["// GENERATED from OpenStreetMap (overpass, 19 Dec 2026) by the FoodWise data script - do not edit by hand.",
     "// Data (c) OpenStreetMap contributors, ODbL 1.0 - https://www.openstreetmap.org/copyright",
     "// Names, positions, type and street come from OSM. Menus are TYPICAL items for the kind of place with ESTIMATED",
     "// prices, and ratings are placeholders until real reviews exist (see catalog/osmMenus.ts).",
     "import { OsmPlace } from './osmMenus';", "",
     "// [name, area, city, kind, lat, lng, street, rating, chain-whose-menu-to-reuse]",
     "export const OSM_PLACES: OsmPlace[] = ["]
for p in d['places']:
    L.append(f"  [{q(p['n'])}, {q(p['a'])}, {q(p['city'])}, {q(p['kind'])}, {p['lat']}, {p['lng']}, {q(p['street'])}, {p['r']}{', ' + q(p['like']) if p['like'] else ''}],")
L.append("];"); L.append("")
L.append("/** Real OSM positions for restaurants that were already in the hand-written catalog. */")
L.append("export const OSM_POSITIONS: Record<string, { lat: number; lng: number; street: string }> = {")
for k, v in d['fixes'].items():
    L.append(f"  {q(k)}: {{ lat: {round(v['lat'],5)}, lng: {round(v['lng'],5)}, street: {q(v['street'])} }},")
L.append("};"); L.append("")
(REPO / 'src/data/catalog/osmPlaces.ts').write_text('\n'.join(L), encoding='utf-8')
print(len(d['places']), 'places written;', d['newAreas'].keys())
