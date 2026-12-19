import { ChevronDown, ChevronUp, Flame, Leaf } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { roleOf } from '../ai/budgetOptimizer';
import { itemSpiceLevels, SPICE_ORDER } from '../ai/filters';
import { CuisineType, DietaryPreference, MealType, SpiceLevel } from '../types';

const DIET_ORDER: DietaryPreference[] = ['Vegetarian', 'Vegan', 'High Protein', 'Low Sugar', 'Lower Fat', 'Balanced'];
const DISTANCES: (number | 'Any')[] = [1, 3, 5, 10, 'Any'];

export interface FilterState {
  area: string; // 'Rawalpindi' = every area
  cuisines: CuisineType[];
  mealTypes: MealType[];
  /** A main dish must have ALL of these diet types. Empty = use the Health Profile only. */
  dietTypes: DietaryPreference[];
  /** A main / starter dish must be available at ANY of these spice levels. Empty = any. */
  spiceLevels: SpiceLevel[];
  minRating: number;
  maxDistance: number | 'Any';
}

export const defaultFilters: FilterState = {
  area: 'Rawalpindi',
  cuisines: [],
  mealTypes: [],
  dietTypes: [],
  spiceLevels: [],
  minRating: 3.0,
  maxDistance: 'Any',
};

const chip = (on: boolean, tone: 'green' | 'red' = 'green') =>
  `text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${
    on ? (tone === 'red' ? 'bg-red-500 text-white border-red-500' : 'bg-emerald-700 text-white border-emerald-700')
      : 'border-charcoal/15 text-charcoal/70 hover:border-emerald-400'}`;

