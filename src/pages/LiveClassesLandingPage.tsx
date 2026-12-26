import { Link } from "react-router-dom";
import liveClassesHero from "@/assets/live-classes-hero.png";
import Seo from "@/components/Seo";
import { LuVideo as Video, LuUsers as Users, LuMessageCircle as MessageCircle, LuHand as Hand, LuCalendar as Calendar, LuCirclePlay as PlayCircle, LuSparkles as Sparkles, LuArrowRight as ArrowRight, LuMic as Mic, LuWifi as Wifi, LuAward as Award, LuClock as Clock, LuBell as Bell, LuSmartphone as Smartphone } from "react-icons/lu";
import { useAppStore } from "@/store/useAppStore";
import { FloatingIcons, DotTexture, GlowBlob } from "@/components/vidhigya/VidhigyaDecor";

// Copy follows the brochures' live-class / mentorship features (KB §3.3, §3.6, §3.7). No class counts,
// batch timings or attendance figures — the brochures don't print them.
const features = [
  {
    icon: Video,
    title: "Live & Interactive Classes",
    description: "Learn live with Vidhigya faculty — concept sessions, practice sessions and revision, from anywhere.",
  },
  {
    icon: Hand,
    title: "Raise Hand & Ask Live",
    description:
      "Get your doubts answered in real-time. Raise your hand and your educator will unmute you to discuss live.",
  },
  {
    icon: MessageCircle,
    title: "Doubt Clearing Groups",
    description: "Exclusive Telegram groups with mentors, plus regular doubt-clearing sessions after each topic.",
  },
  {
    icon: PlayCircle,
    title: "Recorded Lectures for Revision",
    description: "Missed a class? Sessions are recorded so you can revise them as many times as you want.",
  },
  {
    icon: Bell,
    title: "Class Reminders",
    description: "Get reminders before each scheduled class so you never miss a session.",
  },
  {
    icon: Smartphone,
    title: "Vidhigya App & Portal",
    description: "Attend sessions on the Vidhigya app and web portal — phone, tablet or laptop.",
  },
];

const formats = [
  {
    icon: Users,
    title: "Live Classes",
    description:
      "Concept deep-dives, practice sessions and daily & weekly current affairs, taught live by Vidhigya faculty.",
    color: "from-primary to-accent",
  },
  {
    icon: Mic,
    title: "Mock Analysis Sessions",
    description: "Mentors break down each mock question — concepts, strategies and common mistakes.",
    color: "from-secondary to-secondary",
  },
  {
    icon: Award,
    title: "Saanidhya 1:1 Mentorship",
    description:
      "Personal mentorship by NLU alumni to analyse your strengths and weaknesses and plan your preparation.",
    color: "from-accent to-primary",
  },
];

const stats = [
  { value: "Live", label: "Interactive Classes" },
  { value: "1:1", label: "Saanidhya Mentorship" },
  { value: "Recorded", label: "Lectures for Revision" },
  { value: "Telegram", label: "Doubt Groups" },
];

