import { useState } from "react";
import { LuLoaderCircle as Loader2, LuGraduationCap as GraduationCap, LuSparkles as Sparkles, LuArrowRight as ArrowRight, LuBookOpen as BookOpen, LuAward as Award, LuClipboardList as ClipboardList, LuVideo as Video, LuMapPin as MapPin, LuHouse as Home, LuScale as Scale, LuGavel as Gavel, LuBriefcase as Briefcase, LuLandmark as Landmark, LuCircleCheck as CheckCircle2 } from "react-icons/lu";
import type { IconType } from "react-icons";
import { Link, useSearchParams } from "react-router-dom";
import { useCourses, type CourseRow } from "@/hooks/useCourses";
import { useCenters } from "@/hooks/useCenters";
import { useAppStore } from "@/store/useAppStore";
import CourseEnquiryDialog from "@/components/CourseEnquiryDialog";
import { trackCtaClick } from "@/lib/metaPixel";
import coursesHero from "@/assets/courses-hero.webp";
import { FloatingIcons, DotTexture, GlowBlob } from "@/components/vidhigya/VidhigyaDecor";
import Seo from "@/components/Seo";
import LoadError from "@/components/LoadError";
import { type Stream } from "@/lib/constants";
import { courseStream } from "@/lib/examStream";

// ── Exam filters = Vidhigya's streams (src/lib/constants.ts) ───────────────
// `key` is the ?exam= query value (LandingPage stream cards link to these).
type GoalFilter = { key: string; label: string; stream: Stream | null; icon: IconType };
const goalFilters: readonly GoalFilter[] = [
  { key: "all", label: "All", stream: null, icon: GraduationCap },
  { key: "law-ug", label: "CLAT & AILET", stream: "Law UG", icon: Scale },
  { key: "law-pg", label: "CLAT PG", stream: "Law PG", icon: Gavel },
  { key: "management", label: "IPMAT", stream: "Management", icon: Briefcase },
  { key: "cuet", label: "CUET", stream: "CUET", icon: Landmark },
  { key: "judiciary", label: "Judiciary", stream: "Judiciary", icon: Scale },
];
const goalAliases: Record<string, string> = {
  clat: "law-ug", ailet: "law-ug", law: "law-ug", "clat-pg": "law-pg", llm: "law-pg", ipmat: "management",
};
const goalIndexFromParam = (param: string | null): number => {
  if (!param) return 0;
  const key = param.toLowerCase();
  const i = goalFilters.findIndex((g) => g.key === (goalAliases[key] ?? key));
  return i < 0 ? 0 : i; // unknown / legacy values show everything
};
const courseTypeFilters = ["All", "Online", "Offline"] as const;

const matchesGoal = (c: CourseRow, goal: GoalFilter) => goal.stream === null || courseStream(c) === goal.stream;

const matchesType = (c: CourseRow, type: string) => {
  if (type === "All") return true;
  const haystack = `${c.name} ${c.badge ?? ""} ${c.description ?? ""}`.toLowerCase();
  return haystack.includes(type.toLowerCase());
};

const detectMode = (c: CourseRow): "Online" | "Offline" | "Residential" => {
  const m = ((c as any).mode ?? "").toString().toLowerCase();
  if (m === "residential") return "Residential";
  if (m === "offline") return "Offline";
  if (m === "online") return "Online";
  const h = `${c.name} ${c.badge ?? ""} ${c.description ?? ""}`.toLowerCase();
  if (h.includes("residential")) return "Residential";
  if (h.includes("offline")) return "Offline";
  return "Online";
};

const goalForStream = (stream: Stream | null) => goalFilters.find((g) => g.stream === stream && stream !== null);

const modeIcon = { Online: Video, Offline: MapPin, Residential: Home } as const;

// Figures from Vidhigya's CLAT programme table (KB §3.1, VID p10) and §3.5.
const highlights = [
  { icon: BookOpen, label: "Up to 1650+ Hours", desc: "Interactive sessions (Vision+ programme)" },
  { icon: Award, label: "NLU Alumni Mentors", desc: "Teachers who've been there" },
  { icon: ClipboardList, label: "150+ Mock Tests", desc: "In the 2-year CLAT programmes" },
];

