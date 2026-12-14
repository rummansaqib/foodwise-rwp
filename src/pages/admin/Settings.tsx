import { Info } from 'lucide-react';

/** ADMIN SETTINGS - explains how this demo works (there is no server and no login). */
export default function Settings() {
  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto pb-20 md:pb-8">
      <h1 className="font-display text-2xl font-bold text-charcoal mb-6">Settings</h1>

      <div className="bg-white rounded-xl border border-charcoal/5 shadow-soft p-5 space-y-4">
        <div>
          <p className="text-sm font-medium text-charcoal">Prototype Demo Mode</p>
          <div className="mt-2 flex items-start gap-2 text-sm rounded-lg p-3 bg-charcoal/5 text-charcoal/70">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              FoodWise runs completely in the browser: there is no server and no login. Use the User / Admin
              buttons to switch between the two views. Restaurants and menus are a fixed demo dataset; changes
              made here are saved only in this browser (use Data Management to reset them).
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
