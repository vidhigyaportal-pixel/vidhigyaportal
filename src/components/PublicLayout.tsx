import { LEGAL_NAME } from "@/lib/brand";
import { SHOW_BOOST } from "@/lib/features";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useState } from "react";
import { LuMenu as Menu, LuX as X, LuPhone as Phone, LuMapPin as MapPin, LuMail as Mail, LuChevronDown as ChevronDown } from "react-icons/lu";
import VidhigyaLogo from "@/components/vidhigya/VidhigyaLogo";
import VidhigyaButton from "@/components/vidhigya/VidhigyaButton";
import { useAppStore } from "@/store/useAppStore";
import { trackQuickAccessClick } from "@/lib/metaPixel";

type NavItem =
  | { label: string; path: string; id: string; section: string; logo?: string }
  | { label: string; path: string; id: string; section: string; children: { label: string; path: string }[] };

const aboutChildren = [
  { label: "About Vidhigya", path: "/about" },
  { label: "Vidhigya Alumni Network", path: "/alumni" },
];

const galleriesChildren = [
  { label: "Image Gallery", path: "/gallery/images" },
  { label: "Video Gallery", path: "/gallery/videos" },
  { label: "Achievement Gallery", path: "/gallery/achievements" },
];

// Stable `id`/`section` values are relied on by Meta Pixel click tracking
// (see trackQuickAccessClick) and must not change across builds/deploys.
const navItems: NavItem[] = [
  { label: "Home", path: "/", id: "nav-home", section: "home" },
  { label: "About", path: "/about", id: "nav-about", section: "about", children: aboutChildren },
  { label: "Courses", path: "/courses", id: "nav-courses", section: "courses" },
  { label: "Test Series", path: "/test-series", id: "nav-test-series", section: "test_series" },
  { label: "Centres", path: "/centres", id: "nav-centres", section: "centres" },
  { label: "Galleries", path: "/gallery/images", id: "nav-galleries", section: "galleries", children: galleriesChildren },
  ...(SHOW_BOOST ? [{ label: "BOOST", path: "/boost", id: "nav-boost", section: "boost" as const }] : []),
  { label: "E-Store", path: "/e-store", id: "nav-e-store", section: "e_store" },
  { label: "Career", path: "/career", id: "nav-career", section: "career" },
  { label: "Contact", path: "/contact", id: "nav-contact", section: "contact" },
];


