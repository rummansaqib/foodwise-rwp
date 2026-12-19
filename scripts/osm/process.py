"""Clean the OpenStreetMap extract and classify every place for the FoodWise catalog.

Input : raw1.txt + raw2.txt   name|type|cuisine|street|lat|lon   (type: r f c fc i b cf)
Output: places.json            list of dicts used to write src/data/catalog/osmPlaces.ts
"""
import json, math, re, sys, pathlib

HERE = pathlib.Path(__file__).parent
REPO = pathlib.Path(sys.argv[1])

TYPE = {'r': 'restaurant', 'f': 'fast_food', 'c': 'cafe', 'fc': 'food_court', 'i': 'ice_cream', 'b': 'bakery', 'cf': 'confectionery'}

rows = []
for fn in ('raw1.txt', 'raw2.txt', 'raw3.txt'):
    for line in (HERE / fn).read_text(encoding='utf-8').splitlines():
        if not line.strip():
            continue
        name, t, cui, street, lat, lon = line.split('|')
        rows.append(dict(name=name.strip(), type=TYPE[t], cuisine=cui.strip().lower(), street=street.strip(),
                         lat=float(lat), lng=float(lon)))

def km(a, b, c, d):
    R, r = 6371, math.pi / 180
    h = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 2 * R * math.asin(math.sqrt(h))

def norm(s):
    s = s.lower().replace('&', 'and')
    s = re.sub(r"[^a-z0-9 ]", '', s)
    s = re.sub(r'\b(resturant|restaurent|restaurant|resturent|the|and|cafe)\b', ' ', s)
    s = s.replace('bakar ', 'bakers ').replace('beakers', 'bakers').replace('tahzeeb', 'tehzeeb').replace('tehzib', 'tehzeeb')
    s = re.sub(r'\bbaker\b', 'bakers', s)
    return re.sub(r'\s+', ' ', s).strip()

# ---- de-duplicate: same normalised name within 120 m is the same place -----------------------
uniq = []
for r in rows:
    dup = next((u for u in uniq if norm(u['name']) == norm(r['name']) and km(u['lat'], u['lng'], r['lat'], r['lng']) < 0.12), None)
    if dup:
        for k in ('cuisine', 'street'):
            if not dup[k] and r[k]:
                dup[k] = r[k]
        continue
    uniq.append(r)
dropped_dupes = len(rows) - len(uniq)

# ---- city: rough Rawalpindi / Islamabad split by position ------------------------------------
def city_of(lat, lng):
    if lat > 33.70: return 'Taxila'
    if lat < 33.33: return 'Gujar Khan'
    if lng > 73.33: return 'Kahuta'
    if lat > 33.619 and lng < 73.0:                 # Golra, NUST (H-12), G-11, G-12
        return 'Islamabad'
    if lat > 33.657 and lng < 73.08:                # IIUI (H-10), H-9, I-8
        return 'Islamabad'
    if lat > 33.585 and lng >= 73.13:               # Gulberg, Koral, Tarlai, COMSATS Park Road
        return 'Islamabad'
    return 'Rawalpindi'

# Areas: the existing ones in restaurants.ts plus new ones that the OSM places need
EXISTING_AREAS = {}
src = (REPO / 'src/data/restaurants.ts').read_text()
for m in re.finditer(r"'([^']+)': \[([\d.]+), ([\d.]+)\]", src.split('export const AREAS')[1].split('};')[0]):
    EXISTING_AREAS[m.group(1)] = (float(m.group(2)), float(m.group(3)))
NEW_AREAS = {
    'Golra': (33.6240, 72.9680), 'G-13': (33.6480, 72.9620), 'H-12 (NUST)': (33.6430, 72.9900), 'G-11': (33.6680, 72.9980),
    'H-9': (33.6620, 73.0450), 'I-8': (33.6680, 73.0750), 'Tarlai': (33.6400, 73.1550),
    'Gulberg': (33.5980, 73.1450), 'DHA Phase 2': (33.5300, 73.1620), 'Bahria Phase 7': (33.5270, 73.0960),
    'Bahria Phase 8': (33.4960, 73.1000), 'Lalazar': (33.5650, 73.0560), 'Pirwadhai': (33.6120, 72.9980),
    'Shamsabad': (33.6500, 73.0820), 'Rawat': (33.4900, 73.1950),
    'Taxila': (33.7460, 72.8100), 'Gujar Khan': (33.2780, 73.2900), 'Kahuta Road': (33.5930, 73.3730),
}
TOWN_AREA = {'Taxila': 'Taxila', 'Gujar Khan': 'Gujar Khan', 'Kahuta': 'Kahuta Road'}
ISLAMABAD_AREAS = {'Blue Area', 'F-6', 'F-7', 'F-10', 'G-9', 'Golra', 'G-13', 'H-12 (NUST)', 'G-11', 'H-9', 'I-8', 'Tarlai', 'Gulberg'}
ALL_AREAS = {**EXISTING_AREAS, **NEW_AREAS}

