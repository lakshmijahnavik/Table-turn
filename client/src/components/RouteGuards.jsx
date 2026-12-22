import { Navigate, Outlet } from 'react-router';
import { useCurrentUser } from '../hooks/useAuth';

// These only control what the browser SHOWS. Real security is on the server.
// Pass `roles` to allow only some roles, e.g. <ProtectedRoute roles={['owner']} />
export function ProtectedRoute({ roles }) {
  const { data: user, isPending, isError } = useCurrentUser();
  if (isPending) return <p className="text-stone-500">Loading...</p>;
  if (isError) return <p className="text-red-700">Cannot reach the server. Is the backend running?</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export function GuestOnly() {
  const { data: user, isPending } = useCurrentUser();
  if (isPending) return <p className="text-stone-500">Loading...</p>;
  return user ? <Navigate to="/dashboard" replace /> : <Outlet />;
}