const LiveClassesLandingPage = () => {
  const { user } = useAppStore();

  return (
    <div className="bg-background">
      <Seo
        title="Live Classes | Vidhigya Online"
        description="Attend live, interactive CLAT, AILET, CLAT PG, IPMAT and CUET classes with Vidhigya faculty from anywhere — with recorded lectures, doubt-clearing groups and 1:1 mentorship."
        path="/live-classes"
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-[hsl(var(--navy))] py-20 md:py-28">
        <img
          src={liveClassesHero}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--navy))]/85 via-[hsl(var(--navy2))]/75 to-[hsl(222,47%,15%)]/90" />
        <FloatingIcons defaultTone="white" />
        <DotTexture tone="white" className="opacity-30 decor-fade" />
        <div
          className="absolute inset-0 opacity-30"
          style={{ background: "radial-gradient(circle at 70% 50%, hsl(24 95% 53% / 0.25) 0%, transparent 60%)" }}
        />
        <div
          className="absolute inset-0 opacity-20"
          style={{ background: "radial-gradient(circle at 30% 30%, hsl(38 92% 50% / 0.2) 0%, transparent 50%)" }}
        />
        <div className="container relative z-10 mx-auto px-4 text-center animate-fade-in-up">
          <span className="inline-flex items-center gap-2 rounded-pill bg-white/10 px-4 py-1.5 text-xs font-bold text-white/90 backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" /> Live &amp; interactive classes
          </span>
          <h1 className="mt-5 font-display text-4xl font-black leading-tight text-white md:text-6xl">
            Learn live from <span className="gradient-text">Vidhigya's mentors</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-white/80 md:text-lg">
            Sit in interactive live classes for CLAT, AILET, CLAT PG, IPMAT and CUET, ask doubts in real-time, and
            learn from NLU alumni mentors — from anywhere in India.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={user ? "/my-live-classes" : "/signup"}
              className="inline-flex items-center gap-2 rounded-pill bg-gradient-to-r from-primary to-accent px-7 py-3 text-sm font-bold text-white shadow-blue hover:opacity-90 hover:scale-105 transition-all"
            >
              {user ? "View My Classes" : "Join the Next Class"} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/educators"
              className="inline-flex items-center gap-2 rounded-pill border border-white/20 bg-white/5 px-7 py-3 text-sm font-bold text-white backdrop-blur-sm hover:bg-white/10 transition-colors"
            >
              Meet the Educators
            </Link>
          </div>

          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-4 md:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                <p className="text-2xl font-black text-white md:text-3xl">{s.value}</p>
                <p className="mt-1 text-[11px] font-medium text-white/60 uppercase tracking-wider">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Class Formats */}
      <section className="py-16 md:py-24">
        <div className="container mx-auto px-4">
          <div className="text-center animate-fade-in-up">
            <h2 className="font-display text-3xl font-black text-foreground md:text-4xl">Three ways to learn live</h2>
            <p className="mt-3 text-muted-foreground">Choose the format that suits your learning style</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3 stagger-children">
            {formats.map((f) => (
              <div
                key={f.title}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 hover-lift"
              >
                <div className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${f.color}`}>
                  <f.icon className="h-7 w-7 text-white" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-foreground">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="bg-card py-16 md:py-24">
        <div className="container mx-auto px-4">
          <div className="text-center animate-fade-in-up">
            <h2 className="font-display text-3xl font-black text-foreground md:text-4xl">
              Built for the live experience
            </h2>
            <p className="mt-3 text-muted-foreground">Every feature designed so you never miss a beat</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3 stagger-children">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl border border-border bg-background p-6 hover-lift">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent">
                  <f.icon className="h-6 w-6 text-primary-foreground" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-foreground">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 md:py-24">
        <div className="container mx-auto px-4">
          <div className="text-center animate-fade-in-up">
            <h2 className="font-display text-3xl font-black text-foreground md:text-4xl">How live classes work</h2>
            <p className="mt-3 text-muted-foreground">Joining a class takes one tap</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {[
              {
                icon: Calendar,
                step: "01",
                title: "Check the schedule",
                desc: "See your weekly timetable in your dashboard with one-tap reminders.",
              },
              {
                icon: Bell,
                step: "02",
                title: "Get notified",
                desc: "Get a reminder before each class starts.",
              },
              {
                icon: Wifi,
                step: "03",
                title: "Join in one click",
                desc: "Tap to enter from the web portal or the Vidhigya app, on any device.",
              },
              {
                icon: PlayCircle,
                step: "04",
                title: "Rewatch anytime",
                desc: "Recorded lectures are available for revision.",
              },
            ].map((s) => (
              <div key={s.step} className="relative rounded-2xl border border-border bg-card p-6">
                <span className="absolute -top-3 left-6 rounded-pill bg-gradient-to-r from-primary to-accent px-3 py-0.5 text-[10px] font-black text-white">
                  STEP {s.step}
                </span>
                <s.icon className="mt-3 h-7 w-7 text-primary" />
                <h3 className="mt-3 font-display text-base font-bold text-foreground">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Schedule strip */}
      <section className="bg-card py-12">
        <div className="container mx-auto px-4">
          <div className="rounded-2xl border border-border bg-gradient-to-r from-primary/5 to-accent/5 p-6 md:p-8 flex flex-col md:flex-row items-center gap-6">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent">
              <Clock className="h-7 w-7 text-white" />
            </div>
            <div className="flex-1 text-center md:text-left">
              <h3 className="font-display text-xl font-bold text-foreground">Find a batch that fits you</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Batch timings vary by programme and centre — contact us for the current schedule.
              </p>
            </div>
            <Link
              to={user ? "/my-live-classes" : "/signup"}
              className="rounded-pill bg-gradient-to-r from-primary to-accent px-6 py-2.5 text-sm font-bold text-white shadow-blue hover:opacity-90 transition-opacity"
            >
              {user ? "My Schedule" : "See Pricing"}
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden py-20">
        <div className="absolute inset-0 bg-gradient-to-r from-[hsl(var(--navy))] to-[hsl(var(--navy2))]" />
        <div
          className="absolute inset-0 opacity-20"
          style={{ background: "radial-gradient(circle at 50% 50%, hsl(24 95% 53% / 0.4) 0%, transparent 60%)" }}
        />
        <div className="container relative z-10 mx-auto px-4 text-center animate-fade-in-up">
          <Sparkles className="mx-auto h-8 w-8 text-accent mb-4 animate-pulse" />
          <h2 className="font-display text-3xl font-black text-white md:text-5xl">Your seat is waiting</h2>
          <p className="mt-4 text-lg text-white/90 max-w-lg mx-auto">
            Sign up free and join your first live class today.
          </p>
          <Link
            to={user ? "/my-live-classes" : "/signup"}
            className="mt-8 inline-flex items-center gap-2 rounded-pill bg-gradient-to-r from-primary to-accent px-10 py-4 text-lg font-bold text-white shadow-blue hover:opacity-90 hover:scale-105 transition-all"
          >
            {user ? "Open My Live Classes" : "Join Free"} <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default LiveClassesLandingPage;
