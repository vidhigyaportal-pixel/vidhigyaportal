import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { LandingConfig } from "@/lib/landingSchemas";

export const publishedLandingConfigKey = ["landing_page_config", "default", "published"] as const;

export function useLandingConfig() {
  return useQuery({
    queryKey: publishedLandingConfigKey,
    queryFn: async (): Promise<LandingConfig | null> => {
      const { data, error } = await supabase
        .from("landing_page_config" as any)
        .select("*")
        .eq("id", "default")
        .eq("is_published", true)
        .maybeSingle();
      if (error) throw error;
      return (data as unknown as LandingConfig) ?? null;
    },
    staleTime: 60_000,
  });
}