def area_of(lat, lng, city):
    if city in TOWN_AREA: return TOWN_AREA[city]
    cands = {a: c for a, c in ALL_AREAS.items() if (a in ISLAMABAD_AREAS) == (city == 'Islamabad') and a not in TOWN_AREA.values()}
    return min(cands, key=lambda a: km(lat, lng, *cands[a]))

# ---- existing catalog (to reuse a chain's real menu, or to give an existing entry real coords) ---
catalog = []
for f in ('desiAndBbq.ts', 'fastFoodAndPizza.ts', 'cafesBakeriesAndMore.ts'):
    t = (REPO / 'src/data/catalog' / f).read_text()
    for m in re.finditer(r"\{ n: '((?:[^'\\]|\\.)*)', a: '([^']+)'", t):
        catalog.append((m.group(1).replace("\\'", "'"), m.group(2)))
CHAIN_ALIASES = {  # OSM spelling -> catalog name
    'optp': 'OPTP (One Potato Two Potato)', 'domino s': "Domino's Pizza", 'dominos': "Domino's Pizza",
    'mcdonald s': "McDonald's", 'kfc': 'KFC', 'pizza hut': 'Pizza Hut', 'subway': 'Subway', 'hardee s': "Hardee's",
    'cheezious': 'Cheezious', 'pizza max': 'Pizza Max', 'broadway pizza': 'Broadway Pizza', 'savour foods': 'Savour Foods',
    'tehzeeb bakers': 'Tehzeeb Bakers', 'rahat bakers': 'Rahat Bakers', 'rahat': 'Rahat Bakers', 'layers': 'Layers Bakery & Cafe',
    'layers bakeshop': 'Layers Bakery & Cafe', 'gourmet bakers': 'Gourmet Bakers', 'gourmet bakery': 'Gourmet Bakers',
    'mr cod': 'Mr. Cod', 'mei kong': 'Mei Kong', 'monal': 'Monal', 'gloria jean s': "Gloria Jean's", 'tim hortons': 'Tim Hortons',
    'dunkin donuts': "Dunkin'", 'cinnabon': 'Cinnabon', 'papa john s': "Papa John's", 'pizza inn': 'Pizza Inn',
    'ranchers': 'Ranchers', 'wild wings': 'Wild Wings', 'kababjees fried chicken': 'Kababjees', 'costa coffee': 'Costa Coffee',
    'chicken cottage': 'Chicken Cottage', 'jamil sweets': 'Jamil Sweets', 'cakes and bakes': 'Cakes & Bakes',
    'cakes bakes': 'Cakes & Bakes', 'butt karahi tikka': 'Butt Karahi', 'bundu khan': 'Bundu Khan',
}
cat_names = {c[0] for c in catalog}
def chain_of(name):
    n = norm(name)
    for key in sorted(CHAIN_ALIASES, key=len, reverse=True):
        target = CHAIN_ALIASES[key]
        if target not in cat_names:
            continue
        if n == key or n.startswith(key + ' '):
            return target
    for cn in cat_names:  # exact normalised match with any catalog name
        if norm(cn) == n:
            return cn
    return None

