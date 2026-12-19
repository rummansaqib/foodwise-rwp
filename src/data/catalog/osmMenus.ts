import { CuisineType, RwpArea } from '../../types';
import { RestDef } from './restaurantDefinition';

/**
 * Turns the OpenStreetMap places (osmPlaces.ts) into catalog entries.
 *
 * OSM tells us a place's NAME, POSITION, TYPE (restaurant, bakery, cafe ...) and sometimes its street
 * or cuisine. It has no menus or prices. So each place gets the TYPICAL menu for its kind
 * (a nihari house, a bakery, a pizza shop ...) with ESTIMATED Rawalpindi prices, varied a little per
 * place. Branches of chains that are already in the hand-written catalog reuse that chain's menu.
 * Ratings are placeholders (3.6 - 4.3) until real reviews exist. Admins can edit everything.
 */

/** [name, area, city, kind, lat, lng, street, rating, chain whose menu to reuse] */
export type OsmPlace = [string, RwpArea, string, OsmKind, number, number, string, number, string?];

export type OsmKind =
  | 'nihari' | 'haleem' | 'nashta' | 'naan' | 'chai' | 'chaat' | 'juice' | 'icecream' | 'dessert' | 'sweets'
  | 'bakery' | 'canteen' | 'pulao' | 'biryani' | 'sajji' | 'shinwari' | 'afghan' | 'seafood' | 'pizza'
  | 'shawarma' | 'broast' | 'burger' | 'chinese' | 'asian' | 'bbq' | 'continental' | 'cafe' | 'desi';

interface KindInfo { c: CuisineType[]; p: 1 | 2 | 3; what: string; menu: string[] }