// ── Static programme showcase (brochure facts only; no fees in the KB) ─────
// CLAT programmes: KB §3.1 (VID p10).
const clatProgrammes = [
  { name: "Aspire", type: "2 Years Classroom Program", for: "CLAT with Class 11th & 12th", hours: "1100+", books: "50+", ebooks: "75+", mocks: "150+", topic: "275+", sectional: "100+" },
  { name: "Vision+", type: "2 Years Intensive Classroom Program", for: "CLAT with Class 11th & 12th", hours: "1650+", books: "50+", ebooks: "75+", mocks: "150+", topic: "350+", sectional: "100+" },
  { name: "Target", type: "1 Year Classroom Program", for: "CLAT with Class 12th", hours: "700+", books: "35+", ebooks: "50+", mocks: "90+", topic: "140+", sectional: "50+" },
  { name: "Vision", type: "1 Year Classroom Program", for: "CLAT after Class 12th", hours: "1000+", books: "35+", ebooks: "50+", mocks: "90+", topic: "175+", sectional: "75+" },
  { name: "Rapid", type: "Short Term Program", for: "CLAT Crash Course", hours: "300+", books: "20+", ebooks: "25+", mocks: "30+", topic: "70+", sectional: "25+" },
];
// IPMAT & CUET share one feature structure: KB §3.6 (IPM p7, CUET p4). Module counts differ (conflict #13).
const ipmatCuetFeatures = (modules: string) => [
  "Concept, practice and revision sessions",
  "Regular doubt-clearing sessions after each topic",
  "Test Taking Techniques & reading speed enhancement sessions",
  "Daily newspaper discussion and weekly current-affairs round-ups",
  `${modules} concept & practice modules, plus 5000+ practice class sheets`,
  "Weekly full-length, sectional and topic tests with mock analysis",
  "Saanidhya personal mentorship and end-to-end counselling support",
  "Training for Written Aptitude Test & Personal Interview rounds",
];
// CLAT PG / LL.M.: KB §3.7 (PG p6–7).
const clatPgFeatures = [
  "Live & interactive classes, with recorded sessions for revision",
  "Lawgical Series modules, expLAWre and e-books for LL.M. entrances",
  "Weekly online & offline mock tests",
  "ClatifAI — AI-based score analysis",
  "Video mock analysis and topic-wise analysis",
  "Telegram doubt-clearing groups with mentors, 24×7",
  "Regular 1:1 mentorship every Saturday, offline & online",
];

const ProgrammeEnquire = ({ id }: { id: string }) => (
  <Link
    id={id}
    to="/contact"
    onClick={() => trackCtaClick(id)}
    className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 transition-opacity"
  >
    Contact us for fees & batches <ArrowRight className="h-3.5 w-3.5" />
  </Link>
);

const FeatureList = ({ items }: { items: string[] }) => (
  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
    {items.map((f) => (
      <li key={f} className="flex items-start gap-2 text-sm text-foreground">
        <CheckCircle2 className="h-4 w-4 text-secondary mt-0.5 shrink-0" /> {f}
      </li>
    ))}
  </ul>
);

