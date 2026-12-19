import { useState } from 'react';
import { MapPin, Sparkles, Users, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { findFood, nearbyRadiusOf } from '../../ai/recommendationEngine';
import { api } from '../../services/apiClient';
import { recommendationFromApi } from '../../services/mappers';
import FilterPanel, { defaultFilters, FilterState, useFacets } from '../../components/FilterPanel';
import RecommendationCard from '../../components/RecommendationCard';
import { onePerFranchise } from '../../utils/branches';
import ScoreBreakdown from '../../components/ScoreBreakdown';
import EmptyState from '../../components/EmptyState';
import { FindFoodParams, Recommendation } from '../../types';
import { Search, Utensils, X, Info } from 'lucide-react';

const LOADING_STEPS = [
  'Analyzing your preferences...',
  'Checking menus...',
  'Optimizing your budget...',
  'Finding your best matches...',
];

/** FIND FOOD - the main screen: budget + persons (+ optional filters) -> ranked restaurants, each with a complete meal for the group, a score breakdown and reasons. Signed-in users are served by the backend engine (POST /recommend/find-food); guests use the same engine in the browser. */
export default function FindFood() {
  const { profile, restaurants, menuItems, history, addHistoryItem, showToast, isConnected, userLocation } = useApp();
  const [budget, setBudget] = useState(2500);
  const [persons, setPersons] = useState(4);
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [results, setResults] = useState<Recommendation[] | null>(null);
  const [error, setError] = useState('');
  const [dishQuery, setDishQuery] = useState('');
  const wishes = dishQuery.split(/[,;]/).map((w) => w.trim()).filter(Boolean);
  /** Tap a dish chip to add it to the wish list (or remove it again). */
  const toggleWish = (d: string) => {
    const has = wishes.some((w) => w.toLowerCase() === d.toLowerCase());
    setDishQuery((has ? wishes.filter((w) => w.toLowerCase() !== d.toLowerCase()) : [...wishes, d]).join(', '));
  };
  const [searchedDish, setSearchedDish] = useState('');
  const facets = useFacets();
  const [modalRec, setModalRec] = useState<Recommendation | null>(null);

  const runSearch = () => {
    setError('');
    if (!budget || budget <= 0) { setError('Please enter your total budget.'); setResults(null); return; }
    if (!persons || persons <= 0) { setError('Please enter the number of persons.'); setResults(null); return; }

    setLoading(true);
    setResults(null);
    setLoadingStep(0);
    const stepTimer = setInterval(() => setLoadingStep((s) => Math.min(LOADING_STEPS.length - 1, s + 1)), 450);

    const dish = dishQuery.trim();
    setSearchedDish(dish);
    const finish = (recs: Recommendation[], message?: string | null) => {
      clearInterval(stepTimer);
      setLoading(false);
      if (!recs.length) {
        setError(message || 'No restaurant matches these settings. Try changing the budget, group size or filters.');
        return;
      }
      setResults(onePerFranchise(recs)); // one card per chain; its other branches are under "Branches"
    };

    if (isConnected) {
      // Connected mode: the FastAPI recommendation engine runs on the server (JWT-authenticated).
      const started = Date.now();
      api.findFood({
        budget, persons,
        area: filters.area,
        cuisines: filters.cuisines.length ? filters.cuisines : undefined,
        meal_types: filters.mealTypes.length ? filters.mealTypes : undefined,
        min_rating: filters.minRating || undefined,
        max_distance: typeof filters.maxDistance === 'number' ? filters.maxDistance : undefined,
        diet_types: filters.dietTypes.length ? filters.dietTypes : undefined,
        spice_levels: filters.spiceLevels.length ? filters.spiceLevels : undefined,
        dish_query: dish || undefined,
        user_lat: userLocation.lat,
        user_lng: userLocation.lng,
      })
        .then((rows) => setTimeout(() => finish(rows.map(recommendationFromApi)), Math.max(0, 900 - (Date.now() - started))))
        .catch((e: Error) => { clearInterval(stepTimer); setLoading(false); setError(e.message || 'The server could not generate recommendations.'); });
      return;
    }

    setTimeout(() => {
      const params: FindFoodParams = {
        budget, persons,
        area: filters.area,
        cuisines: filters.cuisines.length ? filters.cuisines : undefined,
        mealTypes: filters.mealTypes.length ? filters.mealTypes : undefined,
        dietTypes: filters.dietTypes.length ? filters.dietTypes : undefined,
        spiceLevels: filters.spiceLevels.length ? filters.spiceLevels : undefined,
        dishQuery: dish || undefined,
        minRating: filters.minRating,
        maxDistance: filters.maxDistance,
      };
      const effectiveProfile = {
        ...profile,
        mealTypePreferences: filters.mealTypes.length ? filters.mealTypes : profile.mealTypePreferences,
        diet: {
          ...profile.diet,
          dietaryPreference: filters.dietTypes.length === 1 ? filters.dietTypes[0] : filters.dietTypes.length ? 'No Preference' : profile.diet.dietaryPreference,
          spicePreference: filters.spiceLevels.length === 1 ? filters.spiceLevels[0] : filters.spiceLevels.length ? 'No Preference' : profile.diet.spicePreference,
        },
      };
      const out = findFood({ restaurants, menuItems, profile: effectiveProfile, history, params });
      finish(out.results, out.message);
    }, 1800);
  };

  const chooseMeal = (rec: Recommendation) => {
    addHistoryItem({
      id: `h${Date.now()}`,
      restaurantId: rec.restaurant.id,
      restaurantName: rec.restaurant.name,
      foodId: rec.food.id,
      foodName: rec.food.name,
      cuisine: rec.restaurant.cuisines[0],
      date: new Date().toISOString(),
      cost: rec.meal?.total ?? rec.food.price,
    });
    showToast(`Added "${rec.food.name}" at ${rec.restaurant.name} to your history.`);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-10 pb-24">
      <h1 className="font-display text-2xl md:text-3xl font-bold text-charcoal">Find Food</h1>
      <p className="text-charcoal/60 mt-1 text-sm">Only budget and group size are required — everything else is optional.</p>

      <div className="mt-6 bg-white rounded-xl2 shadow-soft border border-charcoal/5 p-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="budget" className="text-xs font-medium text-charcoal/60 mb-1.5 flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> Total Budget (Rs.)</label>
            <input
              id="budget" type="number" value={budget} min={0}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full border border-charcoal/15 rounded-lg px-3 py-2.5 text-charcoal font-medium focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-charcoal/60 mb-1.5 flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Number of Persons</label>
            <div className="flex items-center border border-charcoal/15 rounded-lg overflow-hidden">
              <button onClick={() => setPersons((p) => Math.max(1, p - 1))} className="px-4 py-2.5 hover:bg-charcoal/5" aria-label="Decrease persons">−</button>
              <span className="flex-1 text-center font-medium">{persons}</span>
              <button onClick={() => setPersons((p) => p + 1)} className="px-4 py-2.5 hover:bg-charcoal/5" aria-label="Increase persons">+</button>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <label htmlFor="dish" className="text-xs font-medium text-charcoal/60 mb-1.5 flex items-center gap-1.5"><Utensils className="w-3.5 h-3.5" /> Craving something specific? Pick one or more (optional)</label>
          <div className="relative">
            <input
              id="dish" value={dishQuery} onChange={(e) => setDishQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') runSearch(); }}
              placeholder="e.g. biryani, karahi, zinger burger, kheer"
              className="w-full border border-charcoal/15 rounded-lg pl-3 pr-9 py-2.5 text-sm focus:border-emerald-600"
            />
            {dishQuery && (
              <button onClick={() => setDishQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-charcoal/40 hover:text-charcoal" aria-label="Clear dish search"><X className="w-4 h-4" /></button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {facets.dishes.map((d) => {
              const picked = wishes.some((w) => w.toLowerCase() === d.toLowerCase());
              return (
                <button key={d} onClick={() => toggleWish(d)} aria-pressed={picked}
                  className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${picked ? 'bg-amber-500 text-white border-amber-500' : 'border-charcoal/15 text-charcoal/60 hover:border-amber-400'}`}>
                  {picked ? '✓ ' : ''}{d}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-charcoal/45 mt-1.5">Everyone wants something different? Tap several dishes (or type them separated by commas) - each restaurant gets a meal that includes them. Distances are measured from {userLocation.name}.</p>
        </div>

        <div className="mt-5 pt-4 border-t border-charcoal/10">
          <FilterPanel filters={filters} onChange={setFilters} />
        </div>

        <button
          onClick={runSearch}
          className="mt-5 w-full bg-emerald-700 text-white font-medium py-3 rounded-xl hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2"
        >
          <Search className="w-4 h-4" /> Find Food
        </button>
        {error && (
          <div role="alert" className="mt-4 flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-sm p-3">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}
      </div>

      {loading && (
        <div className="mt-8 text-center">
          <div className="inline-flex items-center gap-2 text-emerald-700 font-medium animate-pulseSoft">
            <Sparkles className="w-4 h-4 animate-spin" /> {LOADING_STEPS[loadingStep]}
          </div>
          <div className="grid md:grid-cols-2 gap-5 mt-6">
            {[0, 1].map((i) => (
              <div key={i} className="h-56 rounded-xl2 bg-charcoal/5 animate-pulseSoft" />
            ))}
          </div>
        </div>
      )}

      {results && !loading && (
        <div className="mt-8 space-y-5">
          <h2 className="font-display text-lg font-semibold text-charcoal">
            {searchedDish ? <>Meals with &ldquo;{searchedDish}&rdquo; for {persons} {persons === 1 ? 'person' : 'people'} within Rs. {budget.toLocaleString()}</> : 'Top Recommendations'}
          </h2>
          <p className="text-sm text-charcoal/60 -mt-3 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-700" />
            {filters.area && filters.area !== 'Rawalpindi'
              ? <>Restaurants in {filters.area}, distances from {userLocation.name}</>
              : typeof filters.maxDistance === 'number'
                ? <>Within {filters.maxDistance} km of {userLocation.name}, best match first</>
                : nearbyRadiusOf(results)
                  ? <>Nearest to {userLocation.name}: restaurants within {nearbyRadiusOf(results)} km, best match first</>
                  : <>Few places near {userLocation.name} match, so the whole city was searched</>}
          </p>
          <div className="grid md:grid-cols-2 gap-5">
            {results.map((rec) => (
              <RecommendationCard key={rec.restaurant.id} rec={rec} onDetails={setModalRec} />
            ))}
          </div>
        </div>
      )}

      {!loading && !results && !error && (
        <EmptyState
          icon={<Sparkles className="w-6 h-6" />}
          title="Ready when you are"
          message="Enter your budget and group size, then tap Find Food to see personalized, explainable recommendations."
        />
      )}

      <ScoreBreakdown rec={modalRec} onClose={() => setModalRec(null)} onChoose={chooseMeal} />
    </div>
  );
}
