import { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="bg-ivory-page py-24">
        <div className="mx-auto max-w-[520px] border border-hairline bg-ivory px-8 py-12 text-center">
          <p className="vasanthi-eyebrow">VERIFYING SESSION</p>
          <p className="mt-3 font-serif text-[28px] text-ink">
            Preparing your La Vastraa space…
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/sign-in?next=${encodeURIComponent(next)}`}
        replace
      />
    );
  }

  if (requireAdmin && user.role !== 'ADMIN') {
    return (
      <main className="bg-ivory-page py-20">
        <div className="mx-auto max-w-[640px] border border-hairline bg-ivory px-8 py-14 text-center">
          <p className="vasanthi-eyebrow">403 · ACCESS RESTRICTED</p>
          <h1 className="mt-3 font-serif text-[38px] font-normal text-ink">
            Administrator privileges required
          </h1>
          <p className="mx-auto mt-3 max-w-[460px] text-[14px] leading-relaxed text-muted">
            Your account ({user.email}) is signed in as a customer and cannot
            access the La Vastraa Admin Console.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link to="/account" className="vasanthi-btn-primary">
              GO TO MY ACCOUNT
            </Link>
            <Link to="/" className="vasanthi-btn-outline">
              RETURN TO STORE
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
