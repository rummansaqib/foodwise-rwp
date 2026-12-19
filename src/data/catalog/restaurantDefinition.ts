import { CuisineType, RwpArea } from '../../types';

/**
 * Compact restaurant definition. Menu items are strings, written side by side:
 *   "Name|Cat|Price(PKR)|ServesPersons|SpiceLevels|DietTypes"
 * The last two fields are OPTIONAL and may hold MORE THAN ONE value separated by "/":
 *   SpiceLevels: Mild / Medium / Spicy            e.g.  Medium/Spicy
 *   DietTypes  : Vegetarian / Vegan / High Protein / Low Sugar / Lower Fat / Balanced
 *   Example: "Chicken Karahi (Half)|K|1700|2|Medium/Spicy|High Protein/Low Sugar"
 * When omitted they are derived from the dish category, name and nutrition.
 * Cat codes: K Karahi, B BBQ, Bi Biryani, Bu Burger, P Pizza, F Fried Chicken, Ch Chinese,
 * S Sandwich, W Wrap/Roll, Sa Salad, R Rice, Cu Curry, N Roti/Naan, D Dessert, Dr Beverage,
 * Br Breakfast, Si Sides/Starters.
 * Prices are ESTIMATES (PKR, incl. tax, approximate 2026 dine-in level) - verify with the
 * restaurant; the admin panel can edit every price.
 */
export interface RestDef {
  n: string;
  a: RwpArea;
  c: CuisineType[];
  p: 1 | 2 | 3 | 4;
  r: number;
  d: string;
  i: string[];
  /** Real position (OpenStreetMap). Without it the restaurant is placed near its area's centre. */
  lat?: number;
  lng?: number;
  street?: string;
  city?: string;
  /** 'osm' = imported from OpenStreetMap (catalog/osmPlaces.ts) */
  source?: 'osm';
}