const PublicLayout = () => {
  const location = useLocation();
  const { user } = useAppStore();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Utility bar */}
      <div className="hidden md:block bg-vidhigya-purple text-white text-xs">
        <div className="container mx-auto flex items-center justify-between px-4 py-1.5">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3 w-3 text-vidhigya-orange" /> Admissions: +91 90397 99000
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/centres" className="hover:text-vidhigya-orange">
              Find a Centre
            </Link>
            <Link to="/login" className="hover:text-vidhigya-orange font-semibold">
              Student Login
            </Link>
          </div>
        </div>
      </div>

      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-border bg-white/95 backdrop-blur-md shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center shrink-0">
            <VidhigyaLogo className="h-10 md:h-12 w-auto" />
          </Link>

          <div className="hidden md:flex items-center gap-3 lg:gap-5">
            {navItems.map((item) => {
              const active = item.path === "/" ? location.pathname === "/" : location.pathname.startsWith(item.path);
              if ("children" in item) {
                return (
                  <div key={item.path} className="relative group">
                    <Link
                      id={item.id}
                      to={item.path}
                      onClick={() => trackQuickAccessClick(item.section)}
                      className={`inline-flex items-center gap-1 text-sm font-semibold transition-colors ${active ? "text-vidhigya-purple" : "text-vidhigya-ink hover:text-vidhigya-purple"}`}
                    >
                      {item.label}
                      <ChevronDown className="h-3.5 w-3.5 transition-transform group-hover:rotate-180" />
                    </Link>
                    <div className="invisible opacity-0 translate-y-1 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150 absolute left-1/2 -translate-x-1/2 top-full pt-3 z-50">
                      <div className="w-64 rounded-xl border border-border bg-white shadow-xl py-2">
                        {item.children.map((c) => (
                          <Link
                            key={c.path}
                            to={c.path}
                            className="block px-4 py-2.5 text-sm font-medium text-vidhigya-ink hover:bg-vidhigya-purple-light/40 hover:text-vidhigya-purple transition-colors"
                          >
                            {c.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              }
              if ("logo" in item && item.logo) {
                return (
                  <Link
                    key={item.path}
                    id={item.id}
                    to={item.path}
                    onClick={() => trackQuickAccessClick(item.section)}
                    aria-label={item.label}
                    className="inline-flex items-center hover:scale-105 transition-transform"
                  >
                    <img src={item.logo} alt={item.label} className="h-10 lg:h-11 w-auto drop-shadow-sm" />
                  </Link>
                );
              }
              return (
                <Link
                  key={item.path}
                  id={item.id}
                  to={item.path}
                  onClick={() => trackQuickAccessClick(item.section)}
                  className={`text-sm font-semibold transition-colors ${active ? "text-vidhigya-purple" : "text-vidhigya-ink hover:text-vidhigya-purple"}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-2">
            {user ? (
              <Link to="/dashboard">
                <VidhigyaButton variant="primary" className="py-2 text-sm">
                  Dashboard
                </VidhigyaButton>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <VidhigyaButton variant="outline" className="py-2 text-sm">
                    Login
                  </VidhigyaButton>
                </Link>
                <Link to="/contact">
                  <VidhigyaButton variant="cta" className="py-2 text-sm">
                    Enquire
                  </VidhigyaButton>
                </Link>
              </>
            )}
          </div>

          <button onClick={() => setOpen(true)} className="md:hidden p-2 text-vidhigya-purple" aria-label="Open menu">
            <Menu className="h-6 w-6" />
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div className="fixed inset-0 z-[60] md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-80 max-w-[85vw] bg-vidhigya-purple text-white p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-8">
              <VidhigyaLogo className="h-9 w-auto" variant="white" />
              <button onClick={() => setOpen(false)} aria-label="Close" className="p-1">
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <div key={item.path}>
                  <Link
                    id={`${item.id}-mobile`}
                    to={item.path}
                    onClick={() => {
                      trackQuickAccessClick(item.section);
                      setOpen(false);
                    }}
                    className="block rounded-lg px-3 py-3 text-base font-semibold text-white/90 hover:bg-white/10"
                  >
                    {item.label}
                  </Link>
                  {"children" in item && (
                    <div className="ml-3 pl-3 border-l border-white/15 flex flex-col">
                      {item.children.map((c) => (
                        <Link
                          key={c.path}
                          to={c.path}
                          onClick={() => setOpen(false)}
                          className="block rounded-md px-3 py-2 text-sm text-white/75 hover:text-vidhigya-orange hover:bg-white/5"
                        >
                          {c.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-col gap-3">
              {user ? (
                <Link to="/dashboard" onClick={() => setOpen(false)}>
                  <VidhigyaButton variant="cta" className="w-full">
                    My Dashboard
                  </VidhigyaButton>
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setOpen(false)}>
                    <VidhigyaButton variant="ghost-white" className="w-full">
                      Login
                    </VidhigyaButton>
                  </Link>
                  <Link to="/contact" onClick={() => setOpen(false)}>
                    <VidhigyaButton variant="cta" className="w-full">
                      Enquire Now
                    </VidhigyaButton>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-vidhigya-purple text-white">
        <div className="container mx-auto px-4 py-14">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <VidhigyaLogo className="h-12 w-auto mb-4" variant="white" />
              <p className="mt-4 text-sm text-white/70 leading-relaxed">
                Courses, study materials and practice tests.
              </p>
            </div>

            <div>
              <h4 className="text-sm font-bold mb-4 uppercase tracking-wide">Company</h4>
              <div className="space-y-2 text-sm">
                <Link to="/about" className="block text-white/75 hover:text-vidhigya-orange">
                  About Us
                </Link>
                <Link to="/career" className="block text-white/75 hover:text-vidhigya-orange">
                  Careers
                </Link>
                <Link to="/blog" className="block text-white/75 hover:text-vidhigya-orange">
                  Blogs
                </Link>
                <Link to="/contact" className="block text-white/75 hover:text-vidhigya-orange">
                  Contact
                </Link>
                <Link to="/centres" className="block text-white/75 hover:text-vidhigya-orange">
                  Offline Centres
                </Link>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold mb-4 uppercase tracking-wide">Quick Links</h4>
              <div className="space-y-2 text-sm">
                <Link to="/alumni" className="block text-white/75 hover:text-vidhigya-orange">
                  Vidhigya Alumni Network
                </Link>
                <Link to="/achievements" className="block text-white/75 hover:text-vidhigya-orange">
                  Achievements
                </Link>
                <Link to="/disclaimer" className="block text-white/75 hover:text-vidhigya-orange">
                  Disclaimer
                </Link>
                <Link to="/terms" className="block text-white/75 hover:text-vidhigya-orange">
                  Terms &amp; Conditions
                </Link>
                <Link to="/privacy" className="block text-white/75 hover:text-vidhigya-orange">
                  Privacy Policy
                </Link>
                <Link to="/refund-policy" className="block text-white/75 hover:text-vidhigya-orange">
                  Refund Policy
                </Link>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold mb-4 uppercase tracking-wide">Reach Us</h4>
              <div className="space-y-3 text-sm text-white/80">
                <div className="flex gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-vidhigya-orange" />
                  <span>Tulsi Tower, Geeta Bhawan Sq., A.B. Road, Indore (M.P.)</span>
                </div>
                <div className="flex gap-2">
                  <Phone className="h-4 w-4 mt-0.5 shrink-0 text-vidhigya-orange" />
                  <div>
                    <div>+91 90397 99000</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Mail className="h-4 w-4 mt-0.5 shrink-0 text-vidhigya-orange" />
                  <span>info@vidhigya.in</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 text-center text-xs text-white/60">
            © {new Date().getFullYear()} Vidhigya. All Rights Reserved. Vidhigya is run by {LEGAL_NAME}.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
