import { Link } from "react-router-dom";
import { LuCheck as Check, LuShield as Shield, LuCircleHelp as HelpCircle, LuChevronDown as ChevronDown, LuPhone as Phone, LuScale as Scale, LuGavel as Gavel, LuBriefcase as Briefcase, LuLandmark as Landmark, LuArrowRight as ArrowRight, LuUsers as Users, LuMonitorSmartphone as MonitorSmartphone } from "react-icons/lu";
import { useState } from "react";
import pricingHero from "@/assets/pricing-hero.webp";
import { FloatingIcons, DotTexture, GlowBlob } from "@/components/vidhigya/VidhigyaDecor";
import Seo from "@/components/Seo";
import { PHONE_HQ } from "@/data/centres";

// Vidhigya's brochures publish no course fees (KB §0 rule 2, §7 #15), so this page lists the programmes
// (KB §3.1, §3.6, §3.7) and routes every fee question to the team instead of showing prices.
const PricingPage = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const programmes = [
    {
      name: "CLAT & AILET",
      tagline: "UG law entrances",
      icon: Scale,
      exam: "law-ug",
      popular: true,
      features: [
        "Aspire — 2 Years Classroom Program (Class 11th & 12th)",
        "Vision+ — 2 Years Intensive Classroom Program (Class 11th & 12th)",
        "Target — 1 Year Classroom Program (Class 12th)",
        "Vision — 1 Year Classroom Program (after Class 12th)",
        "Rapid — Short Term Program (CLAT Crash Course)",
      ],
    },
    {
      name: "CLAT PG",
      tagline: "Vidhigya AfterCollege — LL.M. entrances",
      icon: Gavel,
      exam: "law-pg",
      popular: false,
      features: [
        "Live & interactive classes with recorded sessions for revision",
        "Weekly online & offline mock tests",
        "ClatifAI — AI-based score analysis",
        "Regular 1:1 mentorship every Saturday",
        "Telegram doubt-clearing groups with mentors",
      ],
    },
    {
      name: "IPMAT",
      tagline: "From School to IIM",
      icon: Briefcase,
      exam: "management",
      popular: false,
      features: [
        "IPMAT Indore & Rohtak, JIPMAT, NPAT, SET and more",
        "21 concept & practice modules",
        "Weekly full-length, sectional and topic tests",
        "Saanidhya personal mentorship",
        "Training for Written Aptitude Test & Personal Interview",
      ],
    },
    {
      name: "CUET",
      tagline: "From School to Central University",
      icon: Landmark,
      exam: "cuet",
      popular: false,
      features: [
        "Language, domain subject and General Test preparation",
        "19 concept & practice modules",
        "Daily current affairs tests and GKuiz weekly quiz",
        "Saanidhya personal mentorship",
        "End-to-end counselling support",
      ],
    },
  ];

  const guarantees = [
    { icon: Shield, title: "7-day refund window", desc: "Course fee refunds are available only till the 7th day from course commencement — no exceptions." },
    { icon: Users, title: "Classroom programmes", desc: "1-year, 2-year and short-term classroom programmes at Vidhigya centres." },
    { icon: MonitorSmartphone, title: "Online programmes", desc: "Online Distance Learning and online classroom programmes through the Vidhigya App & Portal." },
  ];

  const faqs = [
    {
      q: "How do I find out the fees for a programme?",
      a: `Call us on ${PHONE_HQ}, email info@vidhigya.in or send an enquiry from the contact page. Our team will share the current fees and batch details for the programme and centre you choose.`,
    },
    {
      q: "Which programme is right for me?",
      a: "For CLAT, Aspire and Vision+ are 2-year programmes for students in Class 11th & 12th, Target is a 1-year programme for Class 12th, Vision is a 1-year programme after Class 12th, and Rapid is a short-term crash course. Separate programmes cover CLAT PG, IPMAT and CUET — contact us and we'll help you choose.",
    },
    { q: "Is there a refund policy?", a: "We refund course fees only till the 7th day from the date of course commencement — applicable to every course and phase, with no exceptions.\n\nIf you join late, miss classes, or never attend a single session, the refund window still closes on the 7th day. Refunds are only possible out of the First Installment and before the dates stated in the Information Bulletin. No refund is allowed from the Second Installment, and no refund is given if you leave after the last refund date.\n\nRequests must be submitted in hard copy (fax, phone, SMS, or mobile requests are not accepted) personally or by post to: Account Manager, Vidhigya, Tulsi Tower, Geeta Bhawan Sq., A.B. Road, Indore (M.P.). Include your name, roll number, course, original receipt, ID card, and full bank details (bank name, account number, branch, and account holder name). Once the application is received and verified, refund is initiated within 10–15 working days. For any legal dispute, jurisdiction is Indore (Madhya Pradesh) only." },
  ];

  return (
    <div className="bg-background">
      <Seo
        title="Programmes & Fees | Vidhigya"
        description="Vidhigya programmes for CLAT, AILET, CLAT PG, IPMAT and CUET. Contact us for current fees and batch details."
        path="/pricing"
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-[hsl(var(--navy))] py-16 md:py-24 text-white">
        <img src={pricingHero} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--navy))]/85 via-[hsl(var(--navy2))]/75 to-[hsl(222,47%,15%)]/90" />
        <FloatingIcons defaultTone="white" />
        <DotTexture tone="white" className="opacity-30 decor-fade" />
        <div className="container relative z-10 mx-auto px-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-pill border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-bold text-white backdrop-blur">
            <Phone className="h-3.5 w-3.5" /> Fees on request
          </span>
          <h1 className="mt-6 text-4xl font-black font-display text-white md:text-6xl">
            Programmes for <span className="text-[hsl(var(--vidhigya-orange))]">every aspirant</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-white/85 md:text-lg">
            CLAT, AILET, CLAT PG, IPMAT and CUET. Tell us which exam you're preparing for and our team will share
            current fees and batch details.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/contact"
              className="rounded-pill bg-white px-6 py-3 text-sm font-bold text-[hsl(var(--navy))] hover:opacity-90 transition-opacity"
            >
              Contact us for fees
            </Link>
            <a
              href={`tel:${PHONE_HQ.replace(/\s/g, "")}`}
              className="rounded-pill border border-white/40 px-6 py-3 text-sm font-bold text-white hover:bg-white/10 transition-colors"
            >
              Call {PHONE_HQ}
            </a>
          </div>
        </div>
      </section>

      {/* Programmes */}
      <section className="py-16 md:py-20">
        <div className="container mx-auto px-4">
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {programmes.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.name}
                  className={`relative flex flex-col rounded-2xl border p-8 transition-transform hover:-translate-y-1 ${
                    p.popular ? "border-primary bg-card shadow-blue" : "border-border bg-card shadow-sm"
                  }`}
                >
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent">
                    <Icon className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <h3 className="mt-4 text-xl font-bold font-display text-foreground">{p.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{p.tagline}</p>
                  <ul className="mt-6 flex-1 space-y-3">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                        <span className="text-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/contact"
                    className={`mt-8 block rounded-pill py-3 text-center text-sm font-bold transition-colors ${
                      p.popular
                        ? "bg-gradient-to-r from-primary to-accent text-primary-foreground hover:opacity-90"
                        : "border border-border text-foreground hover:bg-primary/5"
                    }`}
                  >
                    Contact us for fees
                  </Link>
                  <Link
                    to={`/courses?exam=${p.exam}`}
                    className="mt-3 inline-flex items-center justify-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    View courses <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guarantees */}
      <section className="bg-card py-16">
        <div className="container mx-auto px-4">
          <div className="grid gap-6 md:grid-cols-3">
            {guarantees.map((g) => {
              const Icon = g.icon;
              return (
                <div key={g.title} className="rounded-2xl border border-border bg-background p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="mt-4 font-bold font-display text-foreground">{g.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{g.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-card py-16 md:py-20">
        <div className="container mx-auto max-w-3xl px-4">
          <div className="text-center">
            <h2 className="text-3xl font-black font-display text-foreground md:text-4xl">Fees & Admission FAQs</h2>
            <p className="mt-2 text-muted-foreground">Got questions? We've got answers.</p>
          </div>
          <div className="mt-10 space-y-3">
            {faqs.map((f, i) => (
              <div key={f.q} className="overflow-hidden rounded-xl border border-border bg-background">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                >
                  <span className="flex items-center gap-3 font-semibold text-foreground">
                    <HelpCircle className="h-4 w-4 text-primary" />
                    {f.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-muted-foreground transition-transform ${openFaq === i ? "rotate-180" : ""}`}
                  />
                </button>
                {openFaq === i && (
                  <div className="border-t border-border px-5 py-4 text-sm text-muted-foreground">{f.a}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 md:py-20">
        <div className="container mx-auto px-4">
          <div className="rounded-3xl bg-gradient-to-br from-primary to-accent p-10 text-center md:p-16">
            <h2 className="text-3xl font-black font-display text-primary-foreground md:text-4xl">
              Ready to start your prep journey?
            </h2>
            <p className="mt-3 text-primary-foreground/80">
              Talk to our team about the right programme, current fees and the next batch at a centre near you.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/contact"
                className="rounded-pill bg-primary-foreground px-6 py-3 text-sm font-bold text-primary hover:opacity-90 transition-opacity"
              >
                Contact Us
              </Link>
              <Link
                to="/courses"
                className="rounded-pill border border-primary-foreground/40 px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-primary-foreground/10 transition-colors"
              >
                Browse Courses
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default PricingPage;
