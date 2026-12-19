import { Minus, Plus, Trash2, Users } from 'lucide-react';
import { FoodItem, Restaurant } from '../types';
import Modal from './Modal';

/** One line of a meal the user builds from a menu. */
export interface MealPick { food: FoodItem; quantity: number }

export function mealSummary(picks: MealPick[], persons: number) {
  const total = picks.reduce((a, p) => a + p.food.price * p.quantity, 0);
  const portions = picks
    .filter((p) => !['Beverage', 'Roti/Naan', 'Salad', 'Dessert'].includes(p.food.category))
    .reduce((a, p) => a + p.quantity * (p.food.servesPersons || 1), 0);
  const calories = picks.reduce((a, p) => a + p.quantity * (p.food.servesPersons || 1) * p.food.calories, 0);
  const items = picks.reduce((a, p) => a + p.quantity, 0);
  return {
    items,
    total,
    perPerson: Math.round(total / Math.max(1, persons)),
    feeds: portions,
    caloriesPerPerson: Math.round(calories / Math.max(1, persons)),
    vegetarian: picks.length > 0 && picks.every((p) => p.food.vegetarian),
  };
}

/**
 * MY MEAL - the meal the user puts together from a restaurant's menu: change quantities, set how many
 * people it is for, see the total, price per person, portions and calories, then save it.
 */
export default function MealBuilder({
  open, onClose, restaurant, picks, persons, setPersons, onAdd, onRemove, onDelete, onClear, onChoose,
}: {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  picks: MealPick[];
  persons: number;
  setPersons: (n: number) => void;
  onAdd: (f: FoodItem) => void;
  onRemove: (f: FoodItem) => void;
  onDelete: (f: FoodItem) => void;
  onClear: () => void;
  onChoose: () => void;
}) {
  const s = mealSummary(picks, persons);
  const short = s.feeds > 0 && s.feeds < persons;

  return (
    <Modal open={open} onClose={onClose} title="Your meal bucket" subtitle={`${restaurant.name} · ${restaurant.area}`}>
      {picks.length === 0 ? (
        <p className="text-sm text-charcoal/60">Your bucket is empty. Tap <span className="font-medium">Add to Meal</span> on any dish of the menu.</p>
      ) : (
        <>
          <div className="flex items-center justify-between bg-cream rounded-lg px-3 py-2 mb-3">
            <span className="text-sm text-charcoal/70 flex items-center gap-1.5"><Users className="w-4 h-4" /> Meal for</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setPersons(Math.max(1, persons - 1))} className="w-7 h-7 rounded-full border border-charcoal/15 flex items-center justify-center" aria-label="Fewer people"><Minus className="w-3.5 h-3.5" /></button>
              <span className="text-sm font-semibold w-16 text-center">{persons} {persons === 1 ? 'person' : 'people'}</span>
              <button onClick={() => setPersons(persons + 1)} className="w-7 h-7 rounded-full border border-charcoal/15 flex items-center justify-center" aria-label="More people"><Plus className="w-3.5 h-3.5" /></button>
            </div>
          </div>

          <ul className="divide-y divide-charcoal/10">
            {picks.map(({ food, quantity }) => (
              <li key={food.id} className="py-2 flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-charcoal truncate">{food.name}</p>
                  <p className="text-xs text-charcoal/50">
                    Rs. {food.price.toLocaleString()} each{food.servesPersons > 1 ? ` · serves ${food.servesPersons}` : ''} · {food.category}
                  </p>
                </div>
                <div className="flex items-center rounded-lg border border-emerald-200">
                  <button onClick={() => onRemove(food)} className="p-1.5 text-emerald-800" aria-label={`One less ${food.name}`}><Minus className="w-3.5 h-3.5" /></button>
                  <span className="text-sm font-semibold w-6 text-center">{quantity}</span>
                  <button onClick={() => onAdd(food)} className="p-1.5 text-emerald-800" aria-label={`One more ${food.name}`}><Plus className="w-3.5 h-3.5" /></button>
                </div>
                <span className="w-20 text-right text-sm font-medium">Rs. {(food.price * quantity).toLocaleString()}</span>
                <button onClick={() => onDelete(food)} className="p-1 text-charcoal/40 hover:text-red-500" aria-label={`Remove ${food.name}`}><Trash2 className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>

          <div className="mt-3 pt-3 border-t border-charcoal/15">
            <div className="flex justify-between font-semibold text-emerald-800"><span>Total ({s.items} item{s.items > 1 ? 's' : ''})</span><span>Rs. {s.total.toLocaleString()}</span></div>
            <p className="text-xs text-charcoal/60 mt-0.5">
              Rs. {s.perPerson.toLocaleString()} per person · ~{s.caloriesPerPerson} kcal each{s.vegetarian ? ' · all vegetarian' : ''}
            </p>
            {s.feeds > 0 && (
              <p className={`text-xs mt-1 ${short ? 'text-gold-600' : 'text-emerald-700'}`}>
                {short
                  ? `The main dishes feed about ${s.feeds} of ${persons} people. Add another main dish.`
                  : `The main dishes feed about ${s.feeds} ${s.feeds === 1 ? 'person' : 'people'}, enough for ${persons}.`}
              </p>
            )}
            {s.feeds === 0 && <p className="text-xs mt-1 text-gold-600">No main dish yet: add a karahi, burger, pizza, biryani ...</p>}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <button onClick={onClear} className="text-sm font-medium text-charcoal/60 border border-charcoal/15 rounded-lg py-2 hover:bg-charcoal/5">Clear</button>
            <button onClick={onClose} className="text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg py-2 hover:bg-emerald-50">Add more</button>
            <button onClick={onChoose} className="text-sm font-medium text-white bg-emerald-700 rounded-lg py-2 hover:bg-emerald-800">Choose this meal</button>
          </div>
        </>
      )}
    </Modal>
  );
}
