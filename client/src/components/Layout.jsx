import { Link, Outlet } from 'react-router';
import { useCurrentUser, useLogout } from '../hooks/useAuth';

export default function Layout() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();

  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="text-lg font-semibold">
            Table<span className="text-orange-700">Turn</span>
          </Link>
          {user ? (
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <Link to="/restaurants" className="hover:text-orange-700">Restaurants</Link>
              {user.role === 'customer' && (
                <>
                  <Link to="/bookings" className="hover:text-orange-700">My bookings</Link>
                  <Link to="/queue" className="hover:text-orange-700">My queue</Link>
                </>
              )}
              <Link to="/dashboard" className="hover:text-orange-700">Dashboard</Link>
              <button onClick={logout} className="cursor-pointer rounded-md border border-stone-300 px-3 py-1.5 hover:bg-stone-100">
                Log out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-4 text-sm">
              <Link to="/restaurants" className="hover:text-orange-700">Restaurants</Link>
              <Link to="/login" className="hover:text-orange-700">Log in</Link>
              <Link to="/register" className="rounded-md bg-orange-700 px-3 py-1.5 text-white hover:bg-orange-800">
                Sign up
              </Link>
            </div>
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10">
        <Outlet />
      </main>
    </div>
  );
}
