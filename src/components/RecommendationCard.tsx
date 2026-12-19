import { useState } from 'react';
import { CheckCircle2, ChevronRight, Heart, MapPin, UtensilsCrossed } from 'lucide-react';
import { mapsUrl } from '../utils/geo';
import { branchesOf, branchHeadline, cityOf } from '../utils/branches';
import BranchList from './BranchList';
import Modal from './Modal';
import { Link } from 'react-router-dom';
import { Recommendation } from '../types';
import RatingStars from './RatingStars';
import ScoreRing from './ScoreRing';
import Badge from './Badge';
import { useApp } from '../context/AppContext';

/**
 * One recommended restaurant in the Find Food results: where it is, the planned meal, total price,
 * score ring and reasons. "Check meal" (or tapping the meal) opens the whole meal with the
 * explanation; "Open menu" goes to the restaurant page.
 */
export default function RecommendationCard({
  rec, onDetails,
}: { rec: Recommendation; onDetails: (rec: Recommendation) => void }) {
  const { isFavorite, toggleFavorite, restaurants, userLocation } = useApp();
  const fav = isFavorite({ restaurantId: rec.restaurant.id });
  const [branchesOpen, setBranchesOpen] = useState(false);
  // A franchise: the Map button lists its branches (nearest first); a single place opens its location directly
  const branches = branchesOf(rec.restaurant, restaurants);
  const mapBtn = 'flex items-center justify-center gap-1 text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg px-3 py-2 hover:bg-emerald-50 transition-colors';

  return (
    <div className="bg-white rounded-xl2 shadow-soft hover:shadow-lift transition-shadow duration-200 overflow-hidden border border-charcoal/5">
      <div className="relative h-36">
        <img src={rec.restaurant.image} alt={rec.restaurant.name} className="w-full h-full object-cover" loading="lazy" />
        <button
          onClick={() => toggleFavorite({ restaurantId: rec.restaurant.id })}
          aria-label={fav ? 'Remove from favorites' : 'Add to favorites'}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center"
        >
          <Heart className={`w-4 h-4 ${fav ? 'fill-red-500 text-red-500' : 'text-charcoal/50'}`} />
        </button>
        {rec.tags.length > 0 && (
          <div className="absolute bottom-3 left-3 flex gap-1.5 flex-wrap">
            {rec.tags.map((t) => <Badge key={t} tone="gold">{t}</Badge>)}
          </div>
        )}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-charcoal truncate">{rec.restaurant.name}</h3>
            <div className="flex items-center gap-3 text-xs text-charcoal/60 mt-0.5">
              <RatingStars value={rec.restaurant.rating} />
            </div>
            <p className="flex items-center gap-1 text-xs text-charcoal/70 mt-1 min-w-0">
              <MapPin className="w-3 h-3 shrink-0 text-emerald-700" />
              <span className="truncate">
                <span className="font-medium">{rec.restaurant.area}</span>, {cityOf(rec.restaurant)}
                {' · '}<span className="font-semibold text-emerald-800">{rec.restaurant.distance} km</span> from {userLocation.name}
              </span>
            </p>
          </div>
          <ScoreRing value={rec.score.total} />
        </div>

        <button onClick={() => onDetails(rec)} className="mt-3 w-full text-left bg-cream rounded-lg p-3 hover:ring-1 hover:ring-emerald-200 transition" aria-label={`Check the whole meal at ${rec.restaurant.name}`}>
          <p className="text-[11px] uppercase tracking-wide text-charcoal/50 flex items-center justify-between">
            {rec.meal ? 'Your meal' : 'Recommended pick'}
            <span className="normal-case tracking-normal text-emerald-700 flex items-center">Tap to see the whole meal <ChevronRight className="w-3 h-3" /></span>
          </p>
          {rec.meal ? (
            <ul className="mt-1 space-y-0.5">
              {rec.meal.items.map((l, i) => (
                <li key={`${l.food.id}-${i}`} className="flex justify-between gap-2 text-xs text-charcoal">
                  <span className="min-w-0">
                    <span className="font-semibold">{l.quantity} ×</span> {l.food.name}
                    {l.food.servesPersons > 1 && (
                      <span className="text-charcoal/50"> (serves {l.food.servesPersons})</span>
                    )}
                  </span>
                  <span className="shrink-0 text-charcoal/70">Rs. {l.lineTotal.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="text-sm font-medium text-charcoal">{rec.food.name}</p>
              <p className="text-xs text-charcoal/50">Rs. {rec.food.price.toLocaleString()}</p>
            </>
          )}
        </button>

        <ul className="mt-3 space-y-1">
          {rec.explanation.slice(0, 3).map((e, i) => (
            <li key={i} className="text-xs text-charcoal/70 flex gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />{e}
            </li>
          ))}
        </ul>

        {rec.meal && (
          <div className="mt-3 flex items-center justify-between text-xs bg-emerald-50 rounded-lg px-3 py-2">
            <span className="text-emerald-800">
              Total · Rs. {rec.meal.perPerson.toLocaleString()} per person
              {rec.meal.caloriesPerPerson ? ` · ~${rec.meal.caloriesPerPerson} kcal each` : ''}
            </span>
            <span className="font-semibold text-emerald-800">
              Rs. {rec.meal.total.toLocaleString()} ({rec.meal.budgetUsedPercent}%)
            </span>
          </div>
        )}

        <div className="mt-3 flex gap-2">
          <Link
            to={`/restaurants/${rec.restaurant.id}`}
            className="flex-1 flex items-center justify-center gap-1 text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg py-2 hover:bg-emerald-50 transition-colors"
          >
            <UtensilsCrossed className="w-3.5 h-3.5" /> Open menu
          </Link>
          {branches ? (
            <button onClick={() => setBranchesOpen(true)} className={mapBtn} aria-label={`Branches of ${branches.brand}`}>
              <MapPin className="w-3.5 h-3.5" /> Branches
            </button>
          ) : (
            <a href={mapsUrl(rec.restaurant)} target="_blank" rel="noopener noreferrer" className={mapBtn} aria-label={`Show ${rec.restaurant.name} on map`}>
              <MapPin className="w-3.5 h-3.5" /> Location
            </a>
          )}
          <button
            onClick={() => onDetails(rec)}
            className="flex-1 text-sm font-medium text-white bg-emerald-700 rounded-lg py-2 hover:bg-emerald-800 transition-colors"
          >
            Check meal
          </button>
        </div>
      </div>
      {branches && (
        <Modal
          open={branchesOpen}
          onClose={() => setBranchesOpen(false)}
          title={branchHeadline(branches)}
          subtitle={`Nearest to ${userLocation.name} first. This meal was planned at the ${rec.restaurant.area} branch. Pick any branch to open its location.`}
        >
          <BranchList group={branches} current={rec.restaurant} from={userLocation} onPick={() => setBranchesOpen(false)} />
        </Modal>
      )}
    </div>
  );
}
