import { useEffect, useState } from "react";
import { LuClock as Clock, LuInfo as Info } from "react-icons/lu";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";

type MyRequest = {
  status: "pending" | "approved" | "rejected";
  centres: { city: string; area: string | null } | null;
};

/** Fired after a new request is made, so the notice updates without a reload. */
export const CENTRE_REQUEST_EVENT = "vidhigya:centre-request";

/** Tells a student where their "I study at this centre" sign-up request stands. */
const CentreRequestNotice = () => {
  const { user } = useAuth();
  const userId = user?.id;
  const [request, setRequest] = useState<MyRequest | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase
        .from("centre_join_requests" as never)
        .select("status, centres(city, area)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!cancelled) setRequest((data as unknown as MyRequest) ?? null);
    };
    load();
    window.addEventListener(CENTRE_REQUEST_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(CENTRE_REQUEST_EVENT, load);
    };
  }, [userId]);

  if (!request || request.status === "approved") return null;

  const centre = request.centres
    ? [request.centres.city, request.centres.area].filter((v, i, all) => v && all.indexOf(v) === i).join(" — ")
    : "your centre";
  const pending = request.status === "pending";
  const Icon = pending ? Clock : Info;

  return (
    <div role="status" className="flex items-start gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <div>
        <p className="text-sm font-semibold text-foreground">
          {pending ? `Waiting for the ${centre} centre to confirm you` : `The ${centre} centre did not confirm your request`}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {pending
            ? "Centre classes and tests appear once the centre approves. You can use everything else meanwhile."
            : "If you study there, please speak to the centre so they can add you."}
        </p>
      </div>
    </div>
  );
};

export default CentreRequestNotice;
