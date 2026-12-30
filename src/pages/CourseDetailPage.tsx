import { SHOW_BOOST } from "@/lib/features";
import { useEffect, useMemo, useState } from "react";
import { LuPlay as Play, LuCircleCheck as CheckCircle2, LuClock as Clock, LuShieldCheck as ShieldCheck, LuChevronDown as ChevronDown, LuLoaderCircle as Loader2, LuLock as Lock, LuFileText as FileText, LuVideo as Video, LuArrowRight as ArrowRight, LuTag as Tag, LuGraduationCap as GraduationCap, LuMapPin as MapPin, LuBadgeCheck as BadgeCheck, LuBookOpen as BookOpen, LuClipboardList as ClipboardList, LuCircleHelp as HelpCircle, LuBackpack as Backpack, LuShirt as Shirt, LuUmbrella as Umbrella, LuCreditCard as CreditCard } from "react-icons/lu";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useCourseDetail } from "@/hooks/useCourseDetail";
import { useAuth } from "@/context/AuthContext";
import { useBoostSettings } from "@/hooks/useBoostSettings";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import CourseEnquiryDialog from "@/components/CourseEnquiryDialog";
import { trackCtaClick } from "@/lib/metaPixel";
import { LuSparkles as Sparkles } from "react-icons/lu";
import Seo, { SITE_URL } from "@/components/Seo";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import { SUBJECTS_BY_STREAM, type Stream } from "@/lib/constants";
import { courseStream } from "@/lib/examStream";
import { EXAM_PATTERNS } from "@/lib/examPattern";

type EnrollmentInfo = {
  id: string;
  progress_percent: number;
  completed_lessons: number;
  last_lesson_title: string | null;
  last_accessed_at: string | null;
};

// ----- Fallback data (demo content) -----

export const SERVICE_OPTIONS = [
  { key: "study_material", icon: BookOpen, label: "Study Material" },
  { key: "recorded_lectures", icon: Video, label: "Recorded Lectures" },
  { key: "test_series", icon: ClipboardList, label: "Test Series" },
  { key: "t_shirt", icon: Shirt, label: "T-Shirt" },
  { key: "umbrella", icon: Umbrella, label: "Umbrella" },
  { key: "doubt_classes", icon: HelpCircle, label: "Doubt Classes" },
  { key: "bag", icon: Backpack, label: "Bag" },
] as const;


const formatBytes = (bytes: number | null) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const detectMode = (c: { name: string; description: string | null; badge: string | null }) => {
  const h = `${c.name} ${c.description ?? ""} ${c.badge ?? ""}`.toLowerCase();
  if (h.includes("residential")) return "Residential";
  if (h.includes("offline")) return "Offline";
  return "Online";
};

// Same resolution as CoursesPage (src/lib/examStream.ts).
const STREAM_SHORT_LABEL: Record<Stream, string> = {
  "Law UG": "CLAT & AILET",
  "Law PG": "CLAT PG",
  Management: "IPMAT",
  CUET: "CUET",
  Judiciary: "Judiciary",
};

const detectStream = (c: { target_exam: string | null; name: string; description: string | null }): Stream | null =>
  courseStream(c);

/** Display category: the course's own exam label when it is a known exam, else its stream. */
const detectCategory = (c: { target_exam: string | null; name: string; description: string | null }) => {
  const exam = (c.target_exam ?? "").trim().toLowerCase();
  const pattern = exam ? EXAM_PATTERNS.find((p) => p.code === exam || p.label.toLowerCase() === exam) : undefined;
  if (pattern) return pattern.label;
  const stream = detectStream(c);
  return stream ? STREAM_SHORT_LABEL[stream] : "Vidhigya";
};

// Education level shown when the course row has none (KB §3.1 programme targets; PG = LL.M. entrances).
const STREAM_EDUCATION_LEVEL: Record<Stream, string | null> = {
  "Law UG": "Class 11th, 12th & after 12th",
  "Law PG": "LL.M. aspirants",
  Management: null, // the brochures give no class/eligibility for Vidhigya's IPMAT programmes (KB §7 #15)
  CUET: "Class 12th",
  Judiciary: null,
};

