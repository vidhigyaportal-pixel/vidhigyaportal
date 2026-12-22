import { useMemo, useState } from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import { LuArrowLeft as ArrowLeft, LuMapPin as MapPin, LuPhone as Phone, LuBuilding2 as Building2, LuStar as Star, LuCalendarDays as CalendarDays, LuGraduationCap as GraduationCap, LuBookOpen as BookOpen, LuUsers as Users, LuMail as Mail, LuNavigation as Navigation, LuArrowRight as ArrowRight, LuShieldCheck as ShieldCheck, LuAward as Award, LuClock as Clock } from "react-icons/lu";
import VidhigyaButton from "@/components/vidhigya/VidhigyaButton";
import VidhigyaCard from "@/components/vidhigya/VidhigyaCard";
import VidhigyaBadge from "@/components/vidhigya/VidhigyaBadge";
import { CENTERS, THEME_IMAGE, findCenter } from "@/data/centres";
import { useCenters } from "@/hooks/useCenters";
import CenterOfflineSections, { AdmissionEnquiryModal } from "@/components/CenterOfflineSections";
import CenterGalleryAndUpdates from "@/components/CenterGalleryAndUpdates";
import CentreCarousel from "@/components/CentreCarousel";
import Seo from "@/components/Seo";

// `exam` matches CoursesPage.tsx's goalFilters values exactly, so each card
// deep-links straight into the matching exam tab on that centre's course list.
const PROGRAMS = [
  {
    icon: GraduationCap,
    title: "JEE (Main + Advanced)",
    desc: "2-year & 1-year programs for engineering aspirants. Daily problem-solving, weekly tests, IIT-veteran faculty.",
    tag: "Engineering",
    exam: "IIT-JEE",
  },
  {
    icon: GraduationCap,
    title: "NEET (UG)",
    desc: "Integrated NEET preparation with NCERT-anchored teaching, AIIMS-style MCQs and dedicated biology mentors.",
    tag: "Medical",
    exam: "NEET",
  },
  {
    icon: BookOpen,
    title: "Foundation (Class 5–10)",
    desc: "Build a strong base for IMO, IJSO, NSEJS & Boards. Conceptual depth + competitive aptitude.",
    tag: "Foundation",
    exam: "Pre Foundation",
  },
];

const DEFAULT_FACILITIES = [
  "AC classrooms",
  "Doubt clinics",
  "Library & reading hall",
  "Mock test infrastructure",
  "Mentor support",
  "Parent-teacher meets",
];

