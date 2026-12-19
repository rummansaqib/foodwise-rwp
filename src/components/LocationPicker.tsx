import { useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';
import { AREA_PRESETS } from '../utils/geo';

/** Pop-up where the user says where they are: pick an area of the city, or use the device's GPS. Distances in the whole app follow this choice. */
export default function LocationPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { userLocation, setUserLocation, showToast } = useApp();
  const [busy, setBusy] = useState(false);

  const useGps = () => {
    if (!navigator.geolocation) { showToast('Your browser cannot share its location. Pick an area instead.', 'error'); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        setUserLocation({ name: 'My current location', lat: pos.coords.latitude, lng: pos.coords.longitude, source: 'gps' });
        showToast('Location set. Distances now start from where you are.', 'success');
        onClose();
      },
      () => { setBusy(false); showToast('Location permission was denied. Pick an area instead.', 'error'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <Modal open={open} onClose={onClose} title="Where are you?" subtitle="Restaurants are sorted and filtered by distance from this place.">
      <button onClick={useGps} disabled={busy}
        className="w-full flex items-center justify-center gap-2 bg-emerald-700 text-white font-medium py-2.5 rounded-lg hover:bg-emerald-800 disabled:opacity-60">
        <LocateFixed className="w-4 h-4" /> {busy ? 'Finding you...' : 'Use my current location'}
      </button>
      <p className="text-xs text-charcoal/50 mt-4 mb-2">Or choose an area</p>
      <div className="flex flex-wrap gap-1.5">
        {AREA_PRESETS.map((a) => {
          const on = userLocation.source === 'preset' && userLocation.name === a.name;
          return (
            <button key={a.name} onClick={() => { setUserLocation(a); onClose(); }}
              className={`text-xs px-2.5 py-1.5 rounded-full border ${on ? 'bg-emerald-700 text-white border-emerald-700' : 'border-charcoal/15 text-charcoal/70 hover:border-emerald-500'}`}>
              {a.name}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-charcoal/45 mt-4 flex items-center gap-1"><MapPin className="w-3 h-3" /> Now: {userLocation.name}</p>
    </Modal>
  );
}