// "Why choose" fallback per stream — brochure features only (KB §3.3–3.7).
const WHY_CHOOSE_DEFAULT = [
  "Teachers who've been there — NLU alumni & exam veterans",
  "Saanidhya — exclusive 1-on-1 mentorship by NLU alumni",
  "Direct Access — individual doubt-clearing cells and exclusive Telegram groups",
  "Weekly full-length mocks, topic & sectional tests, with mock analysis sessions",
  "End-to-End Counsel — support from exam form-filling to final counselling",
  "Parents Connect — biometric attendance, real-time score updates, regular PTMs",
];
const WHY_CHOOSE_BY_STREAM: Partial<Record<Stream, string[]>> = {
  "Law PG": [
    "Daily 1:1 mentorship, trained by NLU alumni mentors",
    "Live & interactive classes, with recorded lectures for revision",
    "Topic-wise practice tests and full-length mock tests",
    "ClatifAI — AI-based score analysis",
    "Comprehensive law & current affairs modules",
    "Telegram doubt-clearing groups with mentors",
  ],
  Management: [
    "Concept, practice and revision sessions, with doubt clearing after each topic",
    "Test Taking Techniques and reading speed enhancement sessions",
    "21 concept & practice modules and 5000+ practice class sheets",
    "Weekly full-length, sectional and topic tests with mock analysis",
    "Saanidhya personal mentorship and end-to-end counselling support",
    "Training for Written Aptitude Test & Personal Interview rounds",
  ],
  CUET: [
    "Concept, practice and revision sessions, with doubt clearing after each topic",
    "Daily newspaper discussion and weekly current-affairs round-ups",
    "19 concept & practice modules and 5000+ practice class sheets",
    "Weekly full-length, sectional and topic tests with mock analysis",
    "Saanidhya personal mentorship and end-to-end counselling support",
    "Daily attendance & score updates to parents",
  ],
};

const CourseDetailPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [studentCentreId, setStudentCentreId] = useState<string | null>(null);
  const { course, chapters, pdfs, loading } = useCourseDetail(slug, studentCentreId);
  const [expandedChapter, setExpandedChapter] = useState(0);
  const [enrollment, setEnrollment] = useState<EnrollmentInfo | null>(null);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [completedSlugs, setCompletedSlugs] = useState<Set<string>>(new Set());

  const enrolled = !!enrollment;
  const boost = useBoostSettings();

  useEffect(() => {
    if (!user) {
      setStudentCentreId(null);
      return;
    }
    supabase
      .from("profiles")
      .select("centre_id")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setStudentCentreId((data as any)?.centre_id ?? null));
  }, [user]);

  useEffect(() => {
    if (!user || !course) {
      setEnrollment(null);
      setCompletedSlugs(new Set());
      return;
    }
    (async () => {
      const { data: enr } = await supabase
        .from("enrollments")
        .select("id, progress_percent, completed_lessons, last_lesson_title, last_accessed_at")
        .eq("user_id", user.id)
        .eq("course_id", course.id)
        .eq("is_active", true)
        .maybeSingle();
      setEnrollment(enr as EnrollmentInfo | null);

      if (enr) {
        const { data: prog } = await supabase
          .from("lesson_progress")
          .select("lesson_slug, is_completed")
          .eq("user_id", user.id)
          .eq("course_id", course.id);
        setCompletedSlugs(new Set((prog ?? []).filter((p) => p.is_completed).map((p) => p.lesson_slug)));
      }
    })();
  }, [user, course]);

  const flatLessons = useMemo(() => chapters.flatMap((c) => c.lessons), [chapters]);
  const totalLessons = flatLessons.length;
  const completedCount = flatLessons.filter((l) => completedSlugs.has(l.slug)).length;
  const totalHours = course?.duration_hours || 0;
  const progressPercent = enrollment?.progress_percent ?? 0;

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-black text-foreground">Course not found</h1>
        <Link to="/courses" className="mt-4 inline-block text-sm text-primary hover:underline">
          Back to courses
        </Link>
      </div>
    );
  }

  const mode = course.mode || detectMode(course);
  const category = detectCategory(course);
  const stream = detectStream(course);
  const subjects: readonly string[] =
    course.subjects_covered && course.subjects_covered.length > 0
      ? course.subjects_covered
      : course.subject
        ? course.subject
          .split(/[,/]/)
          .map((s) => s.trim())
          .filter(Boolean)
        : stream
          ? SUBJECTS_BY_STREAM[stream]
          : [];

  // No invented defaults: a tile without a DB value (or a brochure-backed stream default) is hidden.
  const educationLevel = course.education_level || (stream ? STREAM_EDUCATION_LEVEL[stream] : null);
  const durationLabel = course.duration_label || (totalHours > 0 ? `${totalHours} hrs` : null);
  const languageLabel = course.language || null;

  const includes = [
    { icon: GraduationCap, label: "Education Level", value: educationLevel },
    { icon: Clock, label: "Duration", value: durationLabel },
    { icon: Video, label: "Mode", value: mode },
    { icon: BookOpen, label: "Language", value: languageLabel },
  ].filter((it): it is { icon: typeof GraduationCap; label: string; value: string } => !!it.value);

  const selectedServices = SERVICE_OPTIONS.filter((s) =>
    (course.included_services ?? []).includes(s.key),
  );


  const courseAny = course as unknown as { what_youll_learn?: string[] | null; requirements?: string[] | null };
  const whyChoose =
    courseAny.what_youll_learn && courseAny.what_youll_learn.length > 0
      ? courseAny.what_youll_learn
      : (stream && WHY_CHOOSE_BY_STREAM[stream]) || WHY_CHOOSE_DEFAULT;

  const handleEnrollClick = () => {
    if (enrolled) {
      navigate(`/courses/${course.slug}/learn`);
      return;
    }
    trackCtaClick("cta-enroll-course-detail");
    setEnrollOpen(true);
  };

  const price = Number(course.resolved_price) || 0;
  // Fees come only from real course rows; with no price we show a "Contact us for fees" CTA.
  const hasPrice = price > 0;
  const discount =
    course.resolved_original_price && course.resolved_original_price > price
      ? Math.round(((Number(course.resolved_original_price) - price) / Number(course.resolved_original_price)) * 100)
      : course.price_label === "fixed"
        ? course.discount_percent || 0
        : 0;
  const firstInstallment = Math.round(price * 0.75);
  const secondInstallment = price - firstInstallment;

  const seoDescription = (
    course.short_description ||
    course.description ||
    `${course.name} at Vidhigya — ${[educationLevel, mode, durationLabel].filter(Boolean).join(" · ")}. Study material, mock tests and 1:1 mentorship.`
  ).slice(0, 160);

  return (
    <div className="bg-background pb-24 lg:pb-16">
      <Seo
        title={course.name}
        description={seoDescription}
        path={`/courses/${course.slug}`}
        image={course.thumbnail_url ?? undefined}
        og="product"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Course",
          name: course.name,
          description: seoDescription,
          provider: { "@type": "EducationalOrganization", name: "Vidhigya", sameAs: SITE_URL },
          ...(hasPrice ? { offers: { "@type": "Offer", price, priceCurrency: "INR", url: `${SITE_URL}/courses/${course.slug}` } } : {}),
        }}
      />
      {/* Breadcrumb */}
      <div className="border-b border-border bg-muted/30">
        <div className="container mx-auto px-4 py-3 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          {" / "}
          <Link to="/courses" className="hover:text-primary">
            Courses
          </Link>
          {" / "}
          <span className="text-foreground font-medium">{course.name}</span>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 lg:gap-8">
        {/* LEFT COLUMN */}
        <div className="min-w-0 space-y-8">
          {/* Mode + Category chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[hsl(var(--navy))] px-3 py-1.5 text-xs font-bold text-white">
              <Video className="h-3.5 w-3.5" /> {mode}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">
              <Tag className="h-3.5 w-3.5" /> Category: {category}
            </span>
            {enrolled && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary/15 px-3 py-1.5 text-xs font-bold text-secondary">
                <CheckCircle2 className="h-3.5 w-3.5" /> Enrolled
              </span>
            )}
          </div>

          {/* Title + intro */}
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-black text-foreground leading-tight">
              {course.name}
            </h1>
            {(course.short_description || course.description) && (
              <p className="mt-3 text-sm md:text-base text-muted-foreground leading-relaxed max-w-2xl">
                {course.short_description || course.description}
              </p>
            )}

          </div>

          {/* Subjects Covered */}
          {subjects.length > 0 && (
          <section>
            <h3 className="text-xs font-bold tracking-wider uppercase text-muted-foreground mb-3">Subjects Covered</h3>
            <div className="flex flex-wrap gap-2">
              {subjects.map((s) => (
                <span
                  key={s}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground"
                >
                  {s}
                </span>
              ))}
            </div>
          </section>
          )}

          {/* This Course Includes */}
          <section>
            <h3 className="text-xs font-bold tracking-wider uppercase text-muted-foreground mb-3">
              This Course Includes
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {includes.map((it) => (
                <div key={it.label} className="rounded-2xl border border-border bg-card p-4">
                  <it.icon className="h-5 w-5 text-primary mb-2" />
                  <p className="text-[11px] text-muted-foreground">{it.label}</p>
                  <p className="text-sm font-bold text-foreground mt-0.5">{it.value}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Enrolled progress (only if enrolled) */}
          {enrolled && (
            <section className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div>
                  <p className="text-sm font-bold text-foreground">Your progress</p>
                  <p className="text-xs text-muted-foreground">
                    {completedCount} of {totalLessons} lessons completed
                  </p>
                </div>
                <button
                  onClick={() => navigate(`/courses/${course.slug}/learn`)}
                  className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:bg-primary-dark transition-colors"
                >
                  Continue <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-2 bg-secondary transition-all" style={{ width: `${progressPercent}%` }} />
              </div>
            </section>
          )}

          {/* BOOST Scholarship Strip */}
          {SHOW_BOOST && (
          <section className="relative overflow-hidden rounded-2xl bg-vidhigya-purple text-white">
            <div className="absolute inset-0 grid-texture opacity-50" />
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-vidhigya-orange/20 blur-3xl" />
            <div className="relative px-5 py-6 sm:px-6 sm:py-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <span className="inline-flex items-center rounded-full bg-vidhigya-orange px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                    {boost.card.badge}
                  </span>
                  <h3 className="mt-3 font-display text-xl font-extrabold leading-tight sm:text-2xl">
                    {boost.card.title}
                  </h3>
                  <p className="mt-2 text-sm text-white/85">
                    Up to <span className="font-bold text-vidhigya-orange">{boost.card.scholarship}</span>. Open to {boost.card.classRange}. Just{" "}
                    <span className="font-bold text-vidhigya-orange">₹{boost.priceInr}</span> to register.
                  </p>
                  {boost.examDateLabels.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {boost.examDateLabels.map((d, i) => (
                        <span key={d} className="inline-flex items-center gap-2">
                          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{d}</span>
                          {i < boost.examDateLabels.length - 1 && <span aria-hidden="true" className="text-white/40">•</span>}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-left sm:text-right">
                  <Link
                    to="/boost"
                    className="inline-flex items-center gap-2 rounded-lg bg-vidhigya-orange px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-vidhigya-orange-dark"
                  >
                    {boost.card.ctaLabel} <ArrowRight className="h-4 w-4" />
                  </Link>
                  {boost.applyBeforeLabel && (
                    <p className="mt-2 text-[11px] text-white/70">{boost.applyBeforeLabel}</p>
                  )}
                </div>
              </div>
            </div>
          </section>
          )}

          {/* Know More Details */}
          <section className="rounded-2xl border border-border bg-white p-5 space-y-4">
            <h3 className="font-display text-lg font-black text-foreground">Know More Details</h3>

            {course.description_html ? (
              <div
                className="prose prose-sm max-w-none prose-headings:font-display prose-headings:text-foreground prose-headings:mt-6 prose-p:text-foreground prose-strong:text-foreground prose-li:text-foreground [&_p:empty]:block [&_p:empty]:h-4 [&_table]:block [&_table]:w-full [&_table]:max-w-full [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:my-3 [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(course.description_html) }}
              />
            ) : (
              <>
                <div>
                  <p className="text-sm font-bold text-foreground">{course.name} — Vidhigya</p>
                  <p className="text-xs text-primary mt-1">
                    {mode} Classroom Program · {category}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                  <DetailRow label="Course Name" value={course.name} />
                  {educationLevel && <DetailRow label="For" value={educationLevel} />}
                  <DetailRow label="Mode" value={`${mode} Classroom Coaching`} />
                  <DetailRow label="Centres" value="Indore, Delhi, Noida, Bhopal, Ranchi, Bilaspur, Gwalior, Prayagraj" icon={MapPin} />
                  <DetailRow label="Target Exam" value={category} />
                  <DetailRow label="Admission Process" value="Direct / BOOST" icon={BadgeCheck} />
                </div>

                <div>
                  <p className="text-sm font-bold text-foreground mb-1.5">Fee Structure:</p>
                  {hasPrice ? (
                    <p className="text-xs text-foreground">
                      {course.price_label === "starting_from" ? "Starting Fee" : "Actual Fee"} (Incl. GST):{" "}
                      <span className="font-bold text-primary">₹{price.toLocaleString("en-IN")}/-</span>{" "}
                      {course.has_multiple_offerings && (
                        <span className="text-muted-foreground">[Fees may vary from centre to centre]</span>
                      )}
                    </p>
                  ) : (
                    <p className="text-xs text-foreground">
                      <Link to="/contact" className="font-bold text-primary hover:underline">
                        Contact us for fees
                      </Link>
                    </p>
                  )}
                </div>
              </>
            )}

            <div>
              <p className="text-sm font-bold text-foreground mb-2">Why Choose this Batch at Vidhigya?</p>
              <ul className="space-y-1.5">
                {whyChoose.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-sm text-foreground">
                    <CheckCircle2 className="h-4 w-4 text-secondary mt-0.5 shrink-0" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>


          {/* Curriculum (if any) */}
          {chapters.length > 0 && (
            <section>
              <h3 className="font-display text-xl font-black text-foreground mb-3">Curriculum</h3>
              <div className="space-y-3">
                {chapters.map((ch, i) => (
                  <div key={ch.id} className="rounded-2xl border border-border bg-card overflow-hidden">
                    <button
                      onClick={() => setExpandedChapter(expandedChapter === i ? -1 : i)}
                      className="flex items-center justify-between w-full px-4 py-3 hover:bg-muted/30 transition-colors"
                    >
                      <span className="text-sm font-bold text-foreground text-left">{ch.title}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground">{ch.lessons.length} lessons</span>
                        <ChevronDown
                          className={`h-4 w-4 text-muted-foreground transition-transform ${expandedChapter === i ? "rotate-180" : ""}`}
                        />
                      </div>
                    </button>
                    {expandedChapter === i && (
                      <div className="border-t border-border px-4 py-2 space-y-1">
                        {ch.lessons.map((l) => {
                          const isDone = completedSlugs.has(l.slug);
                          return (
                            <div key={l.id} className="flex items-center gap-2 text-sm py-2 pl-2">
                              {isDone ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-secondary" />
                              ) : enrolled || l.is_free_preview ? (
                                <Play className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                              <span
                                className={`flex-1 ${isDone ? "text-muted-foreground line-through" : "text-foreground"}`}
                              >
                                {l.title}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {Math.round(l.duration_seconds / 60)} min
                              </span>
                              {l.is_free_preview && (
                                <span className="rounded-full bg-secondary/10 px-2 py-0.5 text-[10px] font-bold text-secondary">
                                  FREE
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* PDFs */}
          {pdfs.length > 0 && (
            <section>
              <h3 className="font-display text-xl font-black text-foreground mb-3">PDF Notes</h3>
              <div className="space-y-2">
                {pdfs.map((pdf) => (
                  <div key={pdf.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                      <FileText className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-foreground truncate">{pdf.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        PDF{pdf.size_bytes ? ` · ${formatBytes(pdf.size_bytes)}` : ""}
                      </p>
                    </div>
                    {enrolled ? (
                      <a
                        href={pdf.file_url}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:bg-primary-dark transition-colors shrink-0"
                      >
                        Download
                      </a>
                    ) : (
                      <span className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-muted-foreground shrink-0">
                        <Lock className="h-3.5 w-3.5" /> Enroll
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}


        </div>

        {/* RIGHT COLUMN */}
        <aside className="lg:sticky lg:top-24 self-start space-y-4">
          {/* Banner + payment card */}
          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
            <div className="bg-gradient-to-br from-[hsl(var(--navy))] to-[hsl(var(--navy2))] flex items-center justify-center overflow-hidden">
              {course.thumbnail_url ? (
                <img src={course.thumbnail_url} alt={course.name} className="w-full h-auto object-contain" />
              ) : (
                <div className="text-center text-white px-4 aspect-[4/3] flex flex-col items-center justify-center w-full">
                  <p className="font-display text-3xl font-black text-primary">{category}</p>
                  <p className="font-display text-xl font-black mt-1">{course.name}</p>
                </div>
              )}
            </div>

            <div className="p-5 space-y-4">
              {hasPrice ? (
              <>
              {/* Price */}
              <div className="flex items-baseline gap-2 flex-wrap">
                {course.price_label === "starting_from" && (
                  <span className="text-xs font-semibold text-muted-foreground">Starting from</span>
                )}
                {course.resolved_original_price && course.resolved_original_price > price && (
                  <span className="text-sm text-muted-foreground line-through">
                    ₹{Number(course.resolved_original_price).toLocaleString("en-IN")}
                  </span>
                )}
                <span className="font-display text-2xl font-black text-foreground">₹{price.toLocaleString("en-IN")}</span>
                {discount > 0 && <span className="text-xs font-bold text-destructive">{discount}% Off</span>}
              </div>
              {course.has_multiple_offerings && (
                <p className="text-[11px] text-muted-foreground -mt-2">Fees may vary by centre</p>
              )}

              <div className="border-t border-border pt-4">
                <p className="text-sm font-bold text-foreground mb-3">Payment Details</p>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Price</span>
                    <span className="text-foreground">₹{price.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Coupon Discount</span>
                    <span className="text-foreground">- ₹0</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 mt-2">
                    <span className="font-bold text-foreground">Total Payable</span>
                    <span className="font-bold text-foreground">₹{price.toLocaleString("en-IN")}.00</span>
                  </div>
                </div>
              </div>
              </>
              ) : (
                <div>
                  <p className="font-display text-lg font-black text-foreground">Fees on request</p>
                  <Link to="/contact" className="text-xs font-semibold text-primary hover:underline">
                    Contact us for fees & batch details
                  </Link>
                </div>
              )}

              <button
                id="cta-enroll-course-detail"
                onClick={handleEnrollClick}
                className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:opacity-90 transition-opacity"
              >
                {enrolled ? "Continue Learning" : hasPrice ? "Enroll Now" : "Enquire Now"}
              </button>

              {/* Trust strip */}
              <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5" /> Safe and secure payment · 100% authentic
              </p>
            </div>
          </div>

          {/* Course Includes */}
          {selectedServices.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="font-display text-sm font-black text-center text-foreground mb-4">Course Includes</p>
              <div className="grid grid-cols-3 gap-3">
                {selectedServices.map((s) => (
                  <div key={s.key} className="flex flex-col items-center text-center gap-1.5">
                    <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                      <s.icon className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-[10px] font-semibold text-foreground leading-tight">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

        </aside>
      </div>

      {/* Enrollment enquiry + payment dialog */}
      <CourseEnquiryDialog
        open={enrollOpen}
        onOpenChange={setEnrollOpen}
        course={{ id: course.id, name: course.name, price: course.resolved_price, centreId: studentCentreId ?? undefined }}
      />

      {/* Sticky mobile enroll bar — desktop already has the sticky right-column CTA */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground leading-none">{hasPrice ? "Total Payable" : "Fees"}</p>
            <p className="font-display text-lg font-black text-foreground leading-tight">
              {hasPrice ? `₹${price.toLocaleString("en-IN")}` : "On request"}
            </p>
          </div>
          <button
            id="cta-enroll-course-detail-mobile"
            onClick={handleEnrollClick}
            className="shrink-0 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:opacity-90 transition-opacity"
          >
            {enrolled ? "Continue Learning" : hasPrice ? "Enroll Now" : "Enquire Now"}
          </button>
        </div>
      </div>
    </div>
  );
};

const DetailRow = ({ label, value, icon: Icon }: { label: string; value: string; icon?: typeof Video }) => (
  <div className="flex items-start gap-1.5">
    {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />}
    <p className="text-foreground">
      <span className="font-bold">{label}:</span> <span className="text-muted-foreground">{value}</span>
    </p>
  </div>
);

export default CourseDetailPage;
