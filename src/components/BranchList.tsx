import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Navigation, Store } from 'lucide-react';
import { Restaurant } from '../types';
import { BranchGroup } from '../utils/branches';
import { directionsUrl, mapsUrl, UserLocation } from '../utils/geo';

/**
 * Branches of a franchise, nearest to the user first. Each row can open the branch page
 * (`linkToBranch`) and/or its location in Google Maps.
 */
export default function BranchList({
  group, current, from, linkToBranch = true, onPick,
}: {
  group: BranchGroup;
  current?: Restaurant;
  from: UserLocation;
  linkToBranch?: boolean;
  onPick?: (r: Restaurant) => void;
}) {
  // Rawalpindi branches first; Islamabad ones on request (or straight away if the chain has none in Rawalpindi)
  const [showIsb, setShowIsb] = useState(group.rawalpindi.length === 0);
  const base = showIsb ? [...group.rawalpindi, ...group.islamabad] : [...group.rawalpindi];
  if (current && !base.some((b) => b.id === current.id)) base.push(current); // the branch being viewed is always listed
  const list = base.sort((a, b) => a.distance - b.distance);

  return (
    <div>
      <ul className="divide-y divide-charcoal/5">
        {list.map((b, i) => {
          const isCurrent = current?.id === b.id;
          const label = (
            <>
              <p className="text-sm font-medium text-charcoal truncate flex items-center gap-1.5">
                {b.area}{b.city && b.city !== 'Rawalpindi' ? `, ${b.city}` : ''}
                {i === 0 && <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 bg-emerald-50 rounded px-1.5 py-0.5">Nearest</span>}
                {isCurrent && <span className="text-[10px] font-semibold uppercase tracking-wide text-charcoal/60 bg-cream rounded px-1.5 py-0.5">Viewing</span>}
              </p>
              <p className="text-xs text-charcoal/50 truncate">{b.address}</p>
            </>
          );
          return (
            <li key={b.id} className={`flex items-center gap-3 py-2.5 ${isCurrent ? 'bg-emerald-50/40 -mx-2 px-2 rounded-lg' : ''}`}>
              <span className="w-12 shrink-0 text-xs font-semibold text-emerald-800 text-right">{b.distance} km</span>
              {linkToBranch && !isCurrent ? (
                <Link to={`/restaurants/${b.id}`} onClick={() => onPick?.(b)} className="min-w-0 flex-1 hover:underline">{label}</Link>
              ) : (
                <div className="min-w-0 flex-1">{label}</div>
              )}
              <a href={mapsUrl(b)} target="_blank" rel="noopener noreferrer" aria-label={`Open location of ${b.name}, ${b.area}`}
                className="shrink-0 flex items-center gap-1 text-xs font-medium text-emerald-700 border border-emerald-200 rounded-lg px-2.5 py-1.5 hover:bg-emerald-50">
                <MapPin className="w-3.5 h-3.5" /> Location
              </a>
              <a href={directionsUrl(b, from)} target="_blank" rel="noopener noreferrer" aria-label={`Directions to ${b.name}, ${b.area}`}
                className="shrink-0 hidden sm:flex items-center text-emerald-700 border border-emerald-200 rounded-lg p-1.5 hover:bg-emerald-50">
                <Navigation className="w-3.5 h-3.5" />
              </a>
            </li>
          );
        })}
      </ul>
      {group.islamabad.length > 0 && group.rawalpindi.length > 0 && (
        <button onClick={() => setShowIsb((v) => !v)} className="mt-2 text-xs font-medium text-emerald-700 hover:underline flex items-center gap-1">
          <Store className="w-3.5 h-3.5" />
          {showIsb ? 'Show Rawalpindi branches only' : `Also show the ${group.islamabad.length} branch${group.islamabad.length > 1 ? 'es' : ''} in Islamabad`}
        </button>
      )}
    </div>
  );
}
