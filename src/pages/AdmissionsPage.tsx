import { Link } from "react-router-dom";
import admissionsHero from "@/assets/admissions-hero.png";
import { LuGraduationCap as GraduationCap, LuFileText as FileText, LuClipboardCheck as ClipboardCheck, LuTrophy as Trophy, LuHeartHandshake as HeartHandshake, LuCircleCheck as CheckCircle2, LuArrowRight as ArrowRight, LuSparkles as Sparkles, LuUsers as Users } from "react-icons/lu";
import { FloatingIcons, DotTexture, GlowBlob } from "@/components/vidhigya/VidhigyaDecor";
import Seo from "@/components/Seo";

const steps = [
  { icon: GraduationCap, title: "Choose Program", body: "Pick the CLAT, AILET, CLAT PG, IPMAT or CUET programme that fits your stage." },
  { icon: FileText, title: "Send an Enquiry", body: "Fill the enquiry form or call us — a counsellor will get in touch." },
  { icon: ClipboardCheck, title: "Get Fees & Batch Details", body: "Our team shares current fees and the next batch at your centre or online." },
  { icon: CheckCircle2, title: "Confirm Seat", body: "Complete admission and start learning with Vidhigya." },
];

// Who each programme is for — KB §3.1 (CLAT table), §3.6 (IPMAT/CUET), §3.7 (CLAT PG).
const programmesFor = [
  "Class 11th & 12th — Aspire and Vision+ (2-year CLAT programmes)",
  "Class 12th — Target (1-year CLAT programme)",
  "After Class 12th — Vision (1-year CLAT programme)",
  "CLAT crash course — Rapid (short-term programme)",
  "LL.M. aspirants — CLAT PG & AILET PG (Vidhigya AfterCollege)",
  "IPMAT, other integrated BBA/BMS-MBA entrances and CUET (UG)",
];

// Support ecosystem — KB §3.3.
const support = [
  "Saanidhya — exclusive 1-on-1 mentorship by NLU alumni",
  "End-to-End Counsel — support from exam form-filling to final counselling",
  "The Final Mile — training for interviews & WAT",
  "Parents Connect — biometric attendance, real-time score updates, regular PTMs",
];

const AdmissionsPage = () => {
  return (
    <div className="bg-background">
      <Seo
        title="Admissions | Vidhigya"
        description="How to join Vidhigya's CLAT, AILET, CLAT PG, IPMAT and CUET programmes — choose a programme, send an enquiry and get fees and batch details."
        path="/admissions"
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-[hsl(var(--navy))] py-20 md:py-28">
        <img src={admissionsHero} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--navy))]/85 via-[hsl(var(--navy2))]/75 to-[hsl(222,47%,15%)]/90" />
        <FloatingIcons defaultTone="white" />
        <DotTexture tone="white" className="opacity-30 decor-fade" />
        <div
          className="absolute inset-0 opacity-30"
          style={{ background: "radial-gradient(circle at 70% 40%, hsl(24 95% 53% / 0.25) 0%, transparent 60%)" }}
        />
        <div className="container relative z-10 mx-auto px-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-pill border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
            <Sparkles className="h-4 w-4" /> Admissions Open
          </span>
          <h1 className="mt-6 font-display text-4xl font-black text-white md:text-5xl lg:text-6xl">
            Admissions at <span className="gradient-text">Vidhigya</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/80">
            Find the right programme for CLAT, AILET, CLAT PG, IPMAT or CUET, and talk to our team about fees and the
            next batch. A simple 4-step process to join Vidhigya.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 rounded-pill bg-gradient-to-r from-primary to-accent px-7 py-3 text-sm font-bold text-primary-foreground shadow-blue hover:opacity-90"
            >
              Apply Now <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-pill border border-white/30 px-7 py-3 text-sm font-bold text-white hover:bg-white/10"
            >
              <Users className="h-4 w-4" /> Talk to a counsellor
            </Link>
          </div>
        </div>
      </section>

      {/* Steps */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-black text-foreground md:text-4xl">Admission in 4 steps</h2>
            <p className="mt-3 text-base text-muted-foreground">From application to your first class — built to be smooth.</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {steps.map(({ icon: Icon, title, body }, i) => (
              <div
                key={title}
                className="relative rounded-2xl border border-border bg-card p-6 text-center shadow-sm"
              >
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-primary to-accent px-3 py-0.5 text-[10px] font-black text-primary-foreground">
                  STEP {i + 1}
                </div>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                  <Icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-foreground">{title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who it's for & support */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-8">
              <h3 className="font-display text-2xl font-bold text-foreground">Programmes for</h3>
              <ul className="mt-5 space-y-3 text-sm text-foreground">
                {programmesFor.map((e) => (
                  <li key={e} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                    <span>{e}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-border bg-card p-8">
              <h3 className="font-display text-2xl font-bold text-foreground">Support after you join</h3>
              <ul className="mt-5 space-y-3 text-sm text-foreground">
                {support.map((d) => (
                  <li key={d} className="flex items-start gap-2">
                    <HeartHandshake className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-20">
        <div className="container mx-auto px-4">
          <div className="mx-auto max-w-3xl rounded-3xl bg-gradient-to-br from-primary to-accent p-10 text-center text-primary-foreground shadow-blue">
            <Trophy className="mx-auto h-10 w-10" />
            <h2 className="mt-4 font-display text-3xl font-black md:text-4xl">Start your preparation today</h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-primary-foreground/90">
              Talk to our team about the right programme, current fees and the next batch at a centre near you.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-pill bg-white px-7 py-3 text-sm font-bold text-primary transition-transform hover:scale-105"
              >
                Apply Now <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-pill border border-white/40 px-7 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                Talk to counsellor
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AdmissionsPage;