# ---- category / menu template ----------------------------------------------------------------
def kind_of(r):
    n, c, t = r['name'].lower(), r['cuisine'], r['type']
    has = lambda *ws: any(re.search(w, n) for w in ws) or any(re.search(w, c) for w in ws)
    if has(r'nihari', r'nehari'): return 'nihari'
    if has(r'haleem', r'daleem'): return 'haleem'
    if has(r'paratha', r'halwa', r'puri\b', r'paye', r'breakfast'): return 'nashta'
    if has(r'\bnaa?n\b', r'naan'): return 'naan'
    if has(r'dahi bhallay', r'chaat'): return 'chaat'
    if has(r'juice', r'gannay'): return 'juice'
    if t == 'ice_cream' or has(r'kulfi', r'swirl', r'ice ?cream'): return 'icecream'
    if has(r'donut', r'cookie', r'brownie', r'cinnabon', r'crumble'): return 'dessert'
    if has(r'jalebi', r'sweets?\b', r'mithai', r'kheer', r'shirin') or t == 'confectionery':
        return 'sweets' if not has(r'bakers?', r'bakery') else 'bakery'
    if has(r'pizz'): return 'pizza'
    if t == 'bakery' or has(r'bakers?\b', r'bakery', r'bakeshop', r'bread', r'bake'): return 'bakery'
    if has(r'namkeen'): return 'bakery'
    if has(r'tuck shop', r'numl', r'comsats', r'concordia', r'\bc[34]\b', r'library cafe', r'nstp', r'iu cafe', r'student service',
           r'ab-2', r'uet student', r'entrance cafe', r'south edge', r'faculty', r'jango', r'retro', r'myu cafe', r'cafeteria', r'anaaj'): return 'canteen'
    if has(r'quetta', r'ketli', r'kettli', r'chai', r'tea\b', r'khokha', r'dhaba'): return 'chai'
    if has(r'pulao', r'palao', r'plau'): return 'pulao'
    if has(r'biryani'): return 'biryani'
    if has(r'sajji', r'saji'): return 'sajji'
    if has(r'shinwari', r'shenwari', r'khyber', r'dera'): return 'shinwari'
    if has(r'kabuli', r'afghan', r'kandahar'): return 'afghan'
    if has(r'fish', r'\bcod\b', r'seafood'): return 'seafood'
    if has(r'shawarma', r'pita', r'doner', r'khuboos', r'roll'): return 'shawarma'
    if has(r'broast', r'chick', r'wings', r'nandoo', r'chicken'): return 'broast'
    if has(r'burger', r'smash', r'fries', r'bunny', r'buns'): return 'burger'
    if has(r'chinese', r'china', r'wok', r'panda', r'hakka', r'kim fah', r'zuopin', r'zoupin'): return 'chinese'
    if has(r'asian', r'japanese', r'ginyaki', r'secret garden'): return 'asian'
    if has(r'bbq', r'barbecue', r'tikka', r'kabab', r'kebab', r'tandoor', r'grill', r'karahi', r'mehal', r'bar b'): return 'bbq'
    if has(r'steak', r'bistro', r'continental', r'presto', r'ribeye', r'olive', r'diva', r'kallisto', r'club\b', r'lounge', r'cross bones', r'jungle', r'360', r'lit\b'): return 'continental'
    if has(r'coffee', r'roasters', r'espresso') or t == 'cafe': return 'cafe'
    if t == 'fast_food' or t == 'food_court': return 'burger'
    return 'desi'

CUISINES = {
    'nihari': ['Pakistani', 'Desi', 'Nashta'], 'haleem': ['Pakistani', 'Desi', 'Nashta'], 'nashta': ['Desi', 'Nashta'],
    'naan': ['Desi', 'Nashta'], 'chai': ['Desi', 'Nashta', 'Cafe'], 'chaat': ['Desi', 'Vegetarian'],
    'juice': ['Cafe', 'Healthy'], 'icecream': ['Cafe', 'Bakery'], 'dessert': ['Cafe', 'Bakery'], 'sweets': ['Bakery', 'Desi'],
    'bakery': ['Bakery'], 'canteen': ['Cafe', 'Fast Food'], 'pulao': ['Pakistani', 'Biryani'], 'biryani': ['Biryani', 'Pakistani'],
    'sajji': ['BBQ', 'Pakistani'], 'shinwari': ['BBQ', 'Pakistani'], 'afghan': ['Pakistani', 'BBQ'], 'seafood': ['Seafood', 'Fast Food'],
    'pizza': ['Pizza', 'Fast Food'], 'shawarma': ['Fast Food', 'Turkish'], 'broast': ['Fast Food'], 'burger': ['Burgers', 'Fast Food'],
    'chinese': ['Chinese'], 'asian': ['Chinese', 'Continental'], 'bbq': ['BBQ', 'Pakistani'], 'continental': ['Continental'],
    'cafe': ['Cafe'], 'desi': ['Pakistani', 'Desi'],
}
PRICE = {'nihari': 1, 'haleem': 1, 'nashta': 1, 'naan': 1, 'chai': 1, 'chaat': 1, 'juice': 1, 'icecream': 2, 'dessert': 2,
         'sweets': 1, 'bakery': 1, 'canteen': 1, 'pulao': 1, 'biryani': 1, 'sajji': 2, 'shinwari': 2, 'afghan': 2, 'seafood': 2,
         'pizza': 2, 'shawarma': 1, 'broast': 2, 'burger': 2, 'chinese': 2, 'asian': 3, 'bbq': 2, 'continental': 3, 'cafe': 2, 'desi': 1}

