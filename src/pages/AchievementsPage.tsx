import { SHOW_BOOST } from "@/lib/features";
import { useState } from "react";
import { LuTrophy as Trophy, LuMedal as Medal, LuStar as Star, LuTrendingUp as TrendingUp, LuBuilding2 as Building2 } from "react-icons/lu";
import VidhigyaCard from "@/components/vidhigya/VidhigyaCard";
import VidhigyaBadge from "@/components/vidhigya/VidhigyaBadge";
import VidhigyaButton from "@/components/vidhigya/VidhigyaButton";
import achievementsHero from "@/assets/achievements-hero.webp";
import { FloatingIcons, DotTexture } from "@/components/vidhigya/VidhigyaDecor";
import { useSitePage } from "@/hooks/useSitePage";
import Seo from "@/components/Seo";
import { useToppers } from "@/hooks/useToppers";
import { useCentreCount } from "@/hooks/useCenters";
import { LuMapPin as MapPin } from "react-icons/lu";
import { sanitizeHtml } from "@/lib/sanitizeHtml";

export default function AchievementsPage() {
  const { page: cmsPage } = useSitePage("achievements");
  const { toppers, loading: toppersLoading } = useToppers();
  const centreCount = useCentreCount();
  const milestones = [
    // Vidhigya brochure claims (VID p16–19, IPM p9).
    { icon: Trophy, value: "6", label: "Students in CLAT 2026 Top 25 AIRs" },
    { icon: Medal, value: "950+", label: "NLU selections (Classroom Programme)" },
    { icon: Star, value: "1200+", label: "Selections in Symbiosis, NIRMA, NMIMS & MHCET" },
    { icon: Building2, value: `${centreCount}+`, label: "Centres" },
  ];
  const [examFilter, setExamFilter] = useState<string>("All");
  const [visible, setVisible] = useState(48);

  const exams = ["All", ...Array.from(new Set(toppers.map((t) => t.exam).filter(Boolean)))];
  const filtered = examFilter === "All" ? toppers : toppers.filter((t) => t.exam === examFilter);

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title="Achievements & Results | Vidhigya"
        description="Vidhigya results in CLAT, AILET, CLAT PG, IPMAT and CUET — ranks and NLU selections reported by Vidhigya from its students across India."
        path="/achievements"
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-[hsl(var(--navy))] text-white py-14 md:py-20">
        <img
          src={achievementsHero}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--navy))]/85 via-[hsl(var(--navy2))]/75 to-[hsl(222,47%,15%)]/90" />
        <FloatingIcons defaultTone="white" />
        <DotTexture tone="white" className="opacity-30 decor-fade" />
        <div className="container relative z-10 mx-auto px-4 text-center max-w-3xl">
          <VidhigyaBadge variant="orange" className="mb-4">
            Our Achievements
          </VidhigyaBadge>
          <h1 className="font-display text-4xl md:text-5xl font-bold mb-4">
            Toppers Born at <span className="text-vidhigya-orange">Vidhigya</span>
          </h1>
          <p className="text-white/85 text-lg">
            Since 2014. 950+ NLU selections from our Classroom Programme. Here are some of the recent stars who walked through our
            doors.
          </p>
        </div>
      </section>

      {/* Milestones */}
      <section className="py-14 -mt-10">
        <div className="container mx-auto px-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 max-w-6xl mx-auto">
            {milestones.map((m) => (
              <VidhigyaCard key={m.label} className="text-center">
                <div className="h-12 w-12 mx-auto rounded-lg bg-vidhigya-orange/10 text-vidhigya-orange flex items-center justify-center mb-3">
                  <m.icon className="h-6 w-6" />
                </div>
                <div className="font-display text-3xl font-bold text-vidhigya-purple">{m.value}</div>
                <p className="text-xs text-muted-foreground mt-2">{m.label}</p>
              </VidhigyaCard>
            ))}
          </div>
        </div>
      </section>

      {/* Editable CMS intro */}
      {cmsPage?.content_html && (
        <section className="pb-6">
          <div className="container mx-auto px-4 max-w-3xl">
            <div
              className="prose prose-sm md:prose-base max-w-none prose-headings:font-display prose-headings:text-vidhigya-purple prose-a:text-vidhigya-orange"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(cmsPage.content_html) }}
            />
          </div>
        </section>
      )}

      {/* The Wall of Fame — topper students */}
      <section className="py-14">
        <div className="container mx-auto px-4">
          <div className="text-center mb-8">
            <VidhigyaBadge variant="blue" className="mb-3">
              The Wall of Fame
            </VidhigyaBadge>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-vidhigya-ink">
              Every Rank. Every Name.
            </h2>
            <p className="text-muted-foreground mt-2 max-w-2xl mx-auto">
              {toppersLoading ? "Loading toppers…" : `${filtered.length} selections featured.`}
            </p>
          </div>

          {exams.length > 1 && (
            <div className="flex flex-wrap justify-center gap-2 mb-8">
              {exams.map((e) => (
                <button
                  key={e}
                  onClick={() => { setExamFilter(e); setVisible(48); }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    examFilter === e
                      ? "bg-vidhigya-orange text-white border-vidhigya-orange"
                      : "bg-white text-vidhigya-purple border-border hover:border-vidhigya-orange"
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5 max-w-6xl mx-auto">
            {filtered.slice(0, visible).map((t) => (
              <div
                key={t.id}
                className="group relative rounded-2xl overflow-hidden bg-vidhigya-purple text-white shadow-md hover:shadow-2xl transition-all p-4 md:p-5 flex flex-col justify-between min-h-[160px]"
              >
                <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-vidhigya-orange/20 blur-2xl pointer-events-none" />
                {t.rank_label && (
                  <span className="self-start rounded-full bg-vidhigya-orange text-white text-[10px] font-bold px-2.5 py-1 shadow">
                    {t.rank_label}
                  </span>
                )}
                <div className="relative mt-4">
                  <div className="font-display font-bold text-base md:text-lg leading-tight line-clamp-2">
                    {t.name}
                  </div>
                  <div className="mt-1 text-[10px] md:text-xs text-white/80 uppercase tracking-wider font-semibold">
                    {t.exam}
                  </div>
                  {(t.city || t.year) && (
                    <div className="mt-2 text-[10px] md:text-xs text-white/70 flex items-center gap-1">
                      {t.city && <MapPin className="h-2.5 w-2.5" />}
                      {t.city}{t.city && t.year ? " · " : ""}{t.year ?? ""}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {visible < filtered.length && (
            <div className="text-center mt-8">
              <VidhigyaButton variant="outline" onClick={() => setVisible((v) => v + 48)}>
                Load more ({filtered.length - visible} remaining)
              </VidhigyaButton>
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-14 bg-vidhigya-purple text-white">
        <div className="container mx-auto px-4 text-center max-w-2xl">
          <TrendingUp className="h-12 w-12 text-vidhigya-orange mx-auto mb-4" />
          <h2 className="font-display text-3xl font-bold mb-3">Be the next name on this wall.</h2>
          <p className="text-white/80 mb-6">
            Start your CLAT, AILET, IPMAT or CUET preparation with Vidhigya.{SHOW_BOOST && " Win up to 90% scholarship via BOOST."}
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            {SHOW_BOOST && (
              <a href="/boost">
                <VidhigyaButton variant="cta">Register for BOOST</VidhigyaButton>
              </a>
            )}
            <a href="/contact">
              <VidhigyaButton variant="ghost-white">Talk to Counsellor</VidhigyaButton>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
