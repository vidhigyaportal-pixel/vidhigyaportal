import type { MouseEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getSupabaseUrl } from "@/lib/supabaseEnv";

const BUCKET = "course-resources";
const LINK_SECONDS = 5 * 60;

/**
 * Object path inside the private course-resources bucket for a stored file URL, or null
 * for any other link. Uploads stored getPublicUrl() links, which a private bucket refuses.
 */
export function courseFilePath(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.host !== new URL(getSupabaseUrl()).host) return null;
    const match = parsed.pathname.match(/^\/storage\/v1\/object\/(?:public\/|sign\/|authenticated\/)?course-resources\/(.+)$/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

async function openSigned(path: string) {
  // Open the tab during the click, or the browser blocks it as a popup.
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS);
  if (error || !data?.signedUrl) {
    tab?.close();
    toast.error("Could not open this file. Please try again.");
    return;
  }
  if (tab) tab.location.href = data.signedUrl;
  else window.location.assign(data.signedUrl);
}

/** Props for a link to a course file: course-resources files get a signed URL at click time. */
export function courseFileLink(url: string) {
  const open = (e: MouseEvent) => {
    const path = courseFilePath(url);
    // Other hosts keep the normal link behaviour; right-click must keep its menu.
    if (!path || e.button > 1) return;
    e.preventDefault();
    void openSigned(path);
  };
  return { href: url, target: "_blank", rel: "noopener noreferrer", onClick: open, onAuxClick: open };
}
