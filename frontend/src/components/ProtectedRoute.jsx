import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { PageLoader } from '../components/ui';
import { sanitizeReturnPath } from '../utils/sessionExpiry';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader label="Verifying session…" />;
  }

  if (!user) {
    const from = sanitizeReturnPath(`${location.pathname}${location.search}`);
    const to = from ? `/login?from=${encodeURIComponent(from)}` : '/login';
    return <Navigate to={to} replace />;
  }

  return <>{children}</>;
}
