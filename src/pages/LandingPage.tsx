import { Link } from "react-router-dom";
import { LuArrowRight as ArrowRight, LuBookOpen as BookOpen, LuUsers as Users, LuAward as Award, LuMapPin as MapPin, LuGraduationCap as GraduationCap, LuSparkles as Sparkles, LuTrophy as Trophy, LuQuote as Quote, LuPlay as Play, LuStar as Star, LuShieldCheck as ShieldCheck, LuTarget as Target, LuHeadphones as Headphones, LuAtom as Atom, LuStethoscope as Stethoscope, LuSprout as Sprout, LuCircleCheck as CheckCircle2, LuMicroscope as Microscope, LuClipboardCheck as ClipboardCheck, LuBrain as Brain, LuLightbulb as Lightbulb, LuFlaskConical as FlaskConical, LuCalculator as Calculator, LuPenTool as PenTool, LuChartColumn as BarChart3, LuBuilding2 as Building2 } from "react-icons/lu";
import VidhigyaButton from "@/components/vidhigya/VidhigyaButton";
import { trackCtaClick } from "@/lib/metaPixel";
import VidhigyaCard from "@/components/vidhigya/VidhigyaCard";
import VidhigyaStat from "@/components/vidhigya/VidhigyaStat";
import VidhigyaBadge from "@/components/vidhigya/VidhigyaBadge";
import { GlowBlob, GridTexture, DotTexture, CornerSparkles, FloatingIcons } from "@/components/vidhigya/VidhigyaDecor";
import { useSiteTestimonials, useSiteStats } from "@/hooks/useSiteContent";
import { useCentreCount } from "@/hooks/useCenters";
import ToppersWall from "@/components/landing/ToppersWall";

import CentresShowcase from "@/components/landing/CentresShowcase";
import LandingFAQ from "@/components/landing/LandingFAQ";
import LandingCTAForm from "@/components/landing/LandingCTAForm";
import WelcomeEnquiryPopup from "@/components/landing/WelcomeEnquiryPopup";
import { useLandingHeroBanners } from "@/hooks/useLandingHeroBanners";
import HeroBannerCarousel from "@/components/landing/HeroBannerCarousel";
import AdvantagesGrid from "@/components/landing/AdvantagesGrid";
import { useBoostSettings } from "@/hooks/useBoostSettings";
import Seo, { SITE_URL } from "@/components/Seo";

const iconMap: Record<string, any> = {
  Trophy,
  GraduationCap,
  Star,
  ShieldCheck,
  Award,
  Sparkles,
  Target,
  BookOpen,
  Users,
  Brain,
  Lightbulb,
  BarChart3,
  Building2,
};


import toppersImage from "@/assets/toppers-illustration.jpg";
import indiaMap from "@/assets/india-map.webp";
import appMockup from "@/assets/app-mockup.webp";
import featureMentorship from "@/assets/feature-mentorship.webp";
import featureTrackProgress from "@/assets/feature-track-progress.webp";
import streamJee from "@/assets/stream-jee.webp";
import streamNeet from "@/assets/stream-neet.webp";
import streamPreFoundation from "@/assets/stream-prefoundation.webp";

const streams = [
  {
    img: streamJee,
    title: "JEE",
    subtitle: "IIT-JEE Aspirants",
    tagline: "Cracking JEE (Main) + Advanced with strategy, speed & strong fundamentals.",
    Icon: Atom,
    to: "/courses?exam=jee",
  },
  {
    img: streamNeet,
    title: "NEET",
    subtitle: "Your Dream Doctor Starts Here",
    tagline: "Biology-first preparation by NEET top-rankers' mentors with 360° revision.",
    Icon: Stethoscope,
    to: "/courses?exam=neet",
  },
  {
    img: streamPreFoundation,
    title: "Pre Foundation",
    subtitle: "Class 6 – 10",
    tagline: "Build the early edge for IIT/NEET with concept-deep foundation batches.",
    Icon: Sprout,
    to: "/courses?exam=foundation",
  },
];

