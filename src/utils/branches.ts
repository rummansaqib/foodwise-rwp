import { Restaurant } from '../types';
import { cityOfArea } from '../data/restaurants';

/**
 * FRANCHISES / BRANCHES
 * A franchise is a known chain with more than one outlet (KFC, Cheezious, Savour Foods ...).
 * Only names on this list are grouped, so two unrelated shops that happen to share a common name
 * ("Al-Madina Restaurant", "Italian Pizza") are never shown as branches of each other.
 * [brand shown to the user, pattern matched against the restaurant name]
 */
const BRANDS: [string, RegExp][] = [
  ['KFC', /^(kfc|kentucky)\b/i],
  ["McDonald's", /^mc ?donald/i],
  ['Pizza Hut', /^pizza hut/i],
  ["Domino's", /^domino/i],
  ["Hardee's", /^hardee/i],
  ['Subway', /^subway/i],
  ["Papa John's", /^papa john/i],
  ['Pizza Max', /^pizza max/i],
  ['Pizza Inn', /^pizza inn/i],
  ['Broadway Pizza', /^broadway pizza/i],
  ['Cheezious', /^cheezious/i],
  ['OPTP', /^optp\b/i],
  ['Savour Foods', /^savour food/i],
  ['Baoo Jee Murgh Pulao', /^ba+o+ ?j[ie]e?\b/i],
  ['Muhammadi Nihari', /^(muhammadi|mohammadi) n[ie]h?ari/i],
  ['Haleem Ghar', /^haleem ghar/i],
  ['Student Biryani', /^student'?s? biryani/i],
  ['Butt Karahi', /^butt karahi/i],
  ['Kababjees', /^kababjees/i],
  ['Ranchers', /^ranchers/i],
  ['Wild Wings', /^wild wings/i],
  ['Mr. Cod', /^mr\.? ?cod\b/i],
  ['Crusteez', /^crusteez/i],
  ['Burning Brownie', /^(the )?burning brownie/i],
  ['Soft Swirl', /^soft swirl/i],
  ["Gloria Jean's", /^gloria jean/i],
  ['Tim Hortons', /^tim horton/i],
  ['Costa Coffee', /^costa coffee/i],
  ["Dunkin'", /^dunkin/i],
  ['Cinnabon', /^cinnabon/i],
  ['Tehzeeb Bakers', /^(tehzeeb|tahzeeb|tehzib) bakers/i],
  ['Rahat Bakers', /^rahat( bakers)?$/i],
  ['Gourmet Bakers', /^gourmet bake/i],
  ['Layers', /^layers\b/i],
  ['Cakes & Bakes', /^cakes (&|and) bakes/i],
  ['Jamil Sweets', /^jamil sweets/i],
  ['Mei Kong', /^mei kong/i],
  ['Kim Fah', /^kim fah/i],
  ['Hot N Spicy', /^hot n spicy$/i],
  ['Monal', /^monal$/i],
];

/** Heading for a branch list, e.g. "KFC has 7 branches in Rawalpindi". */
export function branchHeadline(g: BranchGroup): string {
  const n = g.rawalpindi.length;
  if (n === 0) return `${g.brand} has ${g.islamabad.length} branches in Islamabad (none in Rawalpindi)`;
  return `${g.brand} has ${n} branch${n > 1 ? 'es' : ''} in Rawalpindi${g.islamabad.length ? ` and ${g.islamabad.length} in Islamabad` : ''}`;
}

/** Chain name of a restaurant, or null when it is a single (non-franchise) place. */
export function brandOf(name: string): string | null {
  const n = name.trim();
  const hit = BRANDS.find(([, re]) => re.test(n));
  return hit ? hit[0] : null;
}

export function cityOf(r: Restaurant): string {
  return r.city || cityOfArea(r.area);
}

/** Rawalpindi = the city itself plus the district towns (Taxila, Gujar Khan, Kahuta). */
export function inRawalpindi(r: Restaurant): boolean {
  return cityOf(r) !== 'Islamabad';
}

export interface BranchGroup {
  brand: string;
  /** Branches in Rawalpindi (city + district towns), nearest to the user first. */
  rawalpindi: Restaurant[];
  /** Branches of the same chain in Islamabad, nearest first. */
  islamabad: Restaurant[];
}

/**
 * All branches of the restaurant's chain, measured from the user's location (`distance` is already
 * relative to the user in AppContext). Returns null when the restaurant has no other branch.
 */
export function branchesOf(r: Restaurant, all: Restaurant[]): BranchGroup | null {
  const brand = brandOf(r.name);
  if (!brand) return null;
  const same = all.filter((x) => brandOf(x.name) === brand).sort((a, b) => a.distance - b.distance);
  if (same.length < 2) return null;
  return {
    brand,
    rawalpindi: same.filter(inRawalpindi),
    islamabad: same.filter((x) => !inRawalpindi(x)),
  };
}

/**
 * Keeps only the best-ranked branch of each franchise in a ranked list (results are already sorted
 * best first). The other branches stay one tap away through the card's "Branches" button.
 */
export function onePerFranchise<T extends { restaurant: Restaurant }>(ranked: T[]): T[] {
  const seen = new Set<string>();
  return ranked.filter(({ restaurant }) => {
    const brand = brandOf(restaurant.name);
    if (!brand) return true;
    if (seen.has(brand)) return false;
    seen.add(brand);
    return true;
  });
}
