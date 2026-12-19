import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { MealPrefill } from '../pages/user/RestaurantDetails';
import { AlertTriangle, CheckCircle2, ChevronDown, MapPin, Pencil, UtensilsCrossed } from 'lucide-react';
import { Recommendation, ScoreBreakdown as Scores } from '../types';
import { useApp } from '../context/AppContext';
import { mapsUrl } from '../utils/geo';
import { branchesOf, cityOf } from '../utils/branches';
import BranchList from './BranchList';
import Modal from './Modal';

const SCORE_ROWS: [keyof Scores, string, number, string][] = [
  ['preference', 'Preference Match', 20, 'matches the food you like'],
  ['diet', 'Diet Compatibility', 20, 'fits your diet'],
  ['budget', 'Budget Match', 15, 'fits your budget well'],
  ['health', 'Health Goal', 15, 'suits your health goal'],
  ['history', 'Eating History', 10, 'fits what you usually eat'],
  ['rating', 'Restaurant Rating', 10, 'is well rated'],
  ['distance', 'Distance', 5, 'is close to you'],
  ['variety', 'Variety', 5, 'adds variety to your meals'],
];

/** The plain-words "why this meal" paragraph, built from the meal and its scores. */
function describe(rec: Recommendation, from: string): string {
  const r = rec.restaurant;
  const where = `${r.name} in ${r.area}, ${cityOf(r)} (${r.distance} km from ${from})`;
  const strongest = SCORE_ROWS
    .map(([k, , max, words]) => ({ words, share: (rec.score[k] as number) / max }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 2)
    .map((x) => x.words);
  const why = `It scored ${Math.round(rec.score.total)}/100, mainly because it ${strongest.join(' and ')}.`;
  if (!rec.meal) return `We suggest ${rec.food.name} at ${where} for Rs. ${rec.food.price.toLocaleString()}. ${why}`;
  const m = rec.meal;
  const persons = Math.max(1, Math.round(m.total / Math.max(1, m.perPerson)));
  const lead = rec.food.dietaryTags.length ? `${rec.food.name} (${rec.food.dietaryTags.slice(0, 2).join(', ').toLowerCase()})` : rec.food.name;
  return `This meal feeds ${persons} ${persons === 1 ? 'person' : 'people'} at ${where}. Everything together costs Rs. ${m.total.toLocaleString()}, `
    + `that is Rs. ${m.perPerson.toLocaleString()} per person and ${m.budgetUsedPercent}% of your budget`
    + `${m.remainingBudget > 0 ? `, leaving Rs. ${m.remainingBudget.toLocaleString()}` : ''}. The main dish is ${lead}. ${why}`;
}

/**
 * MEAL DETAILS - opened with "Check meal" (or by tapping the meal on a card): the whole meal,
 * where the restaurant is, a written explanation of why it was chosen, and the score details.
 */
export default function ScoreBreakdown({
  rec, onClose, onChoose,
}: { rec: Recommendation | null; onClose: () => void; onChoose?: (rec: Recommendation) => void }) {
  const { userLocation, restaurants } = useApp();
  const [showScores, setShowScores] = useState(false);
  const [showBranches, setShowBranches] = useState(false);
  if (!rec) return null;
  const r = rec.restaurant;
  const branches = branchesOf(r, restaurants);
  const close = () => { setShowScores(false); setShowBranches(false); onClose(); };

  return (
    <Modal open={!!rec} onClose={close} title={r.name} subtitle={`${r.area}, ${cityOf(r)} · ${r.distance} km from ${userLocation.name}`}>
      <p className="text-xs text-charcoal/50 -mt-2 mb-3 flex items-start gap-1"><MapPin className="w-3.5 h-3.5 shrink-0 mt-px" />{r.address}</p>

      {/* the whole meal */}
      <div className="bg-cream rounded-lg p-3">
        <p className="text-[11px] uppercase tracking-wide text-charcoal/50 mb-1.5">{rec.meal ? 'The whole meal' : 'Recommended dish'}</p>
        {rec.meal ? (
          <>
            <ul className="divide-y divide-charcoal/10">
              {rec.meal.items.map((l, i) => (
                <li key={`${l.food.id}-${i}`} className="flex justify-between gap-3 py-1.5 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold">{l.quantity} ×</span> {l.food.name}
                    <span className="block text-xs text-charcoal/50">
                      Rs. {l.food.price.toLocaleString()} each
                      {l.food.servesPersons > 1 ? ` · serves ${l.food.servesPersons}` : ''}
                      {l.role ? ` · ${l.role}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium text-charcoal">Rs. {l.lineTotal.toLocaleString()}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 pt-2 border-t border-charcoal/15 flex justify-between text-sm font-semibold text-emerald-800">
              <span>Total</span><span>Rs. {rec.meal.total.toLocaleString()}</span>
            </div>
            <p className="text-xs text-charcoal/60 mt-0.5">
              Rs. {rec.meal.perPerson.toLocaleString()} per person · {rec.meal.budgetUsedPercent}% of your budget
              {rec.meal.caloriesPerPerson ? ` · ~${rec.meal.caloriesPerPerson} kcal each` : ''}
            </p>
          </>
        ) : (
          <p className="text-sm font-medium">{rec.food.name} · Rs. {rec.food.price.toLocaleString()}</p>
        )}
      </div>

      {/* why this meal */}
      <div className="mt-4 bg-emerald-50 rounded-lg p-3">
        <p className="text-xs font-semibold text-emerald-800 mb-1">Why we chose this meal</p>
        <p className="text-sm text-emerald-950 leading-relaxed">{describe(rec, userLocation.name)}</p>
        <ul className="mt-2 space-y-1">
          {rec.explanation.map((e, i) => (
            <li key={i} className="text-xs text-emerald-900 flex gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />{e}</li>
          ))}
        </ul>
      </div>
      {rec.negativeReasons.length > 0 && (
        <div className="mt-3 bg-gold-400/10 rounded-lg p-3">
          <p className="text-xs font-medium text-gold-600 mb-2">Good to know</p>
          <ul className="space-y-1">
            {rec.negativeReasons.map((e, i) => (
              <li key={i} className="text-xs text-charcoal/70 flex gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-gold-600" />{e}</li>
            ))}
          </ul>
        </div>
      )}

      {/* score details (for the curious / the examiner) */}
      <button onClick={() => setShowScores((v) => !v)} className="mt-3 w-full flex items-center justify-between text-sm font-medium text-charcoal/70 hover:text-charcoal">
        <span>Score details · <span className="text-emerald-700 font-semibold">{Math.round(rec.score.total)}/100</span></span>
        <ChevronDown className={`w-4 h-4 transition-transform ${showScores ? 'rotate-180' : ''}`} />
      </button>
      {showScores && (
        <div className="space-y-2 mt-2">
          {SCORE_ROWS.map(([k, label, max]) => {
            const val = rec.score[k] as number;
            return (
              <div key={k}>
                <div className="flex justify-between text-xs mb-0.5"><span className="text-charcoal/70">{label}</span><span className="font-medium">{Math.round(val)}/{max}</span></div>
                <div className="h-1.5 bg-charcoal/10 rounded-full overflow-hidden"><div className="h-full bg-emerald-600 rounded-full" style={{ width: `${(val / max) * 100}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}

      {branches && showBranches && (
        <div className="mt-4 border-t border-charcoal/10 pt-3">
          <p className="text-xs text-charcoal/60 mb-1">Other branches, nearest to {userLocation.name} first:</p>
          <BranchList group={branches} current={r} from={userLocation} onPick={close} />
        </div>
      )}

      {/* actions */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link to={`/restaurants/${r.id}`} onClick={close} className="flex items-center justify-center gap-1.5 text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg py-2 hover:bg-emerald-50">
          <UtensilsCrossed className="w-3.5 h-3.5" /> Open restaurant menu
        </Link>
        {branches ? (
          <button onClick={() => setShowBranches((v) => !v)} className="flex items-center justify-center gap-1.5 text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg py-2 hover:bg-emerald-50">
            <MapPin className="w-3.5 h-3.5" /> {showBranches ? 'Hide branches' : 'Branches'}
          </button>
        ) : (
          <a href={mapsUrl(r)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg py-2 hover:bg-emerald-50">
            <MapPin className="w-3.5 h-3.5" /> Open location
          </a>
        )}
        {rec.meal && (
          <Link
            to={`/restaurants/${r.id}`}
            state={{
              meal: rec.meal.items.map((l) => ({ foodId: l.food.id, quantity: l.quantity })),
              persons: Math.max(1, Math.round(rec.meal.total / Math.max(1, rec.meal.perPerson))),
            } satisfies MealPrefill}
            onClick={close}
            className="col-span-2 flex items-center justify-center gap-1.5 text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg py-2 hover:bg-emerald-50"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit this meal (add or remove dishes)
          </Link>
        )}
        {onChoose && (
          <button onClick={() => { onChoose(rec); close(); }} className="col-span-2 text-sm font-medium text-white bg-emerald-700 rounded-lg py-2.5 hover:bg-emerald-800">
            Choose this meal
          </button>
        )}
      </div>
    </Modal>
  );
}
