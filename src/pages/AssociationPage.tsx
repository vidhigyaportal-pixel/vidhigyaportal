import { Link } from "react-router-dom";
import { LuBuilding2 as Building2, LuHandshake as Handshake, LuGraduationCap as GraduationCap, LuEarth as Globe2, LuAward as Award, LuArrowRight as ArrowRight, LuUsers as Users, LuSparkles as Sparkles } from "react-icons/lu";
import associationHero from "@/assets/association-hero.webp";
import { FloatingIcons, DotTexture, GlowBlob } from "@/components/vidhigya/VidhigyaDecor";
import Seo from "@/components/Seo";

// Institutions whose people have advised or visited Vidhigya, as printed in the brochures (KB §2.1, §2.3).
const partners = [
  { name: "NLSIU Bengaluru", type: "Institute" },
  { name: "NLIU Bhopal", type: "Institute" },
  { name: "HNLU Raipur", type: "Institute" },
  { name: "IIM Indore", type: "Institute" },
  { name: "Jindal Global Law School", type: "Institute" },
  { name: "Shardul Amarchand Mangaldas", type: "Law firm" },
  { name: "Scriboard", type: "Law firm" },
];

const partnerTypes = [
  {
    icon: GraduationCap,
    title: "Universities & Institutes",
    description:
      "Professors from NLSIU Bengaluru, NLIU Bhopal, HNLU Raipur, IIM Indore and Jindal Global Law School have visited Vidhigya and met its students. Vidhigya was inaugurated in 2014 by Prof. (Dr.) R. Venkata Rao, then Vice-Chancellor of NLSIU Bengaluru.",
  },
  {
    icon: Building2,
    title: "Schools",
    description:
      "In 2015 Vidhigya introduced Debattle — parliamentary debates in schools. Schools can partner with us for debates and career sessions on law and management.",
  },
  {
    icon: Globe2,
    title: "Legal Professionals",
    description:
      "The Vidhigya Law Summit brings guest masterclasses by industry legal experts. Esteemed visitors to Vidhigya include partners from Shardul Amarchand Mangaldas and Scriboard.",
  },
  {
    icon: Handshake,
    title: "Advisory Board",
    description:
      "Shri V.K. Maheshwari (Former Registrar General, Uttarakhand High Court) and Dr. S.G. Sreejith (Professor & Executive Dean, Jindal Global Law School) are advisory board members of Vidhigya.",
  },
];

const benefits = [
  "Debattle parliamentary debates for your students",
  "Guest sessions and masterclasses at the Vidhigya Law Summit",
  "Career guidance on law, management and CUET pathways",
  "Vidhigya India Open Mocks for your students",
  "Sessions led by Vidhigya's NLU-alumni faculty",
];

const AssociationPage = () => {
  return (
    <div className="bg-background">
      <Seo
        title="Associations & Partnerships | Vidhigya"
        description="Vidhigya's associations with law schools, IIM Indore, legal professionals and schools — advisors, Law Summit speakers and Debattle school debates."
        path="/association"
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-[hsl(var(--navy))] py-20 text-white">
        <img src={associationHero} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--navy))]/85 via-[hsl(var(--navy2))]/75 to-[hsl(222,47%,15%)]/90" />
        <FloatingIcons defaultTone="white" />
        <DotTexture tone="white" className="opacity-30 decor-fade" />
        <div className="container relative z-10 mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 mb-6 backdrop-blur">
            <Sparkles className="h-4 w-4 text-[hsl(var(--vidhigya-orange))]" />
            <span className="text-xs font-bold uppercase tracking-wider text-white">Partner with Vidhigya</span>
          </div>
          <h1 className="font-display text-4xl md:text-6xl font-black text-white mb-4">
            Our <span className="text-[hsl(var(--vidhigya-orange))]">Association</span>
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-white/85">
            Since 2014, Vidhigya has worked with law schools, legal professionals and schools to bring students closer to the world of law and management.
          </p>
        </div>
      </section>

      {/* Partner logos */}
      <section className="py-12 border-y border-border bg-card/50">
        <div className="container mx-auto px-4">
          <p className="text-center text-xs font-bold uppercase tracking-widest text-muted-foreground mb-6">
            Advisors &amp; esteemed visitors from
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {partners.map((p) => (
              <div
                key={p.name}
                className="rounded-pill border border-border bg-background px-4 py-2 text-sm font-bold text-foreground"
              >
                {p.name}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Partner Types */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="font-display text-3xl md:text-4xl font-black text-foreground mb-3">
              Who we associate with
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              From national law universities to schools — partnerships that put students first.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {partnerTypes.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl border border-border bg-card p-6 hover:border-primary/40 hover:shadow-lg transition-all"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent mb-4">
                  <p.icon className="h-6 w-6 text-primary-foreground" />
                </div>
                <h3 className="font-display text-xl font-bold text-foreground mb-2">{p.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{p.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="py-20 bg-card/40 border-y border-border">
        <div className="container mx-auto px-4">
          <div className="grid gap-12 md:grid-cols-2 items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 mb-4">
                <Award className="h-4 w-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider text-primary">Partner Benefits</span>
              </div>
              <h2 className="font-display text-3xl md:text-4xl font-black text-foreground mb-4">
                What partners get with Vidhigya
              </h2>
              <p className="text-muted-foreground mb-6">
                We bring our faculty, mentors and programmes — partners bring students and reach.
              </p>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-pill bg-gradient-to-r from-primary to-accent px-6 py-3 text-sm font-bold text-primary-foreground shadow-blue hover:opacity-90 transition-opacity"
              >
                Become a partner
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <ul className="space-y-3">
              {benefits.map((b) => (
                <li
                  key={b}
                  className="flex items-start gap-3 rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Users className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <span className="text-sm font-medium text-foreground">{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="rounded-3xl bg-gradient-to-br from-primary to-accent p-10 md:p-14 text-center">
            <h2 className="font-display text-3xl md:text-4xl font-black text-primary-foreground mb-3">
              Let's build the future of learning, together.
            </h2>
            <p className="text-primary-foreground/80 mb-8 max-w-xl mx-auto">
              Schools, institutes and organisations — write to us to start a partnership conversation.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                to="/contact"
                className="rounded-pill bg-primary-foreground px-6 py-3 text-sm font-bold text-primary hover:opacity-90 transition-opacity"
              >
                Contact Partnerships
              </Link>
              <Link
                to="/about"
                className="rounded-pill border border-primary-foreground/40 px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-primary-foreground/10 transition-colors"
              >
                About Vidhigya
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AssociationPage;
