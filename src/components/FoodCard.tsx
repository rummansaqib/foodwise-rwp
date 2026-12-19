import { CheckCircle2, AlertTriangle, XCircle, Flame, Minus, Plus } from 'lucide-react';
import { itemSpiceLevels } from '../ai/filters';
import { FoodItem, UserProfile } from '../types';
import { checkDietCompatibility } from '../ai/dietEngine';
import Badge from './Badge';

const STATUS_ICON = { compatible: CheckCircle2, warning: AlertTriangle, incompatible: XCircle };
const STATUS_COLOR = { compatible: 'text-emerald-600', warning: 'text-gold-600', incompatible: 'text-red-500' };

/**
 * One dish of a menu: price, nutrition and a diet-compatibility badge for the user's profile.
 * With `onAdd` it can be added to the user's own meal; once added (`quantity` > 0) it shows - / + buttons.
 */
export default function FoodCard({
  food, profile, onAdd, quantity = 0, onRemove,
}: { food: FoodItem; profile?: UserProfile; onAdd?: (food: FoodItem) => void; quantity?: number; onRemove?: (food: FoodItem) => void }) {
  const compat = profile ? checkDietCompatibility(food, profile.diet) : null;
  const StatusIcon = compat ? STATUS_ICON[compat.status] : null;

  return (
    <div className="flex gap-3 bg-white rounded-xl border border-charcoal/5 shadow-soft p-3">
      <img src={food.image} alt={food.name} className="w-20 h-20 rounded-lg object-cover shrink-0" loading="lazy" />
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium text-charcoal truncate">{food.name}</p>
            <p className="text-xs text-charcoal/50 line-clamp-2">{food.description}</p>
          </div>
          {food.popular && <Badge tone="gold">Popular</Badge>}
        </div>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <span className="font-semibold text-charcoal text-sm">Rs. {food.price.toLocaleString()}</span>
          {compat && StatusIcon && (
            <span className={`text-xs flex items-center gap-1 ${STATUS_COLOR[compat.status]}`}>
              <StatusIcon className="w-3.5 h-3.5" />
              {compat.status === 'compatible' ? 'Compatible' : compat.status === 'warning' ? 'Check preference' : 'Not compatible'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 text-red-600 px-2 py-0.5 font-medium">
            <Flame className="w-3 h-3" /> {itemSpiceLevels(food).join(' / ')}
          </span>
          {food.dietaryTags.map((t) => (
            <span key={t} className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 font-medium">{t}</span>
          ))}
        </div>
        {onAdd && (quantity > 0 && onRemove ? (
          <div className="mt-2 inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50" aria-label={`${quantity} in your meal`}>
            <button onClick={() => onRemove(food)} className="p-1.5 text-emerald-800 hover:bg-emerald-100 rounded-l-lg" aria-label={`One less ${food.name}`}><Minus className="w-3.5 h-3.5" /></button>
            <span className="text-xs font-semibold text-emerald-900 min-w-[4.5rem] text-center">{quantity} in meal</span>
            <button onClick={() => onAdd(food)} className="p-1.5 text-emerald-800 hover:bg-emerald-100 rounded-r-lg" aria-label={`One more ${food.name}`}><Plus className="w-3.5 h-3.5" /></button>
          </div>
        ) : (
          <button
            onClick={() => onAdd(food)}
            className="mt-2 text-xs font-medium text-emerald-700 border border-emerald-200 rounded-lg px-3 py-1.5 hover:bg-emerald-50 transition-colors"
          >
            Add to Meal
          </button>
        ))}
      </div>
    </div>
  );
}