TYPE_WORD = {'restaurant': 'Restaurant', 'fast_food': 'Fast-food outlet', 'cafe': 'Cafe', 'food_court': 'Food court stall',
             'ice_cream': 'Ice cream parlour', 'bakery': 'Bakery', 'confectionery': 'Sweet shop'}
KIND_WORD = {'nihari': 'nihari and nashta', 'haleem': 'haleem', 'nashta': 'desi nashta (halwa puri, paratha, channay)',
             'naan': 'naan, kulcha and nashta', 'chai': 'chai and paratha', 'chaat': 'dahi bhallay and chaat', 'juice': 'fresh juices and shakes',
             'icecream': 'ice cream and kulfi', 'dessert': 'desserts and coffee', 'sweets': 'mithai and sweets', 'bakery': 'bakery items',
             'canteen': 'campus snacks', 'pulao': 'murgh pulao', 'biryani': 'biryani and pulao', 'sajji': 'sajji', 'shinwari': 'Shinwari karahi and tikka',
             'afghan': 'Afghan pulao and kebabs', 'seafood': 'fish', 'pizza': 'pizza', 'shawarma': 'shawarma and rolls', 'broast': 'broast and fried chicken',
             'burger': 'burgers and fast food', 'chinese': 'Chinese food', 'asian': 'Asian food', 'bbq': 'BBQ, tikka and karahi',
             'continental': 'continental food', 'cafe': 'coffee and cafe food', 'desi': 'desi food'}

def stable(s):
    h = 7
    for ch in s:
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return h

places, fixes, matched_existing = [], {}, set()
for r in uniq:
    city = city_of(r['lat'], r['lng'])
    area = area_of(r['lat'], r['lng'], city)
    chain = chain_of(r['name'])
    # Existing catalog entry in the same/near area -> give it the real OSM position instead of adding a copy
    if chain:
        same = [a for (n, a) in catalog if n == chain]
        near = [a for a in same if a in ALL_AREAS and km(r['lat'], r['lng'], *ALL_AREAS[a]) < 2.5]
        if near and chain not in fixes:
            fixes[chain] = dict(lat=r['lat'], lng=r['lng'], street=r['street'])
            matched_existing.add(chain)
            continue
    kind = kind_of(r)
    h = stable(r['name'] + str(r['lat']))
    rating = round(3.6 + (h % 8) / 10, 1)  # placeholder until real reviews exist (3.6 - 4.3)
    words = f"{TYPE_WORD[r['type']]} serving {KIND_WORD[kind]}"
    if chain:
        words = f"{chain} branch"
    places.append(dict(
        n=r['name'], a=area, city=city, kind=kind, like=chain, c=CUISINES[kind], p=PRICE[kind], r=rating,
        d=f"{words} in {area}, {city}. Listed on OpenStreetMap.", lat=round(r['lat'], 5), lng=round(r['lng'], 5),
        street=r['street'], osmType=r['type'], osmCuisine=r['cuisine']))

json.dump(dict(places=places, fixes=fixes, newAreas=NEW_AREAS, townAreas=TOWN_AREA, islamabadAreas=sorted(ISLAMABAD_AREAS)),
          open(HERE / "places.json", "w"), ensure_ascii=False, indent=1)

from collections import Counter
print('raw rows', len(rows), 'dupes dropped', dropped_dupes, 'unique', len(uniq))
print('existing catalog entries given real coords', len(fixes), sorted(fixes))
print('new places', len(places), Counter(p['city'] for p in places))
print('chains reusing catalog menu', sum(1 for p in places if p['like']))
print(Counter(p['kind'] for p in places).most_common())
print(Counter(p['a'] for p in places).most_common())
