import { Link } from "react-router-dom";
import Seo from "@/components/Seo";
import { buttonVariants } from "@/components/ui/button";
import { founders, initialsOf, instituteFacts } from "@/content/vidhigya/about";
import { useLeadership } from "@/hooks/useSiteContent";

export default function AboutPage() {
  const { profiles } = useLeadership();
  // CMS rows win; brochure founders fill in until the CMS has leadership rows.
  const leaders = profiles.filter((p) => p.is_active).length
    ? profiles
        .filter((p) => p.is_active)
        .map((p) => ({ slug: p.slug, name: p.name, title: p.title ?? "", credentials: p.headline ?? "", photo: p.hero_photo_url }))
    : founders.map((f) => ({
        slug: f.slug,
        name: f.name,
        title: f.title,
        credentials: `${f.credentials} · ${f.experienceYears} years of experience`,
        photo: null as string | null,
      }));

  return (
    <div>
      <section className="container mx-auto max-w-4xl px-4 py-16 md:py-24">
        <Seo
          title="About Vidhigya"
          description="Vidhigya prepares students for CLAT, AILET, CLAT PG, IPMAT and CUET, with classroom centres across India since 2014."
          path="/about"
        />
        <h1 className="font-display text-4xl font-extrabold md:text-5xl">About Vidhigya</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          Vidhigya has prepared students for law and management entrance exams since {instituteFacts.founded}. It was
          inaugurated by {instituteFacts.inauguratedBy}. Courses cover {instituteFacts.verticals.join(", ")}.
        </p>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Centres: {instituteFacts.centres.join(" · ")}. Head office: {instituteFacts.headOffice}. Corporate
          office: {instituteFacts.corporateOffice}.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/courses" className={buttonVariants()}>Explore courses</Link>
          <Link to="/contact" className={buttonVariants({ variant: "outline" })}>Contact us</Link>
        </div>
      </section>

      <section className="bg-vidhigya-cream py-16">
        <div className="container mx-auto max-w-5xl px-4">
          <h2 className="font-display text-3xl font-extrabold text-vidhigya-purple">Leadership</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {leaders.map((l) => (
              <Link
                key={l.slug}
                to={`/about/${l.slug}`}
                className="group rounded-2xl border border-vidhigya-purple/10 bg-white p-6 transition hover:-translate-y-1 hover:border-vidhigya-orange/40 hover:shadow-lg"
              >
                <div className="h-20 w-20 overflow-hidden rounded-full bg-vidhigya-purple-light grid place-items-center">
                  {l.photo ? (
                    <img src={l.photo} alt={l.name} className="h-full w-full object-cover object-top" loading="lazy" />
                  ) : (
                    <span className="font-display text-2xl font-extrabold text-vidhigya-purple">{initialsOf(l.name)}</span>
                  )}
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-vidhigya-ink group-hover:text-vidhigya-purple">{l.name}</h3>
                {l.title && <p className="text-sm font-semibold uppercase tracking-wide text-vidhigya-orange">{l.title}</p>}
                {l.credentials && <p className="mt-2 text-sm text-vidhigya-mist">{l.credentials}</p>}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
