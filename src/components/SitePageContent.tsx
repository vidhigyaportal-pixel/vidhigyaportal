import { Link } from "react-router-dom";
import VidhigyaBadge from "@/components/vidhigya/VidhigyaBadge";
import { useSitePage } from "@/hooks/useSitePage";
import Seo from "@/components/Seo";
import { sanitizeHtml } from "@/lib/sanitizeHtml";

type Props = {
  slug: string;
  fallbackTitle: string;
  badge?: string;
};

const SitePageContent = ({ slug, fallbackTitle, badge = "Legal" }: Props) => {
  const { page, loading } = useSitePage(slug);
  const title = page?.title || fallbackTitle;
  const html = page?.content_html ?? "";

  return (
    <div className="bg-background">
      <Seo title={title} raw description={`${title} for Vidhigya — coaching for CLAT, AILET, CLAT PG, IPMAT and CUET since 2014.`} path={`/${slug}`} />
      <section className="bg-gradient-to-br from-vidhigya-purple to-vidhigya-purple-dark text-white py-14">
        <div className="container mx-auto px-4 max-w-3xl text-center">
          <VidhigyaBadge tone="orange" className="mb-3">
            {badge}
          </VidhigyaBadge>
          <h1 className="font-display text-4xl font-extrabold">{title}</h1>
          {page?.updated_at && (
            <p className="text-white/80 text-sm mt-2">
              Last updated: {new Date(page.updated_at).toLocaleDateString()}
            </p>
          )}
        </div>
      </section>
      <section className="py-12">
        <div className="container mx-auto px-4 max-w-3xl">
          {loading ? (
            <div className="space-y-3">
              <div className="h-4 w-2/3 bg-muted animate-pulse rounded" />
              <div className="h-4 w-full bg-muted animate-pulse rounded" />
              <div className="h-4 w-5/6 bg-muted animate-pulse rounded" />
            </div>
          ) : !html.trim() ? (
            <p className="text-center text-sm text-muted-foreground">
              This page is not available right now. Please{" "}
              <Link to="/contact" className="font-semibold text-vidhigya-purple underline">contact us</Link> for a copy.
            </p>
          ) : (
            <div
              className="prose prose-sm md:prose-base max-w-none prose-headings:font-display prose-headings:text-vidhigya-purple prose-a:text-vidhigya-orange"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }}
            />
          )}
        </div>
      </section>
    </div>
  );
};

export default SitePageContent;