const achievements = [
  { value: "Since 2014", label: "Training law aspirants", icon: Award },
  { value: "8", label: "Centres", icon: Building2 },
  { value: "950+", label: "NLU selections (Classroom Programme)", icon: GraduationCap },
  { value: "Indore", label: "Where it all began", icon: ShieldCheck },
];

const pillars = [
  { icon: Users, title: "Master Mentors", desc: "Faculty with high experience of competitive-exam mentoring." },
  {
    icon: BookOpen,
    title: "Legendary Material",
    desc: "Refined every year for the latest CLAT, IPMAT and CUET patterns.",
  },
  { icon: Target, title: "Personal Mentor", desc: "One-to-one mentor for every student — no one studies alone." },
  { icon: Headphones, title: "24×7 Support", desc: "Doubt solving, test analysis, and round-the-clock guidance." },
  { icon: Microscope, title: "Concept Labs", desc: "Live demos and visualisations that make physics & chem stick." },
  {
    icon: ClipboardCheck,
    title: "Track & Improve",
    desc: "Granular analytics on every test, every chapter, every week.",
  },
];

const expertise = [
  {
    Icon: Brain,
    title: "Faculty Depth",
    desc: "IIT & AIIMS alumni faculty trained on the Vidhigya pedagogy — concepts first, application always.",
    bullets: ["IIT alumni mentors", "PhD subject heads", "Trained in JEE/NEET pattern shifts"],
  },
  {
    Icon: PenTool,
    title: "Vidhigya Curriculum",
    desc: "LAWgical Series concept & practice modules — refined every year for new exam patterns.",
    bullets: ["DPPs & sheets", "Sectional + full tests", "Detailed solution videos"],
  },
  {
    Icon: BarChart3,
    title: "Smart Test Engine",
    desc: "Adaptive practice, AI-graded reports and chapter-wise weakness maps to guide your next study hour.",
    bullets: ["Auto-saved attempts", "Subject breakdowns", "Personalised plan"],
  },
];

const getClpFeatures = (centreCount: number) => [
  `Classroom sessions at ${centreCount}+ Vidhigya centers`,
  "Direct interaction with master mentors",
  "Daily doubt sessions & weekly tests",
  "Peer learning with India's top scholars",
  "Mentor pod for every student",
];
const dlpFeatures = [
  "Vidhigya's legendary printed study material",
  "Sectional & full-syllabus tests",
  "Detailed solution PDFs & videos",
  "Self-paced, exam-aligned schedule",
  "Online mentor check-ins every week",
];

const isCentreStat = (label: string) => /centre|center/i.test(label);