// `centreSlugOverride` is passed by CourseOrCentreRoute when the single
// dynamic /courses/:slug segment resolved to a centre rather than a course —
// see that file for why this can't just be its own `/courses/:centreSlug`
// route (it would collide with the course-detail route's identical shape).
const CoursesPage = ({ centreSlugOverride }: { centreSlugOverride?: string } = {}) => {
  const centreSlug = centreSlugOverride;
  const [searchParams] = useSearchParams();
  const examParam = searchParams.get("exam");
  const initialGoal = goalIndexFromParam(examParam);

  const [activeGoal, setActiveGoal] = useState(initialGoal);
  const [activeType, setActiveType] = useState(0);
  const [enrollFor, setEnrollFor] = useState<CourseRow | null>(null);
  const { user } = useAppStore();

  const { centers, isFallback: centresIsFallback } = useCenters();
  const centre = centreSlug ? centers.find((c) => c.slug === centreSlug) : undefined;
  // A centre only in the static fallback list has no real DB uuid yet — wait
  // for useCenters() to resolve before filtering courses by it (see useCenters.ts).
  const centreId = centreSlug && !centresIsFallback && centre?.id ? centre.id : undefined;

  const { courses: allCourses, loading, error, retry } = useCourses(undefined, undefined, centreId);
  const courses = allCourses.filter(
    (c) => matchesGoal(c, goalFilters[activeGoal]) && matchesType(c, courseTypeFilters[activeType]),
  );

  const handleEnroll = (c: CourseRow) => {
    trackCtaClick(`cta-enroll-${c.slug}`);
    setEnrollFor(c);
  };

  const activeStream = goalFilters[activeGoal].stream;
  const showStream = (stream: Stream) => activeStream === null || activeStream === stream;
  const paramGoal = goalFilters[goalIndexFromParam(examParam)];

  const seo = centre
    ? {
        title: `Courses at ${centre.area && centre.area !== centre.city ? `${centre.city} — ${centre.area}` : centre.city}`,
        description: `Explore CLAT, AILET, CLAT PG, IPMAT and CUET courses offered by Vidhigya at our ${centre.city} centre.`,
        path: `/courses/${centreSlug}`,
      }
    : paramGoal.stream
      ? {
          title: `${paramGoal.label} Coaching | Vidhigya`,
          description: `Prepare for ${paramGoal.label} with Vidhigya — classroom and online programmes, study material, mock tests and 1:1 mentorship.`,
          path: `/courses?exam=${paramGoal.key}`,
        }
      : {
          title: "Courses | CLAT, AILET, CLAT PG, IPMAT & CUET Coaching",
          description: "Browse Vidhigya programmes for CLAT, AILET, CLAT PG, IPMAT and CUET — classroom and online, with study material, mock tests and mentorship.",
          path: "/courses",
        };

  return (
    <div className="bg-background">
      <Seo title={seo.title} description={seo.description} path={seo.path} />
      {/* Hero */}
      <section className="relative overflow-hidden bg-[hsl(var(--navy))] py-16 md:py-20">
        <img
          src={coursesHero}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--navy))]/85 via-[hsl(var(--navy2))]/75 to-[hsl(222,47%,15%)]/90" />
        <FloatingIcons defaultTone="white" />
        <DotTexture tone="white" className="opacity-30 decor-fade" />
        <div
          className="absolute inset-0 opacity-30"
          style={{ background: "radial-gradient(circle at 30% 50%, hsl(24 95% 53% / 0.25) 0%, transparent 60%)" }}
        />
        <div
          className="absolute inset-0 opacity-20"
          style={{ background: "radial-gradient(circle at 70% 30%, hsl(38 92% 50% / 0.2) 0%, transparent 50%)" }}
        />
        <div className="container relative z-10 mx-auto px-4 text-center animate-fade-in-up">
          <span className="inline-flex items-center gap-2 rounded-pill bg-white/10 px-4 py-1.5 text-xs font-bold text-white/90 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-accent" /> Topper-trusted material
          </span>
          <h1 className="mt-5 font-display text-4xl font-black leading-tight text-white md:text-5xl">
            All <span className="gradient-text">courses</span> in one place
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-white/80">
            Browse programmes for CLAT, AILET, CLAT PG, IPMAT and CUET — classroom and online, with study material,
            mock tests, mentorship and doubt support.
          </p>

          <div className="mx-auto mt-10 grid max-w-3xl gap-4 sm:grid-cols-3">
            {highlights.map((h) => (
              <div
                key={h.label}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm text-left"
              >
                <h.icon className="h-5 w-5 text-accent" />
                <p className="mt-2 text-sm font-bold text-white">{h.label}</p>
                <p className="mt-0.5 text-xs text-white/60">{h.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Listing */}
      <section className="container mx-auto px-4 py-12 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-3 animate-fade-in-up">
          <div>
            <h2 className="font-display text-2xl font-black text-foreground md:text-3xl">
              {centre ? `Courses at ${centre.city}` : "Popular Courses"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading ? "Loading…" : error ? "" : `${courses.length} course${courses.length === 1 ? "" : "s"} available`}
            </p>
          </div>
          {user && (
            <Link
              to="/my-courses"
              className="inline-flex items-center gap-1 rounded-pill bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              My Learning <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="mt-6 space-y-3">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {goalFilters.map((g, i) => (
              <button
                key={g.key}
                onClick={() => setActiveGoal(i)}
                className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  i === activeGoal
                    ? "bg-primary text-primary-foreground"
                    : "border border-border text-muted-foreground hover:bg-muted/30"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {courseTypeFilters.map((s, i) => (
              <button
                key={s}
                onClick={() => setActiveType(i)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  i === activeType ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted/50"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex h-60 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : error ? (
          <LoadError what="the courses" onRetry={retry} className="mt-8" />
        ) : courses.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <GraduationCap className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-display text-lg font-bold text-foreground">No courses match these filters</h3>
            <p className="mt-1 text-sm text-muted-foreground">Try a different exam or mode, or contact us about the programmes below.</p>
          </div>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 stagger-children">
            {courses.map((c) => {
              const StreamIcon = goalForStream(courseStream(c))?.icon ?? GraduationCap;
              return (
                <div
                  key={c.id}
                  className="rounded-2xl border border-border bg-card overflow-hidden hover-lift group flex flex-col"
                >
                  <Link to={`/courses/${c.slug}`} className="block">
                    {(() => {
                      const tMode = detectMode(c);
                      const TIcon = modeIcon[tMode];
                      const badgeEl = (
                        <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-foreground shadow">
                          <TIcon className="h-3 w-3" /> {tMode}
                        </span>
                      );
                      return c.thumbnail_url ? (
                        <div className="relative bg-muted">
                          <img
                            src={c.thumbnail_url}
                            alt={c.name}
                            loading="lazy"
                            className="w-full h-auto object-contain"
                          />
                          {badgeEl}
                        </div>
                      ) : (
                        <div className="h-36 bg-gradient-to-br from-primary to-accent relative flex items-center justify-center overflow-hidden">
                          <StreamIcon aria-hidden="true" className="h-20 w-20 text-white/60" />
                          {badgeEl}
                          <div className="absolute bottom-3 left-3 flex items-center gap-2">
                            <div className="h-7 w-7 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-bold text-white">
                              {c.educator_name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .slice(0, 2)}
                            </div>
                            <span className="text-[10px] text-white/80">{c.educator_name}</span>
                          </div>
                        </div>
                      );
                    })()}
                  </Link>

                  <div className="p-4 flex flex-col flex-1">
                    {(() => {
                      const mode = detectMode(c);
                      const cat = goalForStream(courseStream(c))?.label;
                      const MIcon = modeIcon[mode];
                      return (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                            <MIcon className="h-3 w-3" /> {mode}
                          </span>
                          {cat && (
                            <span className="rounded-full bg-secondary/10 px-2 py-0.5 text-[10px] font-bold text-secondary">
                              {cat}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                    <Link to={`/courses/${c.slug}`} className="block">
                      <p className="text-sm font-bold text-foreground mt-2 line-clamp-2 hover:text-primary transition-colors">
                        {c.name}
                      </p>
                    </Link>
                    {(c.short_description || c.description) && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{c.short_description || c.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      {!(Number(c.resolved_price) > 0) ? (
                        <span className="text-xs font-semibold text-muted-foreground">Contact us for fees</span>
                      ) : c.price_label === "starting_from" ? (
                        <span className="text-sm font-bold text-foreground">
                          Starting from ₹{Number(c.resolved_price).toLocaleString("en-IN")}
                        </span>
                      ) : (
                        <>
                          {c.resolved_original_price && c.resolved_original_price > c.resolved_price && (
                            <span className="text-xs line-through text-muted-foreground">
                              ₹{Number(c.resolved_original_price).toLocaleString("en-IN")}
                            </span>
                          )}
                          <span className="text-sm font-bold text-foreground">
                            ₹{Number(c.resolved_price).toLocaleString("en-IN")}
                          </span>
                          {!!c.discount_percent && c.discount_percent > 0 && c.resolved_price === c.price && (
                            <span className="rounded-full bg-secondary/10 px-2 py-0.5 text-[10px] font-bold text-secondary">
                              {c.discount_percent}% OFF
                            </span>
                          )}
                        </>
                      )}
                      {c.has_multiple_offerings && (
                        <span className="text-[10px] text-muted-foreground">Fees may vary by centre</span>
                      )}
                    </div>
                    <div className="mt-3 flex gap-2 mt-auto pt-3">
                      <Link
                        to={`/courses/${c.slug}`}
                        className="flex-1 rounded-xl border border-primary py-2 text-xs font-bold text-primary text-center hover:bg-primary/5 transition-colors"
                      >
                        View Details
                      </Link>
                      <button
                        id={`cta-enroll-${c.slug}`}
                        onClick={() => handleEnroll(c)}
                        className="flex-1 rounded-xl bg-primary py-2 text-xs font-bold text-primary-foreground hover:opacity-90 transition-opacity"
                      >
                        {Number(c.resolved_price) > 0 ? "Enroll Now" : "Enquire Now"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Programme showcase — brochure facts (KB §3.1, §3.6, §3.7); fees are not published */}
      {!centre && (
        <section className="bg-muted/30 py-12 md:py-16">
          <div className="container mx-auto px-4 space-y-10">
            {showStream("Law UG") && (
              <div>
                <h2 className="font-display text-2xl font-black text-foreground md:text-3xl">
                  How Vidhigya Trains: <span className="gradient-text">The CLAT Achievers</span>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  CLAT programmes as listed in Vidhigya's brochure. AILET and other UG law entrances are prepared
                  alongside.
                </p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {clatProgrammes.map((p) => (
                    <div key={p.name} className="rounded-2xl border border-border bg-card p-4 flex flex-col">
                      <p className="font-display text-xl font-black text-primary">{p.name}</p>
                      <p className="mt-1 text-xs font-bold text-foreground">{p.type}</p>
                      <p className="text-xs text-muted-foreground">{p.for}</p>
                      <dl className="mt-3 space-y-1 text-xs flex-1">
                        {[
                          ["Interactive sessions", `${p.hours} hrs`],
                          ["LAWgical Series books", p.books],
                          ["E-books", p.ebooks],
                          ["Mock tests", p.mocks],
                          ["Topic tests", p.topic],
                          ["Sectional tests", p.sectional],
                        ].map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">{k}</dt>
                            <dd className="font-bold text-foreground">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <ProgrammeEnquire id="cta-programme-clat" />
                </div>
              </div>
            )}

            {showStream("Law PG") && (
              <div className="rounded-2xl border border-border bg-card p-5 md:p-6">
                <h2 className="font-display text-xl font-black text-foreground md:text-2xl">
                  CLAT PG & LL.M. — Vidhigya AfterCollege
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  LLM Entrance Simplified: CLAT PG, AILET PG and other LL.M. entrances, trained by NLU alumni mentors.
                </p>
                <FeatureList items={clatPgFeatures} />
                <div className="mt-4">
                  <ProgrammeEnquire id="cta-programme-clat-pg" />
                </div>
              </div>
            )}

            {(showStream("Management") || showStream("CUET")) && (
              <div className="grid gap-4 lg:grid-cols-2">
                {showStream("Management") && (
                  <div className="rounded-2xl border border-border bg-card p-5 md:p-6">
                    <h2 className="font-display text-xl font-black text-foreground md:text-2xl">IPMAT — From School to IIM</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      IPMAT Indore & Rohtak, JIPMAT, NPAT, SET and other integrated BBA/BMS-MBA entrances.
                    </p>
                    <FeatureList items={ipmatCuetFeatures("21")} />
                    <div className="mt-4">
                      <ProgrammeEnquire id="cta-programme-ipmat" />
                    </div>
                  </div>
                )}
                {showStream("CUET") && (
                  <div className="rounded-2xl border border-border bg-card p-5 md:p-6">
                    <h2 className="font-display text-xl font-black text-foreground md:text-2xl">
                      CUET — From School to Central University
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Preparation for the language, domain subject and General Test sections of CUET (UG).
                    </p>
                    <FeatureList items={ipmatCuetFeatures("19")} />
                    <div className="mt-4">
                      <ProgrammeEnquire id="cta-programme-cuet" />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {enrollFor && (
        <CourseEnquiryDialog
          open={!!enrollFor}
          onOpenChange={(o) => !o && setEnrollFor(null)}
          course={{ id: enrollFor.id, name: enrollFor.name, price: enrollFor.resolved_price, centreId }}
        />
      )}
    </div>
  );
};

export default CoursesPage;