// Menu strings: "Name|CategoryCode|Price(PKR)|ServesPersons" (codes in restaurantDefinition.ts)
const KINDS: Record<OsmKind, KindInfo> = {
  nihari: { c: ['Pakistani', 'Desi', 'Nashta'], p: 1, what: 'nihari and nashta', menu: [
    'Beef Nihari (Plate)|Cu|550|1', 'Chicken Nihari (Plate)|Cu|480|1', 'Nalli Nihari|Cu|750|1', 'Siri Paye (Plate)|Cu|600|1',
    'Khameeri Roti|N|40|1', 'Naan|N|60|1', 'Doodh Patti Chai|Dr|100|1'] },
  haleem: { c: ['Pakistani', 'Desi', 'Nashta'], p: 1, what: 'haleem', menu: [
    'Beef Haleem (Plate)|Cu|400|1', 'Chicken Haleem (Plate)|Cu|350|1', 'Haleem Family Pack (1 kg)|Cu|1300|4', 'Naan|N|60|1', 'Lassi|Dr|180|1'] },
  nashta: { c: ['Desi', 'Nashta'], p: 1, what: 'desi nashta (halwa puri, paratha, channay)', menu: [
    'Halwa Puri Nashta|Br|350|1', 'Channay with 2 Puri|Br|280|1', 'Aloo Paratha|Br|200|1', 'Anda Paratha|Br|240|1',
    'Daal Chana|Cu|250|1', 'Lassi|Dr|180|1', 'Doodh Patti Chai|Dr|100|1'] },
  naan: { c: ['Desi', 'Nashta'], p: 1, what: 'naan, kulcha and channay', menu: [
    'Naan|N|50|1', 'Roghni Naan|N|90|1', 'Kulcha|N|70|1', 'Channay (Plate)|Cu|200|1', 'Halwa Puri Nashta|Br|320|1', 'Lassi|Dr|170|1'] },
  chai: { c: ['Desi', 'Nashta', 'Cafe'], p: 1, what: 'chai and paratha', menu: [
    'Doodh Patti Chai|Dr|90|1', 'Kashmiri Chai|Dr|180|1', 'Plain Paratha|Br|80|1', 'Anda Paratha|Br|200|1', 'Omelette with Bread|Br|220|1',
    'Daal Fry|Cu|280|1', 'Bun Kabab|S|180|1', 'Cake Rusk (pack)|D|200|2'] },
  chaat: { c: ['Desi'], p: 1, what: 'dahi bhallay and chaat', menu: [
    'Dahi Bhallay|Si|220|1', 'Fruit Chaat|Sa|250|1', 'Samosa Chaat|Si|230|1', 'Papri Chaat|Si|230|1', 'Lassi|Dr|170|1'] },
  juice: { c: ['Cafe', 'Healthy'], p: 1, what: 'fresh juices and shakes', menu: [
    'Fresh Orange Juice|Dr|250|1', 'Mango Shake|Dr|300|1', 'Banana Shake|Dr|250|1', 'Lemonade|Dr|150|1', 'Fruit Chaat|Sa|250|1'] },
  icecream: { c: ['Cafe', 'Bakery'], p: 2, what: 'ice cream and kulfi', menu: [
    'Single Scoop|D|220|1', 'Double Scoop|D|400|1', 'Kulfi|D|180|1', 'Sundae|D|480|1', 'Chocolate Shake|Dr|380|1'] },
  dessert: { c: ['Cafe', 'Bakery'], p: 2, what: 'desserts and coffee', menu: [
    'Glazed Donut|D|250|1', 'Fudge Brownie|D|380|1', 'Chocolate Chip Cookie|D|280|1', 'Cinnamon Roll|D|480|1',
    'Cappuccino|Dr|480|1', 'Hot Chocolate|Dr|460|1'] },
  sweets: { c: ['Bakery', 'Desi'], p: 1, what: 'mithai and sweets', menu: [
    'Gulab Jamun (500g)|D|550|3', 'Mix Mithai (500g)|D|650|3', 'Jalebi (250g)|D|300|2', 'Rasmalai (2pc)|D|260|1',
    'Samosa (2pc)|Si|120|1', 'Pakora (250g)|Si|250|2', 'Lassi|Dr|170|1'] },
  bakery: { c: ['Bakery'], p: 1, what: 'bakery items', menu: [
    'Chicken Patty|S|150|1', 'Chicken Sandwich|S|280|1', 'Cream Roll|D|100|1', 'Chocolate Pastry|D|200|1',
    'Plain Cake (1 lb)|D|650|4', 'Cake Rusk (pack)|D|250|2', 'Nimko (250g)|Si|300|2'] },
  canteen: { c: ['Cafe', 'Fast Food'], p: 1, what: 'campus snacks', menu: [
    'Chicken Sandwich|S|250|1', 'Samosa (2pc)|Si|100|1', 'Fries|Si|200|1', 'Chicken Biryani (Plate)|Bi|300|1',
    'Zinger Burger|Bu|380|1', 'Doodh Patti Chai|Dr|80|1'] },
  pulao: { c: ['Pakistani', 'Biryani'], p: 1, what: 'murgh pulao', menu: [
    'Murgh Pulao (Single)|R|380|1', 'Murgh Pulao (Double)|R|550|1', 'Pulao with Shami Kabab|R|480|1', 'Shami Kabab|Si|100|1',
    'Kheer|D|180|1', 'Raita|Sa|70|1'] },
  biryani: { c: ['Biryani', 'Pakistani'], p: 1, what: 'biryani and pulao', menu: [
    'Chicken Biryani (Plate)|Bi|350|1', 'Chicken Biryani (1 kg)|Bi|1400|4', 'Beef Pulao (Plate)|R|400|1', 'Shami Kabab|Si|110|1',
    'Raita|Sa|70|1', 'Zarda|D|200|1'] },
  sajji: { c: ['BBQ', 'Pakistani'], p: 2, what: 'sajji', menu: [
    'Chicken Sajji (Full)|B|1800|3', 'Chicken Sajji (Half)|B|950|2', 'Chicken Tikka|B|450|1', 'Naan|N|60|1', 'Raita|Sa|80|1'] },
  shinwari: { c: ['BBQ', 'Pakistani'], p: 2, what: 'Shinwari karahi and tikka', menu: [
    'Mutton Shinwari Karahi (Half kg)|K|2600|2', 'Chicken Shinwari Karahi (Half kg)|K|1500|2', 'Chicken Tikka|B|450|1',
    'Lamb Chops (4pc)|B|1600|2', 'Kabuli Pulao|R|650|1', 'Naan|N|60|1', 'Green Tea (Kahwa)|Dr|80|1'] },
  afghan: { c: ['Pakistani', 'BBQ'], p: 2, what: 'Afghan pulao and kebabs', menu: [
    'Kabuli Pulao|R|700|1', 'Chapli Kabab|B|350|1', 'Chicken Tikka|B|450|1', 'Lamb Tikka (Seekh)|B|1200|2', 'Afghani Naan|N|80|1',
    'Green Tea (Kahwa)|Dr|80|1'] },
  seafood: { c: ['Fast Food'], p: 2, what: 'fish', menu: [
    'Fish & Chips|Si|950|1', 'Grilled Fish|B|1400|1', 'Fish Burger|Bu|750|1', 'Fries|Si|300|1'] },
  pizza: { c: ['Pizza', 'Fast Food'], p: 2, what: 'pizza', menu: [
    'Chicken Tikka Pizza (Medium)|P|1200|2', 'Chicken Fajita Pizza (Large)|P|1800|3', 'Veggie Pizza (Medium)|P|1050|2',
    'Garlic Bread|Si|350|2', 'Chicken Wings (6pc)|Si|550|2', 'Oven Baked Pasta|Cu|750|1', 'Soft Drink 1.5L|Dr|250|3'] },
  shawarma: { c: ['Fast Food'], p: 1, what: 'shawarma and rolls', menu: [
    'Chicken Shawarma|W|300|1', 'Zinger Shawarma|W|400|1', 'Shawarma Platter|R|750|1', 'Chicken Paratha Roll|W|350|1', 'Fries|Si|250|1'] },
  broast: { c: ['Fast Food'], p: 2, what: 'broast and fried chicken', menu: [
    'Chicken Broast (Quarter)|F|550|1', 'Chicken Broast (Half)|F|1000|2', 'Zinger Burger|Bu|480|1', 'Hot Wings (6pc)|Si|500|2',
    'Fries|Si|250|1'] },
  burger: { c: ['Burgers', 'Fast Food'], p: 2, what: 'burgers and fast food', menu: [
    'Zinger Burger|Bu|480|1', 'Chicken Burger|Bu|380|1', 'Beef Smash Burger|Bu|750|1', 'Chicken Broast (Quarter)|F|550|1',
    'Chicken Shawarma|W|300|1', 'Fries|Si|250|1', 'Nuggets (6pc)|Si|380|2'] },
  chinese: { c: ['Chinese'], p: 2, what: 'Chinese food', menu: [
    'Chicken Manchurian with Rice|Ch|850|1', 'Chicken Chowmein|Ch|750|1', 'Egg Fried Rice|R|600|1', 'Chilli Chicken Dry|Ch|1100|2',
    'Chicken Corn Soup|Si|350|1', 'Spring Rolls (4pc)|Si|450|2'] },
  asian: { c: ['Chinese', 'Continental'], p: 3, what: 'Asian food', menu: [
    'Chicken Teriyaki Bowl|R|1200|1', 'Chicken Pad Thai|Ch|1300|1', 'Kung Pao Chicken|Ch|1350|2', 'Chicken Dumplings (6pc)|Si|750|2',
    'Chicken Ramen|Ch|1300|1'] },
  bbq: { c: ['BBQ', 'Pakistani'], p: 2, what: 'BBQ, tikka and karahi', menu: [
    'Chicken Tikka (Leg)|B|450|1', 'Seekh Kabab (4pc)|B|700|2', 'Chicken Boti (12pc)|B|900|2', 'Chicken Karahi (Half)|K|1500|2',
    'Raita|Sa|80|1', 'Roti|N|30|1', 'Naan|N|60|1'] },
  continental: { c: ['Continental'], p: 3, what: 'continental food', menu: [
    'Grilled Chicken Steak|B|1600|1', 'Beef Steak|B|2600|1', 'Chicken Alfredo Pasta|Cu|1300|1', 'Caesar Salad|Sa|900|2',
    'Club Sandwich|S|850|1', 'Mushroom Soup|Si|550|1', 'Mint Margarita|Dr|380|1'] },
  cafe: { c: ['Cafe'], p: 2, what: 'coffee and cafe food', menu: [
    'Club Sandwich|S|650|1', 'Chicken Panini|S|750|1', 'Chicken Pasta|Cu|900|1', 'Fries|Si|300|1', 'Brownie|D|350|1',
    'Cappuccino|Dr|450|1', 'Iced Latte|Dr|550|1'] },
  desi: { c: ['Pakistani', 'Desi'], p: 1, what: 'desi food', menu: [
    'Chicken Karahi (Half)|K|1500|2', 'Daal Mash|Cu|400|1', 'Mix Sabzi|Cu|350|1', 'Chicken Qorma|Cu|520|1',
    'Chicken Biryani (Plate)|Bi|360|1', 'Chicken Tikka|B|450|1', 'Roti|N|30|1', 'Naan|N|60|1', 'Raita|Sa|80|1'] },
};