const LandingPage = () => {
  const { rows: dbTestimonials } = useSiteTestimonials();
  const { rows: dbStats } = useSiteStats();
  const centreCount = useCentreCount();
  const boost = useBoostSettings();
  const { banners: dbHeroBanners } = useLandingHeroBanners();
  const heroBanners = dbHeroBanners.map((b) => ({ src: b.image_url, alt: b.alt ?? "Vidhigya banner", link: b.link }));
  const liveTestimonials = dbTestimonials.map((t) => ({ name: t.name, rank: t.rank_label ?? "", quote: t.quote }));
  const liveAchievements = (dbStats.length
    ? dbStats.map((s) => ({
        value: s.value + (s.suffix ?? ""),
        label: s.label,
        icon: iconMap[s.icon ?? "Award"] ?? Award,
      }))
    : achievements
  ).map((a) => (isCentreStat(a.label) ? { ...a, value: `${centreCount}+` } : a));

  return (
    <div className="bg-background">
      <Seo
        title="Vidhigya | Courses and Practice Tests"
        description="Explore courses, practice tests and learning resources on Vidhigya."
        path="/"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "EducationalOrganization",
          name: "Vidhigya",
          url: SITE_URL,
          logo: `${SITE_URL}/favicon.png`,
          sameAs: [],
        }}
      />
      <WelcomeEnquiryPopup />
      {/* 1. HERO */}
      <section className="relative bg-vidhigya-purple text-white overflow-hidden">
        <div className="absolute inset-0 grid-texture opacity-60" />
        <GlowBlob color="orange" size="lg" className="-right-32 -top-32" />
        <GlowBlob color="white" size="lg" className="-left-32 -bottom-32" />
        <FloatingIcons defaultTone="white" />

        <div className="relative container mx-auto px-4 py-10 md:py-20 lg:py-24 grid lg:grid-cols-[1fr_1.5fr] gap-8 md:gap-10 items-center">
          <div className="animate-fade-in-up">
            <VidhigyaBadge tone="orange">
              <Sparkles className="h-3 w-3 mr-1" /> Since 2014 · Indore, Madhya Pradesh
            </VidhigyaBadge>
            <h1 className="mt-5 font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold leading-tight">
              Ideal Guidance. <span className="text-vidhigya-orange">Exceptional Results.</span>
            </h1>
            <p className="mt-5 text-base md:text-lg text-white/85 max-w-xl">
              Preparation for CLAT, AILET, CLAT PG, IPMAT and CUET since 2014, from Indore to centres across India.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link id="cta-explore-courses" to="/courses" onClick={() => trackCtaClick("cta-explore-courses")}>
                <VidhigyaButton variant="cta">
                  Explore Courses <ArrowRight className="h-4 w-4" />
                </VidhigyaButton>
              </Link>
              <Link id="cta-enquire-now" to="/contact" onClick={() => trackCtaClick("cta-enquire-now")}>
                <VidhigyaButton variant="ghost-white">Enquire Now</VidhigyaButton>
              </Link>
            </div>

            {/* Trust strip */}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/75">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-vidhigya-orange" /> Since 2014
              </span>
              <span className="flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-vidhigya-orange" /> 950+ NLU selections
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-vidhigya-orange" /> {centreCount}+ Centres
              </span>
            </div>
          </div>

          {heroBanners.length > 0 && (
            <div className="relative animate-fade-in-up-delay-2 max-w-md mx-auto lg:max-w-none w-full">
              <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/20 p-2 shadow-2xl">
                <HeroBannerCarousel banners={heroBanners} />
              </div>
            </div>
          )}
        </div>

        {/* 2. STATS BANNER */}
        <div className="relative border-t border-white/15 bg-white">
          <DotTexture tone="blue" className="opacity-40" />
          <div className="relative container mx-auto px-4 py-6 md:py-8 grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {[
              { Icon: Play, value: "Daily", label: "Live Interactive Sessions" },
              { Icon: BookOpen, value: "10M+", label: "Tests, Papers & Notes" },
              { Icon: Headphones, value: "24×7", label: "Learning Support" },
              { Icon: Building2, value: `${centreCount}+`, label: "Offline Centres" },
            ].map(({ Icon, value, label }) => (
              <div key={label} className="text-center">
                <Icon className="h-5 w-5 mx-auto text-vidhigya-orange mb-1.5" />
                <VidhigyaStat value={value} label={label} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ACHIEVEMENTS */}
      <section className="relative py-10 md:py-16 bg-vidhigya-orange-light/40 section-decor">
        <DotTexture tone="orange" className="opacity-50 decor-fade" />
        <GlowBlob color="orange" size="md" className="right-0 top-0" />
        <div className="relative container mx-auto px-4">
          <div className="flex items-end justify-between flex-wrap gap-4 mb-6 md:mb-8">
            <div>
              <VidhigyaBadge tone="orange">Our Legacy</VidhigyaBadge>
              <h2 className="mt-3 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink">
                Numbers That Speak for Themselves
              </h2>
            </div>
            <Link
              to="/achievements"
              className="text-sm font-semibold text-vidhigya-purple hover:text-vidhigya-orange inline-flex items-center gap-1"
            >
              View Wall of Fame <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {liveAchievements.map((a) => (
              <VidhigyaCard key={a.label} className="relative !p-4 sm:!p-5 text-center">
                <CornerSparkles position="tr" />
                <div className="mx-auto h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-vidhigya-orange/10 flex items-center justify-center">
                  <a.icon className="h-5 w-5 sm:h-6 sm:w-6 text-vidhigya-orange" />
                </div>
                <div className="mt-2.5 font-display text-2xl sm:text-3xl font-extrabold text-vidhigya-purple">
                  {a.value}
                </div>
                <div className="mt-1 text-[11px] sm:text-xs font-medium text-vidhigya-mist">{a.label}</div>
              </VidhigyaCard>
            ))}
          </div>
        </div>
      </section>

      {/* 3b. STREAMS */}
      <section className="relative py-12 md:py-20 bg-white section-decor">
        <FloatingIcons
          defaultTone="blue"
          icons={[
            { Icon: Atom, top: "10%", left: "3%", size: 36, delay: 0, tone: "blue" },
            { Icon: FlaskConical, top: "80%", left: "8%", size: 32, delay: 1.4, tone: "orange" },
            { Icon: Calculator, top: "15%", right: "5%", size: 32, delay: 0.7, tone: "blue" },
            { Icon: Trophy, top: "70%", right: "4%", size: 36, delay: 2, tone: "orange" },
          ]}
        />
        <div className="relative container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-8 md:mb-10">
            <VidhigyaBadge tone="orange">Choose Your Stream</VidhigyaBadge>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink">
              Pick the <span className="text-vidhigya-orange">Path to Your Dream</span>
            </h2>
            <p className="mt-2 text-sm md:text-base text-vidhigya-mist">
              JEE, NEET or Pre Foundation — every stream is engineered for serious scholars and supported by mentors
              who've coached the country's top ranks.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 md:gap-6 stagger-children">
            {streams.map((s) => (
              <Link
                key={s.title}
                to={s.to}
                aria-label={`Explore ${s.title} courses`}
                className="group relative block rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl hover-lift transition-all ring-1 ring-border bg-vidhigya-purple"
              >
                <div className="relative aspect-[4/5] sm:aspect-[3/4] lg:aspect-[4/5]">
                  <img
                    src={s.img}
                    alt={`${s.title} — ${s.subtitle}`}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-vidhigya-purple/95 via-vidhigya-purple/40 to-transparent" />
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 text-vidhigya-purple px-3 py-1.5 text-[11px] font-bold shadow">
                    <s.Icon className="h-3.5 w-3.5 text-vidhigya-orange" /> {s.subtitle}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
                    <div className="font-display text-2xl sm:text-3xl font-extrabold">{s.title}</div>
                    <p className="mt-1.5 text-xs sm:text-sm text-white/85 line-clamp-2">{s.tagline}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-vidhigya-orange">
                      Explore <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. WHY VIDHIGYA — removed */}

      {/* 4b. VIDHIGYA EXPERTISE */}
      <section className="relative py-12 md:py-20 bg-gradient-to-br from-vidhigya-purple-light/50 to-vidhigya-orange-light/30 section-decor">
        <DotTexture tone="blue" className="opacity-30" />
        <GlowBlob color="orange" size="md" className="-right-20 -bottom-20" />
        <div className="relative container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-8 md:mb-10">
            <VidhigyaBadge tone="blue">Vidhigya Expertise</VidhigyaBadge>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink">
              The Three Pillars of a <span className="text-vidhigya-orange">Vidhigya Topper</span>
            </h2>
            <p className="mt-2 text-sm md:text-base text-vidhigya-mist">
              Decades of teaching wisdom, modern test technology and a curriculum sharpened by every JEE & NEET pattern
              shift — all working for one student: you.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-4 md:gap-6 stagger-children">
            {expertise.map((e) => (
              <VidhigyaCard key={e.title} className="relative !p-5 sm:!p-6">
                <CornerSparkles position="tr" tone="blue" />
                <div className="h-12 w-12 rounded-xl bg-vidhigya-purple text-white flex items-center justify-center shadow-blue">
                  <e.Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-vidhigya-ink">{e.title}</h3>
                <p className="mt-2 text-sm text-vidhigya-mist">{e.desc}</p>
                <ul className="mt-4 space-y-1.5">
                  {e.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-xs sm:text-sm text-vidhigya-ink">
                      <CheckCircle2 className="h-4 w-4 text-vidhigya-orange shrink-0 mt-0.5" /> {b}
                    </li>
                  ))}
                </ul>
              </VidhigyaCard>
            ))}
          </div>
        </div>
      </section>

      {/* 6. CLP vs DLP */}
      <section className="relative py-12 md:py-20 bg-vidhigya-purple-light/40 section-decor">
        <GlowBlob color="blue" size="md" className="-left-20 top-10" />
        <GlowBlob color="orange" size="md" className="-right-20 bottom-10" />
        <div className="relative container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto">
            <VidhigyaBadge tone="blue">Teaching Programs</VidhigyaBadge>
            <h2 className="mt-4 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink">
              Two Ways to Learn - the <span className="text-vidhigya-orange">Vidhigya Way</span>
            </h2>
            <p className="mt-3 text-sm md:text-base text-vidhigya-mist">
              Whether you walk into a Vidhigya center or learn from home, the standards stay legendary.
            </p>
          </div>
          <div className="mt-8 md:mt-10 grid md:grid-cols-2 gap-4 sm:gap-6">
            {[
              {
                title: "Classroom Learning Program (CLP)",
                Icon: Users,
                tone: "blue",
                features: getClpFeatures(centreCount),
                desc: `Live classroom sessions at ${centreCount}+ Vidhigya centers, daily doubt sessions and a peer environment built for toppers.`,
                link: "/courses",
              },
              {
                title: "Distance Learning Program (DLP)",
                Icon: BookOpen,
                tone: "orange",
                features: dlpFeatures,
                desc: "Vidhigya's legendary study material, sectional & full tests and detailed solutions — at your own pace.",
                link: "/e-store",
              },
            ].map((p) => (
              <VidhigyaCard key={p.title} className="!p-5 sm:!p-6 flex flex-col h-full">
                <div className="flex items-start gap-4">
                  <div
                    className={`h-12 w-12 sm:h-14 sm:w-14 rounded-xl ${p.tone === "blue" ? "bg-vidhigya-purple" : "bg-vidhigya-orange"} flex items-center justify-center shrink-0`}
                  >
                    <p.Icon className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-vidhigya-ink">{p.title}</h3>
                    <p className="mt-1.5 text-vidhigya-mist text-sm">{p.desc}</p>
                  </div>
                </div>
                <ul className="mt-5 space-y-2 flex-1">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-vidhigya-ink">
                      <CheckCircle2 className="h-4 w-4 text-vidhigya-orange shrink-0 mt-0.5" /> {f}
                    </li>
                  ))}
                </ul>
                <Link
                  to={p.link}
                  className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-vidhigya-purple hover:text-vidhigya-orange"
                >
                  Know More <ArrowRight className="h-4 w-4" />
                </Link>
              </VidhigyaCard>
            ))}
          </div>
        </div>
      </section>

      {/* 6b. Feature Showcase */}
      <section className="py-12 md:py-20 bg-white">
        <div className="container mx-auto px-4 space-y-8 md:space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <VidhigyaBadge tone="orange">Built-In Advantages</VidhigyaBadge>
            <h2 className="mt-4 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink">
              Built for Every Learner's Journey
            </h2>
          </div>
          <AdvantagesGrid fallback={[
            { image_url: featureMentorship, link_url: "#lead-form", alt_text: "Personal Mentorship — One-to-one attention, stronger concepts, better results" },
            { image_url: featureTrackProgress, link_url: "/dashboard", alt_text: "Track Progress. Improve Faster — Real-time academic insights" },
          ]} />
        </div>
      </section>

      {/* 7. BOOST */}
      <section className="py-12 md:py-16 bg-vidhigya-purple text-white relative overflow-hidden">
        <div className="absolute inset-0 grid-texture opacity-50" />
        <GlowBlob color="orange" size="lg" className="-right-20 -top-20" />
        <FloatingIcons
          defaultTone="white"
          icons={[
            { Icon: Trophy, top: "20%", left: "5%", size: 36, tone: "white" },
            { Icon: Sparkles, top: "70%", left: "12%", size: 28, delay: 1, tone: "white" },
            { Icon: Lightbulb, top: "30%", right: "10%", size: 32, delay: 0.6, tone: "white" },
          ]}
        />
        <div className="relative container mx-auto px-4 grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <VidhigyaBadge tone="orange">{boost.card.badge}</VidhigyaBadge>
            <h2 className="mt-4 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold leading-tight">
              {boost.card.title}
            </h2>
            <p className="mt-4 text-sm md:text-base text-white/85">
              Up to <span className="text-vidhigya-orange font-bold">{boost.card.scholarship}</span>. Open to {boost.card.classRange}. Just{" "}
              <span className="text-vidhigya-orange font-bold">₹{boost.priceInr}</span> to register.
            </p>
            {boost.examDateLabels.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {boost.examDateLabels.map((d, i) => (
                  <span key={d} className="inline-flex items-center gap-2">
                    <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{d}</span>
                    {i < boost.examDateLabels.length - 1 && <span aria-hidden="true" className="text-white/40">•</span>}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="text-center lg:text-right">
            <Link
              id="cta-boost-explore"
              to="/boost"
              onClick={() => trackCtaClick("cta-boost-explore")}
              className="inline-block"
            >
              <VidhigyaButton variant="cta" className="text-base px-8 py-4">
                {boost.card.ctaLabel} <ArrowRight className="h-5 w-5" />
              </VidhigyaButton>
            </Link>
            {boost.applyBeforeLabel && <p className="mt-3 text-xs text-white/70">{boost.applyBeforeLabel}</p>}
          </div>
        </div>
      </section>

      {/* 8. TESTIMONIALS */}
      <section className="relative py-12 md:py-20 bg-vidhigya-orange-light/30 section-decor">
        <DotTexture tone="orange" className="opacity-40 decor-fade" />
        <div className="relative container mx-auto px-4">
          <div className="grid lg:grid-cols-3 gap-6 md:gap-8 items-center mb-10 md:mb-12">
            <div className="lg:col-span-1">
              <VidhigyaBadge tone="orange">Toppers Speak</VidhigyaBadge>
              <h2 className="mt-4 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink">
                Voices of <span className="text-vidhigya-orange">Excellence</span>
              </h2>
              <p className="mt-3 text-sm md:text-base text-vidhigya-mist">
                Students share their experiences with courses, tests and study support.
              </p>
              <Link
                to="/achievements"
                className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-vidhigya-purple hover:text-vidhigya-orange"
              >
                See All Toppers <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="lg:col-span-2">
              <div className="rounded-3xl overflow-hidden shadow-xl aspect-[16/9] bg-vidhigya-cream/40 flex items-center justify-center p-2 sm:p-3">
                <img
                  src={toppersImage}
                  alt="Vidhigya toppers with awards"
                  className="max-h-full max-w-full object-contain"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 stagger-children">
            {liveTestimonials.map((t) => (
              <VidhigyaCard key={t.name} className="relative !p-5">
                <Quote className="h-7 w-7 text-vidhigya-purple/20" />
                <CornerSparkles position="br" />
                <p className="mt-3 text-sm sm:text-base text-vidhigya-ink leading-relaxed">"{t.quote}"</p>
                <div className="mt-5 flex items-center gap-3">
                  <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-vidhigya-purple text-white flex items-center justify-center font-display font-bold text-sm">
                    {t.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </div>
                  <div>
                    <div className="font-display font-bold text-vidhigya-ink text-sm">{t.name}</div>
                    <div className="text-[11px] sm:text-xs font-semibold text-vidhigya-orange">{t.rank}</div>
                  </div>
                </div>
              </VidhigyaCard>
            ))}
          </div>
        </div>
      </section>

      {/* 9. CENTERS */}
      <section className="relative py-12 md:py-20 bg-white section-decor">
        <GridTexture tone="blue" className="opacity-30 decor-fade" />
        <div className="relative container mx-auto px-4 grid lg:grid-cols-2 gap-8 md:gap-12 items-center">
          <div>
            <VidhigyaBadge tone="blue">Pan-India Presence</VidhigyaBadge>
            <h2 className="mt-4 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink leading-tight">
              {centreCount}+ Centres Across <span className="text-vidhigya-orange">India</span>
            </h2>
            <p className="mt-4 text-sm md:text-base text-vidhigya-mist">
              From our head office in Indore to centres across India — find a Vidhigya centre near you and start your journey.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["Indore", "Delhi", "Noida", "Bhopal", "Ranchi", "Prayagraj"].map((c) => (
                <span
                  key={c}
                  className="rounded-full bg-vidhigya-purple-light text-vidhigya-purple px-3 py-1 text-xs font-semibold"
                >
                  <MapPin className="inline h-3 w-3 mr-1" />
                  {c}
                </span>
              ))}
            </div>
            <Link
              id="cta-find-centre"
              to="/centres"
              onClick={() => trackCtaClick("cta-find-centre")}
              className="inline-block mt-7"
            >
              <VidhigyaButton variant="primary">
                Find a Centre <ArrowRight className="h-4 w-4" />
              </VidhigyaButton>
            </Link>
          </div>
          <div className="relative max-w-sm mx-auto lg:max-w-none w-full">
            <div className="aspect-square rounded-3xl bg-gradient-to-br from-vidhigya-purple-light to-vidhigya-orange-light/40 p-6 sm:p-8 flex items-center justify-center relative overflow-hidden">
              <DotTexture tone="blue" className="opacity-40" />
              <img
                src={indiaMap}
                alt="Vidhigya centers across India"
                className="relative h-full w-full object-contain"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 10. APP CTA */}
      <section className="py-14 md:py-16 bg-vidhigya-orange text-white relative overflow-hidden">
        <GlowBlob color="white" size="lg" className="-right-20 -top-20" />
        <GlowBlob color="white" size="md" className="-left-20 -bottom-20" />
        <div className="relative container mx-auto px-4 grid lg:grid-cols-2 gap-8 md:gap-10 items-center">
          <div>
            <VidhigyaBadge tone="gray">Coming Soon</VidhigyaBadge>
            <h2 className="mt-4 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold">
              The Vidhigya App
            </h2>
            <p className="mt-3 text-sm md:text-base text-white/90 max-w-lg">
              Expert faculty, live classes, instant doubt solving, and India's most-loved test series — all in your
              pocket.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 sm:gap-3">
              {["Expert Faculty", "Live Classes", "Doubt Solving", "Test Series"].map((f) => (
                <span
                  key={f}
                  className="rounded-full bg-white/20 px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold"
                >
                  {f}
                </span>
              ))}
            </div>
            <div className="mt-6 inline-flex items-center gap-3 rounded-xl bg-vidhigya-ink px-5 py-3">
              <Play className="h-6 w-6 text-white" />
              <div>
                <div className="text-[10px] uppercase tracking-wide text-white/70">Coming soon on</div>
                <div className="font-display font-bold">Google Play</div>
              </div>
            </div>
          </div>
          <div className="relative flex justify-center">
            <img
              src={appMockup}
              alt="Vidhigya mobile app preview"
              className="h-56 sm:h-72 md:h-80 lg:h-96 w-auto object-contain drop-shadow-2xl"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* 11. Toppers Wall (live from DB) */}
      <ToppersWall />


      {/* 14. Centres Showcase (live from DB) */}
      <CentresShowcase />

      {/* 15. FAQ */}
      <LandingFAQ />

      {/* 16. Final CTA — writes to enquiries */}
      <LandingCTAForm />
    </div>
  );
};

export default LandingPage;
