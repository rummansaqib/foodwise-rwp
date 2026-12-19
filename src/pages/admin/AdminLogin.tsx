import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';

/**
 * ADMIN LOGIN (route /admin-login). Uses the same /auth/login endpoint as normal users;
 * the server marks administrator accounts with `is_admin`. A normal account is refused here,
 * and every /admin/* API call is checked again on the server (403 for non-admins).
 */
export default function AdminLogin() {
  const { login, logout, backendAvailable, authUser, isAdmin, setRole } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await login(email, password);
    setBusy(false);
    if (!res.ok) { setError(res.error || 'Login failed.'); return; }
    if (!res.isAdmin) {
      logout();
      setError('This account is not an administrator. Use the normal Log in page.');
      return;
    }
    navigate('/admin');
  };

  const input = 'w-full border border-charcoal/15 rounded-lg px-3 py-2 text-sm';
  return (
    <div className="min-h-screen bg-cream flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white rounded-xl2 shadow-soft border border-charcoal/5 p-6">
        <div className="flex items-center gap-2 mb-1">
          <Leaf className="w-5 h-5 text-emerald-700" />
          <span className="font-display font-semibold text-charcoal">FoodWise Admin</span>
        </div>
        <p className="text-sm text-charcoal/50 mb-5 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4" /> Administrator login</p>
        {!backendAvailable && <p className="mb-4 text-xs rounded-lg bg-amber-50 text-amber-800 p-3">The FoodWise server is not running, so administrator login is unavailable.</p>}
        {isAdmin ? (
          <>
            <p className="text-sm text-charcoal mb-3">Signed in as {authUser?.email}.</p>
            <button onClick={() => { setRole('admin'); navigate('/admin'); }} className="w-full bg-charcoal text-white rounded-lg py-2.5 text-sm font-medium">Open admin panel</button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="text-xs font-medium text-charcoal/60 block mb-1">Admin email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={input} />
            </div>
            <div>
              <label className="text-xs font-medium text-charcoal/60 block mb-1">Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required className={input} />
            </div>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button disabled={busy} className="w-full bg-charcoal disabled:opacity-50 text-white font-medium py-2.5 rounded-lg">{busy ? 'Please wait...' : 'Log in as administrator'}</button>
            <p className="text-xs text-charcoal/40">Demo admin: admin@foodwise.pk / admin12345</p>
          </form>
        )}
        <Link to="/" className="block text-center text-xs text-charcoal/50 underline mt-5">Back to FoodWise</Link>
      </div>
    </div>
  );
}
