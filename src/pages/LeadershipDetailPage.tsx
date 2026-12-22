import { Link, useParams, Navigate } from "react-router-dom";
import { LuArrowLeft as ArrowLeft, LuQuote as Quote, LuLoaderCircle as Loader2 } from "react-icons/lu";
import VidhigyaBadge from "@/components/vidhigya/VidhigyaBadge";
import VidhigyaButton from "@/components/vidhigya/VidhigyaButton";
import { founderBySlug, initialsOf } from "@/content/vidhigya/about";
import { useLeader, type LeadershipProfile } from "@/hooks/useSiteContent";
import Seo from "@/components/Seo";

const SECTION = "py-16 md:py-24";
const CONTAINER = "container mx-auto px-4 sm:px-6 lg:px-8";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className="h-px w-12 bg-vidhigya-orange" />
      <span className="text-vidhigya-orange uppercase tracking-[0.25em] text-xs font-bold">{children}</span>
    </div>
  );
}

/** Profile from the CMS, or a minimal one built from the brochure facts. */
function useLeaderProfile(slug: string) {
  const { profile, sections, loading } = useLeader(slug);
  if (profile || loading) {
    return { profile, sections, loading, honorific: ((profile as { honorific?: string } | null)?.honorific ?? "").trim() };
  }
  const founder = founderBySlug(slug);
  if (!founder) return { profile: null, sections, loading, honorific: "" };
  const fallback: LeadershipProfile = {
    id: founder.slug,
    slug: founder.slug,
    name: founder.name,
    title: founder.title,
    hero_photo_url: null,
    headline: founder.credentials,
    pull_quote: null,
    intro: null,
    recognition_text: null,
    tags: null,
    sort_order: 0,
    is_active: true,
  };
  return { profile: fallback, sections, loading, honorific: founder.honorific };
}

