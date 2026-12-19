import {
  DietaryPreference, FindFoodParams, FoodItem, SpiceLevel, UserProfile,
} from '../types';
import { roleOf } from './budgetOptimizer';

/**
 * HARD FILTERS used by Find Food. A restaurant or dish that fails a hard filter is
 * removed completely (soft preferences are handled later by the scoring weights).
 *
 *  - Diet types are multi-valued on a dish (a dish can be Vegetarian AND High Protein).
 *  - Spice levels are multi-valued on a dish (a karahi can be cooked Medium OR Spicy).
 *  - A MAIN dish must satisfy every selected diet type and any selected spice level.
 *  - Vegetarian / Vegan and allergens apply to every dish of the meal.
 */
export interface Constraint {
  label: string;
  /** true when the dish is acceptable for this constraint (or the constraint does not apply to it) */
  ok: (f: FoodItem) => boolean;
  kind: 'diet' | 'spice' | 'health';
}

export const SPICE_ORDER: SpiceLevel[] = ['Mild', 'Medium', 'Spicy'];

export function itemSpiceLevels(f: FoodItem): SpiceLevel[] {
  return f.spiceLevels && f.spiceLevels.length ? f.spiceLevels : [f.spiceLevel];
}

export function hasDietType(f: FoodItem, t: DietaryPreference): boolean {
  if (t === 'Vegetarian') return f.vegetarian || f.vegan || f.dietaryTags.includes('Vegetarian');
  if (t === 'Vegan') return f.vegan || f.dietaryTags.includes('Vegan');
  if (t === 'No Preference') return true;
  return f.dietaryTags.includes(t);
}

export function buildConstraints(profile: UserProfile, params: FindFoodParams): Constraint[] {
  const out: Constraint[] = [];
  for (const r of profile.diet.restrictions) {
    out.push({
      kind: 'health',
      label: `${r} (from your Health Profile)`,
      ok: (f) => (r === 'Vegetarian' ? hasDietType(f, 'Vegetarian') : r === 'Vegan' ? hasDietType(f, 'Vegan') : !f.allergens.includes(r)),
    });
  }
  const types = (params.dietTypes ?? []).filter((t) => t !== 'No Preference');
  const pref = profile.diet.dietaryPreference;
  // Profile Vegetarian / Vegan stays a hard rule unless the user picked diet types on this search.
  if (!types.length && (pref === 'Vegetarian' || pref === 'Vegan')) {
    out.push({ kind: 'diet', label: `${pref} preference (from your Health Profile)`, ok: (f) => hasDietType(f, pref) });
  }
  for (const t of types) {
    out.push({
      kind: 'diet',
      label: `diet type "${t}"`,
      ok: (f) => {
        if (roleOf(f.category) === 'main') return hasDietType(f, t);
        if (t === 'Vegetarian' || t === 'Vegan') return hasDietType(f, t);
        if (t === 'Low Sugar') return f.sugar <= 10;
        if (t === 'Lower Fat') return f.fat <= 20;
        return true; // bread, drinks, salad etc. are not judged on High Protein / Balanced
      },
    });
  }
  const spice = params.spiceLevels ?? [];
  if (spice.length) {
    out.push({
      kind: 'spice',
      label: `spice level ${spice.join(' or ')}`,
      ok: (f) => {
        const role = roleOf(f.category);
        if (role !== 'main' && role !== 'starter') return true;
        return itemSpiceLevels(f).some((s) => spice.includes(s));
      },
    });
  }
  return out;
}

export const passesAll = (f: FoodItem, cons: Constraint[]) => cons.every((c) => c.ok(f));

/** Does the restaurant have at least one main dish when only these constraints are applied? */
export function restaurantPasses(items: FoodItem[], cons: Constraint[]): boolean {
  return items.some((f) => roleOf(f.category) === 'main' && passesAll(f, cons));
}

// ---------------------------------------------------------------- dish search
const ALIASES: Record<string, string> = { biriyani: 'biryani', briyani: 'biryani', pulao: 'pulao', burgar: 'burger', chiken: 'chicken' };

export function queryTokens(q: string): string[] {
  return q.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 1).map((t) => ALIASES[t] ?? t);
}

/** "biryani, burger" -> ["biryani", "burger"]  (people who want different things). */
export function splitWishes(query: string): string[] {
  return query.split(/[,;]/).map((w) => w.trim()).filter((w) => queryTokens(w).length);
}

export function matchesDish(f: FoodItem, query: string): boolean {
  const wishes = splitWishes(query);
  if (wishes.length > 1) return wishes.some((w) => matchesDish(f, w));
  const tokens = queryTokens(query);
  if (!tokens.length) return true;
  const hay = `${f.name} ${f.category} ${f.ingredients.join(' ')}`.toLowerCase();
  return tokens.every((t) => hay.includes(t) || (t.endsWith('s') && hay.includes(t.slice(0, -1))));
}
