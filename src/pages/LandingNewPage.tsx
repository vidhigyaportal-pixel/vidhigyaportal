import Seo from "@/components/Seo";
import { Link } from "react-router-dom";
import { LuFlame as Flame, LuPhone as Phone } from "react-icons/lu";
import { useLandingConfig } from "@/hooks/useLandingConfig";
import VidhigyaLogo from "@/components/vidhigya/VidhigyaLogo";
import HeroSection from "@/components/landing/HeroSection";
import TopBannerSection from "@/components/landing/TopBannerSection";
import AboutUspSection from "@/components/landing/AboutUspSection";
import FeaturedProductsSection from "@/components/landing/FeaturedProductsSection";
import FinalCtaSection from "@/components/landing/FinalCtaSection";
import StickyMobileCTA from "@/components/landing/StickyMobileCTA";

export default function LandingNewPage() {
  const { data: config, isLoading } = useLandingConfig();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!config || !config.is_published) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-center">
        <Seo title="Campaign unavailable" description="This campaign is unavailable." path="/new" noindex />
        <div>
          <Flame className="mx-auto h-12 w-12 text-primary" />
          <h1 className="mt-4 text-2xl font-black">Coming soon</h1>
          <p className="mt-2 text-muted-foreground">This campaign page is not live yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFBF5] pb-20 lg:pb-0">
      <Seo
        title={config.hero?.title || "Campaign"}
        description={config.hero?.subtitle || "Learn more about courses and assessments on Vidhigya."}
        path="/new"
        image={config.hero?.banner_url}
      />
      {/* Minimal top bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <VidhigyaLogo className="h-8 w-auto" variant="full" />
          </Link>
          {config.contact?.phone && (
            <a href={`tel:${config.contact.phone}`} className="flex items-center gap-1.5 rounded-md bg-primary/10 px-3 py-1.5 text-sm font-bold text-primary">
              <Phone className="h-4 w-4" />
              <span className="hidden sm:inline">{config.contact.phone}</span>
              <span className="sm:hidden">Call</span>
            </a>
          )}
        </div>
      </header>

      {config.top_banner?.enabled !== false && (config.top_banner?.image_url || config.top_banner?.headline) && (
        <TopBannerSection data={config.top_banner} />
      )}

      <HeroSection hero={config.hero || {}} formConfig={config.form_config || {}} />

      {config.about?.enabled !== false && (config.about?.title || (config.about?.usps && config.about.usps.length > 0)) && (
        <AboutUspSection data={config.about} />
      )}

      {config.featured?.enabled !== false && config.featured?.items && config.featured.items.length > 0 && (
        <FeaturedProductsSection data={config.featured} />
      )}

      {config.cta?.enabled !== false && (config.cta?.headline || config.cta?.button_label) && (
        <FinalCtaSection data={config.cta} />
      )}

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Vidhigya ·{" "}
        <Link to="/privacy" className="hover:underline">Privacy</Link> ·{" "}
        <Link to="/terms" className="hover:underline">Terms</Link>
      </footer>

      <StickyMobileCTA label={config.hero?.cta_label || "Register Now"} />
    </div>
  );
}