export default function LeadershipDetailPage() {
  const { slug = "" } = useParams();
  const { profile, sections, loading, honorific } = useLeaderProfile(slug);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-vidhigya-orange" />
      </div>
    );
  }
  if (!profile) return <Navigate to="/about" replace />;

  const portrait = profile.hero_photo_url;
  const nameParts = profile.name.split(" ");
  const firstName = nameParts.slice(0, -1).join(" ");
  const lastName = nameParts[nameParts.length - 1];
  const displayName = honorific ? `${profile.name} ${honorific}` : profile.name;
  const seoDescription = (profile.intro || profile.headline || `${profile.name} at Vidhigya.`).slice(0, 160);

  return (
    <div className="bg-background">
      <Seo
        title={`${profile.name}${profile.title ? ` — ${profile.title}` : ""} | Vidhigya`}
        raw
        description={seoDescription}
        path={`/about/${slug}`}
        image={portrait ?? undefined}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: profile.name,
          jobTitle: profile.title ?? undefined,
          description: seoDescription,
          worksFor: { "@type": "EducationalOrganization", name: "Vidhigya" },
        }}
      />

      {/* ============= HERO ============= */}
      <section className="relative w-full overflow-hidden bg-vidhigya-purple-dark">
        {portrait && (
          <img
            src={portrait}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-[80%_top] md:object-[75%_center] opacity-40"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-vidhigya-purple-dark via-vidhigya-purple-dark/85 to-vidhigya-purple-dark/30" />
        <div className="absolute -right-32 -top-32 h-[24rem] w-[24rem] rounded-full bg-vidhigya-orange/15 blur-3xl pointer-events-none" />

        <div className={`relative z-10 ${CONTAINER} pt-6`}>
          <Link
            to="/about"
            className="inline-flex items-center gap-2 text-white/85 hover:text-vidhigya-orange text-sm font-medium bg-vidhigya-purple-dark/40 border border-white/15 px-3 py-1.5 rounded-full transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Back to About
          </Link>
        </div>

        <div className={`relative z-10 ${CONTAINER} py-16 md:py-24`}>
          <div className="max-w-3xl text-center md:text-left mx-auto md:mx-0">
            {profile.title && (
              <div className="flex items-center justify-center md:justify-start gap-3 mb-5">
                <span className="h-px w-12 bg-vidhigya-orange" />
                <span className="text-vidhigya-orange uppercase tracking-[0.25em] text-xs font-bold">{profile.title}</span>
              </div>
            )}
            <h1
              className="font-display font-extrabold text-white leading-[1.05] tracking-tight"
              style={{ fontSize: "clamp(1.75rem, 5.2vw, 4.5rem)" }}
            >
              {firstName && <span>{firstName} </span>}
              <span className="text-vidhigya-orange">{lastName}</span>
              {honorific && <span className="ml-3 text-white/85 font-bold">{honorific}</span>}
            </h1>
            {profile.headline && (
              <p className="mt-6 text-base md:text-lg text-white/85 font-medium leading-relaxed">{profile.headline}</p>
            )}
            {(profile.tags ?? []).length > 0 && (
              <div className="flex flex-wrap justify-center md:justify-start gap-2 mt-6">
                {(profile.tags ?? []).map((t) => (
                  <VidhigyaBadge key={t} tone="orange">
                    {t}
                  </VidhigyaBadge>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============= PROFILE ============= */}
      {(profile.pull_quote || profile.intro) && (
        <section className={SECTION}>
          <div className={`${CONTAINER} max-w-6xl`}>
            <div className="grid gap-10 md:gap-12 md:grid-cols-12 items-center">
              <div className="md:col-span-5">
                <div className="relative mx-auto md:mx-0 max-w-sm md:max-w-none aspect-[4/5] overflow-hidden rounded-3xl ring-1 ring-vidhigya-purple/10 shadow-2xl bg-vidhigya-cream grid place-items-center">
                  {portrait ? (
                    <img src={portrait} alt={profile.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-display text-7xl font-extrabold text-vidhigya-purple/70">{initialsOf(profile.name)}</span>
                  )}
                </div>
              </div>
              <div className="md:col-span-7">
                <Eyebrow>About {displayName}</Eyebrow>
                {profile.pull_quote && (
                  <blockquote className="relative font-display italic text-xl md:text-3xl font-semibold text-vidhigya-purple leading-[1.25] tracking-tight mb-6">
                    <Quote className="absolute -top-3 -left-1 h-8 w-8 text-vidhigya-orange/30" strokeWidth={1.5} />
                    <span className="relative pl-6">&ldquo;{profile.pull_quote}&rdquo;</span>
                  </blockquote>
                )}
                {profile.intro && <p className="text-base md:text-lg text-vidhigya-mist leading-relaxed">{profile.intro}</p>}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ============= CHAPTERS ============= */}
      {sections.length > 0 && (
        <section className={`${SECTION} bg-vidhigya-cream/40`}>
          <div className={`${CONTAINER} max-w-5xl`}>
            <Eyebrow>The Chapters</Eyebrow>
            <div className="divide-y divide-vidhigya-purple/10">
              {sections.map((s, i) => (
                <article key={s.id} className="grid md:grid-cols-12 gap-6 md:gap-10 py-10 md:py-14 group">
                  <div className="md:col-span-3">
                    <div className="font-display text-5xl md:text-7xl font-extrabold text-vidhigya-orange/90 leading-none">
                      {String(i + 1).padStart(2, "0")}
                    </div>
                    <div className="mt-3 h-1 w-12 bg-vidhigya-purple/20 group-hover:bg-vidhigya-orange transition-colors" />
                  </div>
                  <div className="md:col-span-9">
                    <h3 className="font-display text-2xl md:text-3xl font-bold text-vidhigya-purple mb-3 tracking-tight">{s.heading}</h3>
                    <p className="text-base md:text-lg text-vidhigya-mist leading-relaxed whitespace-pre-line">{s.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ============= RECOGNITION ============= */}
      {profile.recognition_text && (
        <section className={SECTION}>
          <div className={`${CONTAINER} max-w-4xl`}>
            <div className="relative bg-vidhigya-purple text-white rounded-2xl p-8 md:p-12 overflow-hidden shadow-2xl">
              <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-vidhigya-orange/20 blur-3xl" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-4">
                  <span className="h-px w-10 bg-vidhigya-orange" />
                  <span className="text-vidhigya-orange uppercase tracking-[0.25em] text-xs font-bold">Recognition</span>
                </div>
                <p className="font-display text-xl md:text-2xl leading-relaxed text-white/95 whitespace-pre-line">
                  {profile.recognition_text}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ============= CTA FOOTER ============= */}
      <section className="bg-gradient-to-br from-vidhigya-purple to-vidhigya-purple-dark text-white py-16 md:py-20">
        <div className={`${CONTAINER} max-w-3xl text-center`}>
          <h2 className="font-display text-2xl md:text-4xl font-extrabold mb-3">Explore Vidhigya</h2>
          <p className="text-white/80 mb-8">Want to learn with {displayName}'s team? Talk to our admissions team.</p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link to="/contact">
              <VidhigyaButton variant="cta">Enquire Now</VidhigyaButton>
            </Link>
            <Link to="/about">
              <VidhigyaButton variant="ghost-white">Back to About</VidhigyaButton>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
