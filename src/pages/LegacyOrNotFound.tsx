import { Navigate, useLocation } from "react-router-dom";
import { legacyRedirect } from "@/lib/legacyRedirects";
import NotFound from "./NotFound";

/** Catch-all route: forward old-site addresses, otherwise show the 404 page. */
const LegacyOrNotFound = () => {
  const { pathname, search } = useLocation();
  const to = legacyRedirect(pathname, search);
  return to ? <Navigate to={to} replace /> : <NotFound />;
};

export default LegacyOrNotFound;