/** Facets (areas, cuisines, diet types, spice levels) come from the database: only what exists is shown. */
export function useFacets() {
  const { restaurants, menuItems } = useApp();
  return useMemo(() => {
    const open = restaurants.filter((r) => r.isOpen);
    const count = (vals: string[]) => {
      const m = new Map<string, number>();
      vals.forEach((v) => m.set(v, (m.get(v) || 0) + 1));
      return Array.from(m.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const openIds = new Set(open.map((r) => r.id));
    const mains = menuItems.filter((m) => openIds.has(m.restaurantId) && roleOf(m.category) === 'main');
    const dietCounts = new Map<string, Set<string>>();
    mains.forEach((m) => m.dietaryTags.forEach((t) => {
      if (!dietCounts.has(t)) dietCounts.set(t, new Set());
      dietCounts.get(t)!.add(m.restaurantId);
    }));
    const spiceCounts = new Map<string, Set<string>>();
    mains.forEach((m) => itemSpiceLevels(m).forEach((s) => {
      if (!spiceCounts.has(s)) spiceCounts.set(s, new Set());
      spiceCounts.get(s)!.add(m.restaurantId);
    }));
    const mainCategories = count(mains.map((m) => m.category)).filter(([, n]) => n >= 3);
    return {
      areas: count(open.map((r) => r.area)).map(([a, n]) => ({ name: a, n })).sort((a, b) => a.name.localeCompare(b.name)),
      cuisines: count(open.flatMap((r) => r.cuisines)).map(([name, n]) => ({ name, n })),
      mealTypes: count(open.flatMap((r) => r.mealTypes)).map(([name, n]) => ({ name: name as MealType, n })),
      diets: DIET_ORDER.filter((d) => dietCounts.has(d)).map((d) => ({ name: d, n: dietCounts.get(d)!.size })),
      spices: SPICE_ORDER.filter((s) => spiceCounts.has(s)).map((s) => ({ name: s, n: spiceCounts.get(s)!.size })),
      dishes: mainCategories.slice(0, 10).map(([name]) => name),
    };
  }, [restaurants, menuItems]);
}

/** Optional filters of the Find Food page (area, cuisine, meal type, diet types, spice, rating, distance). */
export default function FilterPanel({
  filters, onChange,
}: { filters: FilterState; onChange: (f: FilterState) => void }) {
  const [open, setOpen] = useState(false);
  const facets = useFacets();
  const { profile } = useApp();

  const toggleArrayValue = <T,>(arr: T[], value: T): T[] =>
    arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];

  const profilePref = profile.diet.dietaryPreference;

  return (
    <div>
      {/* Diet type and spice level are always visible: they decide which dishes can be in the meal */}
      <div className="grid sm:grid-cols-2 gap-5">
        <div>
          <label className="text-xs font-medium text-charcoal/60 mb-1.5 flex items-center gap-1.5"><Leaf className="w-3.5 h-3.5" /> Diet type (pick one or more)</label>
          <div className="flex flex-wrap gap-2">
            {facets.diets.map((d) => (
              <button key={d.name} onClick={() => onChange({ ...filters, dietTypes: toggleArrayValue(filters.dietTypes, d.name) })} className={chip(filters.dietTypes.includes(d.name))}>
                {d.name} <span className="opacity-60">({d.n})</span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-charcoal/45 mt-1.5">
            {filters.dietTypes.length
              ? 'Main dishes must match every diet type selected.'
              : profilePref === 'Vegetarian' || profilePref === 'Vegan'
                ? `None selected: your Health Profile (${profilePref}) is applied.`
                : 'None selected: any diet.'}
          </p>
        </div>
        <div>
          <label className="text-xs font-medium text-charcoal/60 mb-1.5 flex items-center gap-1.5"><Flame className="w-3.5 h-3.5" /> Spice level (pick one or more)</label>
          <div className="flex flex-wrap gap-2">
            {facets.spices.map((s) => (
              <button key={s.name} onClick={() => onChange({ ...filters, spiceLevels: toggleArrayValue(filters.spiceLevels, s.name) })} className={chip(filters.spiceLevels.includes(s.name), 'red')}>
                {s.name} <span className="opacity-60">({s.n})</span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-charcoal/45 mt-1.5">Numbers show how many restaurants have a main dish at that level.</p>
        </div>
      </div>

      <button
        onClick={() => setOpen((o) => !o)}
        className="mt-4 text-sm text-emerald-700 font-medium flex items-center gap-1"
        aria-expanded={open}
      >
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />} More Filters (location, cuisine, rating, distance)
      </button>

      {open && (
        <div className="mt-3 grid sm:grid-cols-2 gap-5 pt-4 border-t border-charcoal/10">
          <div>
            <label className="text-xs font-medium text-charcoal/60 mb-1.5 block">Location</label>
            <select
              value={filters.area}
              onChange={(e) => onChange({ ...filters, area: e.target.value })}
              className="w-full border border-charcoal/15 rounded-lg px-3 py-2 text-sm"
            >
              <option value="Rawalpindi">All areas</option>
              {facets.areas.map((a) => <option key={a.name} value={a.name}>{a.name} ({a.n})</option>)}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-charcoal/60 mb-1.5 block">Maximum Distance</label>
            <select
              value={String(filters.maxDistance)}
              onChange={(e) => onChange({ ...filters, maxDistance: e.target.value === 'Any' ? 'Any' : Number(e.target.value) })}
              className="w-full border border-charcoal/15 rounded-lg px-3 py-2 text-sm"
            >
              {DISTANCES.map((d) => <option key={d} value={d}>{d === 'Any' ? 'Any Distance' : `${d} km`}</option>)}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-charcoal/60 mb-1.5 block">Cuisine (only cuisines that have restaurants are listed)</label>
            <div className="flex flex-wrap gap-2">
              {facets.cuisines.map((c) => (
                <button key={c.name} onClick={() => onChange({ ...filters, cuisines: toggleArrayValue(filters.cuisines, c.name) })} className={chip(filters.cuisines.includes(c.name))}>
                  {c.name} <span className="opacity-60">({c.n})</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-charcoal/60 mb-1.5 block">Meal Type</label>
            <div className="flex flex-wrap gap-2">
              {facets.mealTypes.map((mt) => (
                <button key={mt.name} onClick={() => onChange({ ...filters, mealTypes: toggleArrayValue(filters.mealTypes, mt.name) })} className={chip(filters.mealTypes.includes(mt.name))}>
                  {mt.name} <span className="opacity-60">({mt.n})</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-charcoal/60 mb-1.5 block">Minimum Rating: {filters.minRating.toFixed(1)}</label>
            <input
              type="range" min="3" max="5" step="0.1" value={filters.minRating}
              onChange={(e) => onChange({ ...filters, minRating: Number(e.target.value) })}
              className="w-full accent-emerald-700"
            />
          </div>
        </div>
      )}
    </div>
  );
}
