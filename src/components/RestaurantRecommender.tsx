import { useState } from 'react';
import { CheckCircle2, Minus, Pencil, Plus, Search, Sparkles } from 'lucide-react';
import { Recommendation, Restaurant } from '../types';
import { useApp } from '../context/AppContext';
import { recommendAtRestaurant } from '../ai/recommendationEngine';
import Badge from './Badge';
import Modal from './Modal';

/**
 * GET RECOMMENDATION inside one restaurant: the user gives a budget, the number of people and
 * (optionally) a dish; the engine suggests the best meals from THIS restaurant's menu only.
 */
export default function RestaurantRecommender({
  open, onClose, restaurant, onCheck, onEdit,
}: {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  onCheck: (rec: Recommendation) => void;
  onEdit: (rec: Recommendation, persons: number) => void;
}) {
  const { menuItems, profile, history } = useApp();
  const [budget, setBudget] = useState(2500);
  const [persons, setPersons] = useState(2);
  const [wish, setWish] = useState('');
  const [results, setResults] = useState<Recommendation[] | null>(null);

  const find = () => {
    if (!(budget > 0)) { setResults([]); return; }
    setResults(recommendAtRestaurant({ restaurant, menuItems, profile, history, budget, persons, dishQuery: wish }));
  };

  return (
    <Modal open={open} onClose={onClose} title={`Meals for you at ${restaurant.name}`} subtitle={`Only dishes from the ${restaurant.area} menu, matched to your diet and budget.`}>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-charcoal/60">
          Total budget (Rs.)
          <input type="number" min={1} value={budget || ''} onChange={(e) => setBudget(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-charcoal/15 px-3 py-2 text-sm text-charcoal" />
        </label>
        <div className="text-xs text-charcoal/60">
          People
          <div className="mt-1 flex items-center justify-between rounded-lg border border-charcoal/15 px-2 py-1.5">
            <button onClick={() => setPersons(Math.max(1, persons - 1))} aria-label="Fewer people" className="p-1"><Minus className="w-3.5 h-3.5" /></button>
            <span className="text-sm font-semibold text-charcoal">{persons}</span>
            <button onClick={() => setPersons(persons + 1)} aria-label="More people" className="p-1"><Plus className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>
      <label className="block text-xs text-charcoal/60 mt-3">
        Craving something? (optional)
        <input value={wish} onChange={(e) => setWish(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') find(); }}
          placeholder="e.g. zinger, karahi, pizza" className="mt-1 w-full rounded-lg border border-charcoal/15 px-3 py-2 text-sm text-charcoal" />
      </label>
      <button onClick={find} className="mt-3 w-full flex items-center justify-center gap-1.5 text-sm font-medium text-white bg-emerald-700 rounded-lg py-2.5 hover:bg-emerald-800">
        <Search className="w-4 h-4" /> Recommend meals
      </button>

      {results && results.length === 0 && (
        <p className="mt-4 text-sm text-gold-600 bg-gold-400/10 rounded-lg p-3">
          No meal from {restaurant.name} fits {persons} {persons === 1 ? 'person' : 'people'} for Rs. {budget.toLocaleString()}
          {wish.trim() ? ` with "${wish.trim()}"` : ''} and your diet settings. Try a bigger budget, fewer people or another dish.
        </p>
      )}

      {results && results.length > 0 && (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-charcoal/50 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5 text-emerald-700" /> {results.length} meal{results.length > 1 ? 's' : ''} from this menu, best match first</p>
          {results.map((rec, i) => (
            <div key={i} className="rounded-xl border border-charcoal/10 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex gap-1.5 flex-wrap">{rec.tags.map((t) => <Badge key={t} tone="gold">{t}</Badge>)}</div>
                <span className="text-sm font-bold text-emerald-700 shrink-0">{Math.round(rec.score.total)}% match</span>
              </div>
              <ul className="mt-1.5 space-y-0.5">
                {(rec.meal?.items ?? []).map((l, j) => (
                  <li key={j} className="flex justify-between gap-2 text-xs text-charcoal">
                    <span><span className="font-semibold">{l.quantity} ×</span> {l.food.name}</span>
                    <span className="text-charcoal/60 shrink-0">Rs. {l.lineTotal.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
              {rec.meal && (
                <p className="mt-1.5 text-xs font-semibold text-emerald-800">
                  Rs. {rec.meal.total.toLocaleString()} total · Rs. {rec.meal.perPerson.toLocaleString()} per person
                </p>
              )}
              <ul className="mt-1.5 space-y-0.5">
                {rec.explanation.slice(0, 2).map((e, j) => (
                  <li key={j} className="text-[11px] text-charcoal/60 flex gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />{e}</li>
                ))}
              </ul>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button onClick={() => onEdit(rec, persons)} className="flex items-center justify-center gap-1 text-xs font-medium text-emerald-700 border border-emerald-200 rounded-lg py-1.5 hover:bg-emerald-50">
                  <Pencil className="w-3 h-3" /> Edit this meal
                </button>
                <button onClick={() => onCheck(rec)} className="text-xs font-medium text-white bg-emerald-700 rounded-lg py-1.5 hover:bg-emerald-800">Check meal</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