function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** Varies the template prices a little per place (-10% ... +15%, rounded to Rs 10). */
function priced(menu: string[], seed: string): string[] {
  const k = 0.9 + (hash(seed) % 26) / 100;
  return menu.map((m) => {
    const parts = m.split('|');
    parts[2] = String(Math.max(30, Math.round((parseFloat(parts[2]) * k) / 10) * 10));
    return parts.join('|');
  });
}

export const OSM_KIND_LABEL: Record<OsmKind, string> = Object.fromEntries(
  Object.entries(KINDS).map(([k, v]) => [k, v.what]),
) as Record<OsmKind, string>;

/** One OSM place -> one catalog entry. `chains` = the hand-written catalog, to reuse a chain's real menu. */
export function osmToDef(place: OsmPlace, chains: RestDef[]): RestDef {
  const [n, a, city, kind, lat, lng, street, r, like] = place;
  const info = KINDS[kind];
  const chain = like ? chains.find((d) => d.n === like) : undefined;
  return {
    n,
    a,
    c: chain ? chain.c : info.c,
    p: chain ? chain.p : info.p,
    r,
    d: chain ? `${chain.n} branch in ${a}, ${city}. ${chain.d}` : `Serves ${info.what} in ${a}, ${city}. Listed on OpenStreetMap; menu shows typical items with estimated prices.`,
    i: chain ? chain.i : priced(info.menu, n + lat),
    lat,
    lng,
    street,
    city,
    source: 'osm',
  };
}
