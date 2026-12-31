import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { analyticsUrl } from "@/lib/analyticsUrl";

const clean = <T extends { url: string }>(event: T): T => ({ ...event, url: analyticsUrl(event.url) });

/** Vercel Web Analytics and Speed Insights. Data is collected only on Vercel deployments. */
const VercelInsights = () => (
  <>
    <Analytics beforeSend={clean} />
    <SpeedInsights beforeSend={clean} />
  </>
);

export default VercelInsights;
