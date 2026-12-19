import { useEffect, useState } from 'react';
import { adminUsers } from '../../data/demoUsers';
import { api } from '../../services/apiClient';
import { useApp } from '../../context/AppContext';
import Badge from '../../components/Badge';

interface Row { id: string | number; name: string; email?: string; isAdmin?: boolean; goal: string; favoriteCuisine: string; mealsThisWeek: number; lastActive: string }

/** ADMIN > USERS - registered accounts with their activity. */
export default function UsersAdmin() {
  const { isAdmin } = useApp();
  const [rows, setRows] = useState<Row[]>(adminUsers as Row[]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAdmin) { setRows(adminUsers as Row[]); return; }
    api.adminUsers()
      .then((list) => setRows(list.map((u: any) => ({
        id: u.id, name: u.name, email: u.email, isAdmin: u.is_admin, goal: u.goal,
        favoriteCuisine: u.favorite_cuisine, mealsThisWeek: u.meals_this_week, lastActive: u.last_active,
      }))))
      .catch((e: Error) => setError(e.message));
  }, [isAdmin]);

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto pb-20 md:pb-8">
      <h1 className="font-display text-2xl font-bold text-charcoal mb-1">Users</h1>
      <p className="text-charcoal/50 text-sm mb-6">
        {isAdmin ? 'Registered accounts from the database.' : 'Sample users (offline). Log in as administrator to see real registered users.'}
      </p>
      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      <div className="bg-white rounded-xl border border-charcoal/5 shadow-soft overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-charcoal/50 border-b border-charcoal/10">
              <th className="p-3">User ID</th><th className="p-3">Name</th>{isAdmin && <th className="p-3">Email</th>}<th className="p-3">Goal</th><th className="p-3">Favorite Cuisine</th><th className="p-3">Meals This Week</th><th className="p-3">Last Active</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-charcoal/5">
                <td className="p-3 text-charcoal/50">{u.id}</td>
                <td className="p-3 font-medium text-charcoal">{u.name} {u.isAdmin && <Badge tone="gold">admin</Badge>}</td>
                {isAdmin && <td className="p-3 text-charcoal/60">{u.email}</td>}
                <td className="p-3 text-charcoal/60">{u.goal}</td>
                <td className="p-3 text-charcoal/60">{u.favoriteCuisine}</td>
                <td className="p-3 text-charcoal/60">{u.mealsThisWeek}</td>
                <td className="p-3 text-charcoal/60">{u.lastActive}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