export default function CenterDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { centers: DB_CENTERS, isFallback: centersIsFallback } = useCenters();
  const dbCenter = slug ? DB_CENTERS.find((c) => c.slug === slug) : undefined;
  // dbCenter.id is only a real DB uuid once useCenters() has resolved past the
  // static FALLBACK list — gate id-dependent queries on that, not just on id truthiness.
  const hasRealCenterId = !centersIsFallback && !!dbCenter?.id;
  const center = dbCenter ?? (slug ? findCenter(slug) : undefined);
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  const nearby = useMemo(() => {
    if (!center) return [];
    const pool = DB_CENTERS.length ? DB_CENTERS : (CENTERS as any[]);
    return pool
      .filter((c) => c.slug !== center.slug && (c.state === center.state || c.region === center.region))
      .slice(0, 6);
  }, [center, DB_CENTERS]);

  if (!center) return <Navigate to="/centres" replace />;

  const displayName = center.area && center.area !== center.city ? `${center.city} — ${center.area}` : center.city;
  const mapQuery = encodeURIComponent(`Vidhigya ${displayName}, ${center.state}`);
  const heroImg = dbCenter?.image_url || THEME_IMAGE[center.theme];

  const seoTitle = center.isHQ
    ? "Vidhigya Indore | CLAT, IPMAT & CUET Coaching"
    : `Vidhigya ${displayName} | IIT-JEE & NEET Coaching`;
  const seoDescription = center.isHQ
    ? "Find admissions, demo classes and counselling information for the Indore head office."
    : `Vidhigya ${displayName}, ${center.state} — IIT-JEE and NEET coaching with experienced faculty, structured study material and regular tests. Visit for admissions and demo classes.`;

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title={seoTitle}
        raw
        description={seoDescription}
        path={`/centres/${center.slug}`}
        image={heroImg}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "EducationalOrganization",
          name: `Vidhigya ${displayName}`,
          address: {
            "@type": "PostalAddress",
            addressLocality: center.city,
            addressRegion: center.state,
            addressCountry: "IN",
            ...(center.address ? { streetAddress: center.address } : {}),
          },
          ...(center.phone ? { telephone: center.phone } : {}),
        }}
      />
      {/* Hero with city image */}
      <section className="relative h-[420px] md:h-[480px] overflow-hidden">
        <img src={heroImg} alt={`${displayName} city view`} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-vidhigya-purple via-vidhigya-purple/85 to-vidhigya-purple/40" />
        <div className="absolute inset-0 grid-texture opacity-20" />

        <div className="container mx-auto px-4 max-w-5xl relative h-full flex flex-col justify-end pb-10 md:pb-12">
          <Link
            to="/centres"
            className="inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white mb-5 self-start"
          >
            <ArrowLeft className="h-4 w-4" /> All centres
          </Link>

          <div className="flex flex-wrap items-center gap-2 mb-3">
            <VidhigyaBadge tone="orange" className="flex items-center gap-1">
              <Building2 className="h-3 w-3" /> {center.region} India
            </VidhigyaBadge>
            {center.isHQ && (
              <span className="inline-flex items-center gap-1 rounded-full bg-vidhigya-orange text-white px-3 py-1 text-xs font-bold shadow-lg">
                <Star className="h-3 w-3" fill="currentColor" /> Headquarters
              </span>
            )}
            {center.verified && !center.isHQ && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-vidhigya-purple">
                <ShieldCheck className="h-3 w-3" /> Verified Centre
              </span>
            )}
            {center.established && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-xs font-semibold text-white">
                <Award className="h-3 w-3" /> Est. {center.established}
              </span>
            )}
          </div>

          <h1 className="font-display text-3xl md:text-5xl font-extrabold text-white leading-tight">
            Vidhigya
            <span className="block text-vidhigya-orange mt-1">{displayName}</span>
          </h1>
          <p className="mt-3 text-white/90 text-base max-w-2xl">
            {center.state} · Walk in for counselling, demo classes and admission queries. Our centre team is happy to
            help you choose the right program.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <a href={`tel:${center.phone.replace(/\s+/g, "")}`}>
              <VidhigyaButton variant="cta" className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4" /> Call centre
              </VidhigyaButton>
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <VidhigyaButton
                variant="outline"
                className="inline-flex items-center gap-2 bg-white/10 text-white border-white/40 hover:bg-white hover:text-vidhigya-purple"
              >
                <Navigation className="h-4 w-4" /> Get directions
              </VidhigyaButton>
            </a>
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="container mx-auto px-4 max-w-5xl">
          {hasRealCenterId && (
            <div className="mb-10">
              <CentreCarousel centerId={dbCenter.id} />
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link
                  to={`/centres/${slug}/gallery`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-vidhigya-orange/40 bg-white px-4 py-2 text-sm font-bold text-vidhigya-orange hover:bg-vidhigya-orange hover:text-white transition-colors"
                >
                  View full gallery <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to={`/centres/${slug}/updates`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-vidhigya-orange/40 bg-white px-4 py-2 text-sm font-bold text-vidhigya-orange hover:bg-vidhigya-orange hover:text-white transition-colors"
                >
                  All updates & feed <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          )}

          {/* Programs */}
          <div>
            <h2 className="font-display text-2xl font-bold text-vidhigya-ink mb-2">
              Programs offered at {displayName}
            </h2>
            <p className="text-sm text-muted-foreground mb-5">
              Choose the program that matches your goal. All include Vidhigya study material, tests and mentor support.
            </p>
            <div className="grid md:grid-cols-3 gap-5">
              {PROGRAMS.map((p) => (
                <VidhigyaCard key={p.title} className="relative">
                  <span className="absolute top-4 right-4 text-[10px] font-bold uppercase tracking-wider text-vidhigya-orange bg-vidhigya-orange-light/60 rounded-full px-2 py-0.5">
                    {p.tag}
                  </span>
                  <div className="h-11 w-11 rounded-xl bg-vidhigya-purple-light flex items-center justify-center mb-3">
                    <p.icon className="h-6 w-6 text-vidhigya-purple" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-vidhigya-ink mb-1.5">{p.title}</h3>
                  <p className="text-sm text-muted-foreground">{p.desc}</p>
                  <Link
                    to={`/courses/${slug}?exam=${encodeURIComponent(p.exam)}`}
                    className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-vidhigya-purple hover:text-vidhigya-orange"
                  >
                    Explore courses <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </VidhigyaCard>
              ))}
            </div>
          </div>
        </div>
      </section>

      {hasRealCenterId && <CenterGalleryAndUpdates centerId={dbCenter.id} slug={slug} />}
      {hasRealCenterId && <CenterOfflineSections centerId={dbCenter.id} centerCity={displayName} />}

      {/* Centre details — moved to the bottom per editorial guideline */}
      <section className="py-12 bg-vidhigya-cream/40 border-y border-border">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="grid md:grid-cols-3 gap-6">
            <VidhigyaCard className="md:col-span-2">
              <h2 className="font-display text-xl font-bold text-vidhigya-ink mb-4 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-vidhigya-orange" />
                Centre details
              </h2>
              <ul className="space-y-4 text-sm">
                <li className="flex gap-3">
                  <MapPin className="h-5 w-5 mt-0.5 text-vidhigya-orange shrink-0" />
                  <div>
                    <p className="font-semibold text-vidhigya-ink">Address</p>
                    <p className="text-muted-foreground">{center.address}</p>
                    {!center.verified && (
                      <p className="text-[11px] text-muted-foreground/80 mt-1 italic">
                        Please call to confirm exact branch location before visiting.
                      </p>
                    )}
                  </div>
                </li>
                <li className="flex gap-3">
                  <Phone className="h-5 w-5 mt-0.5 text-vidhigya-orange shrink-0" />
                  <div>
                    <p className="font-semibold text-vidhigya-ink">Phone</p>
                    <a
                      href={`tel:${center.phone.replace(/\s+/g, "")}`}
                      className="text-vidhigya-purple hover:text-vidhigya-purple-dark font-semibold"
                    >
                      {center.phone}
                    </a>
                  </div>
                </li>
                <li className="flex gap-3">
                  <Mail className="h-5 w-5 mt-0.5 text-vidhigya-orange shrink-0" />
                  <div>
                    <p className="font-semibold text-vidhigya-ink">Email</p>
                    <a
                      href={`mailto:${center.email ?? "info@vidhigya.in"}`}
                      className="text-vidhigya-purple hover:text-vidhigya-purple-dark font-semibold"
                    >
                      {center.email ?? "info@vidhigya.in"}
                    </a>
                  </div>
                </li>
                <li className="flex gap-3">
                  <Clock className="h-5 w-5 mt-0.5 text-vidhigya-orange shrink-0" />
                  <div>
                    <p className="font-semibold text-vidhigya-ink">Counselling hours</p>
                    <p className="text-muted-foreground">Mon – Sat · 9:30 AM – 7:00 PM</p>
                    <p className="text-muted-foreground">Sunday · 10:00 AM – 2:00 PM</p>
                  </div>
                </li>
              </ul>

              {(() => {
                const facs = dbCenter?.facilities?.length ? dbCenter.facilities : [];
                if (!facs.length) return null;
                return (
                  <div className="mt-6 pt-6 border-t border-border">
                    <p className="font-semibold text-vidhigya-ink mb-3 text-sm">Centre facilities</p>
                    <div className="flex flex-wrap gap-2">
                      {facs.map((f) => (
                        <span
                          key={f}
                          className="rounded-full bg-vidhigya-purple-light text-vidhigya-purple px-3 py-1 text-xs font-semibold"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </VidhigyaCard>

            <div className="space-y-4">
              <VidhigyaCard>
                <div className="flex items-center gap-3 mb-2">
                  <Users className="h-5 w-5 text-vidhigya-purple" />
                  <p className="font-semibold text-vidhigya-ink text-sm">Students mentored</p>
                </div>
                <p className="font-display text-2xl font-bold text-vidhigya-purple">
                  {dbCenter?.students_mentored || (center.isHQ ? "1L+" : "10,000+")}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {dbCenter?.students_mentored_note || (center.isHQ ? "Since 1991" : "Across Vidhigya network")}
                </p>
              </VidhigyaCard>
              <VidhigyaCard>
                <div className="flex items-center gap-3 mb-2">
                  <GraduationCap className="h-5 w-5 text-vidhigya-purple" />
                  <p className="font-semibold text-vidhigya-ink text-sm">
                    Selections ({dbCenter?.selections_year || 2024})
                  </p>
                </div>
                <p className="font-display text-2xl font-bold text-vidhigya-purple">
                  {dbCenter?.selections_count || "2,500+"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {dbCenter?.selections_note || "JEE & NEET combined"}
                </p>
              </VidhigyaCard>
              {center.established && (
                <VidhigyaCard className="bg-vidhigya-orange-light/40 border-vidhigya-orange/30">
                  <div className="flex items-center gap-3 mb-2">
                    <CalendarDays className="h-5 w-5 text-vidhigya-orange" />
                    <p className="font-semibold text-vidhigya-ink text-sm">Established</p>
                  </div>
                  <p className="font-display text-2xl font-bold text-vidhigya-orange">{center.established}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date().getFullYear() - center.established}+ years serving this city
                  </p>
                </VidhigyaCard>
              )}
            </div>
          </div>

          {/* Map */}
          <div className="mt-10">
            <h2 className="font-display text-xl font-bold text-vidhigya-ink mb-4 flex items-center gap-2">
              <Navigation className="h-5 w-5 text-vidhigya-orange" />
              Find us on the map
            </h2>
            <div className="rounded-2xl overflow-hidden border border-border shadow-md">
              <iframe
                title={`Map of Vidhigya ${displayName}`}
                src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
                width="100%"
                height="380"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="border-0 block"
              />
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-14 bg-vidhigya-cream">
        <div className="container mx-auto px-4 max-w-2xl text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-vidhigya-ink mb-3">
            Ready to start at {displayName}?
          </h2>
          <p className="text-muted-foreground mb-6">
            Book a free counselling session. Our team will walk you through batches, fees and scholarship options
            available at this centre.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <a href={`tel:${center.phone.replace(/\s+/g, "")}`}>
              <VidhigyaButton variant="cta" className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4" /> Call {center.phone}
              </VidhigyaButton>
            </a>
            <VidhigyaButton variant="outline" onClick={() => setEnquiryOpen(true)}>
              Enquire online
            </VidhigyaButton>
          </div>
        </div>
      </section>
      {hasRealCenterId && enquiryOpen && (
        <AdmissionEnquiryModal
          centerId={dbCenter.id}
          centerCity={displayName}
          onClose={() => setEnquiryOpen(false)}
        />
      )}
    </div>
  );
}
