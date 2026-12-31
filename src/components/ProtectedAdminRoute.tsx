import { useRef } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { LuLoaderCircle as Loader2 } from "react-icons/lu";
import { useAuth } from "@/context/AuthContext";
import { ADMIN_LOGIN_PATH } from "@/lib/adminLoginPath";
import NotFound from "@/pages/NotFound";
import { needsPasswordChange } from "@/lib/forcedPassword";
import { isKioskSession } from "@/lib/cbtKiosk";

/**
 * Guards admin/staff/centre-staff routes (everything under /admin/*).
 *
 * Behaviour:
 * - Not signed in → 404, so these URLs do not reveal the sign-in page. A staff
 *   member who signs out (or expires) in this tab is sent back to sign in.
 *   Without a configured slug, everyone signed out is redirected to /admin/login.
 * - Signed in but not staff/center_admin → redirect to the user's correct portal home.
 * - Signed in as staff or center_admin → render the route (AdminLayout's nav
 *   filters what a center_admin actually sees; RLS bounds what they can do).
 *
 * The role check is verified server-side via the `has_role` RPC, so a non-staff
 * user cannot grant themselves admin access by editing local state or URLs.
 */
const ProtectedAdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { session, user, role, isStaff, isCenterAdmin, roleReady, loading } = useAuth();
  const location = useLocation();
  const hadSession = useRef(false);
  if (session) hadSession.current = true;

  if (loading || (session && !roleReady)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    if (ADMIN_LOGIN_PATH !== "/admin/login" && !hadSession.current) return <NotFound />;
    return <Navigate to={ADMIN_LOGIN_PATH} state={{ from: location }} replace />;
  }

  if (needsPasswordChange(user, isKioskSession())) {
    return <Navigate to="/auth/change-password" replace />;
  }

  if (!isStaff && !isCenterAdmin) {
    // Neither staff nor centre admin: bounce to their correct portal home.
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export default ProtectedAdminRoute;
