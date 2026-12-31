import { useCallback, useEffect, useState } from "react";
import { LuCheck as Check, LuX as X, LuLoaderCircle as Loader2, LuUserCheck as UserCheck } from "react-icons/lu";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type CentreRequest = {
  id: string;
  centre_id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  class_level: string | null;
  target_exam: string | null;
  city: string | null;
  created_at: string;
};

/**
 * Sign-ups waiting to join a centre. The database returns only the requests the
 * signed-in staff member may decide, so the panel hides itself when there are none.
 */
const CentreRequestsPanel = ({ centreNames, onApproved }: { centreNames: Map<string, string>; onApproved: () => void }) => {
  const [requests, setRequests] = useState<CentreRequest[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("list_centre_join_requests" as never);
    setLoadError(!!error);
    setRequests(error ? [] : ((data ?? []) as unknown as CentreRequest[]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (request: CentreRequest, approve: boolean) => {
    setBusyId(request.id);
    const { error } = await supabase.rpc("decide_centre_join_request" as never, {
      _request_id: request.id,
      _approve: approve,
    } as never);
    setBusyId(null);
    if (error) {
      toast.error(approve ? "Could not approve" : "Could not reject", { description: error.message });
    } else {
      toast.success(approve ? `${request.full_name || "Student"} added to the centre` : "Request rejected");
      if (approve) onApproved();
    }
    load();
  };

  if (loadError) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">
        Could not load centre requests.{" "}
        <button onClick={load} className="font-semibold underline">Try again</button>
      </div>
    );
  }
  if (!requests.length) return null;

  return (
    <section aria-label="Centre requests" className="rounded-xl border border-primary/30 bg-primary/5">
      <div className="flex items-center gap-2 border-b border-primary/20 px-4 py-3">
        <UserCheck className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-bold text-foreground">Waiting to join a centre ({requests.length})</h2>
      </div>
      <ul className="max-h-80 divide-y divide-border overflow-y-auto">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{r.full_name || "No name"}</p>
              <p className="break-words text-xs text-muted-foreground">
                {[centreNames.get(r.centre_id), r.class_level, r.target_exam, r.phone, r.email].filter(Boolean).join(" · ")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Signed up {new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => decide(r, true)}
                disabled={!!busyId}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                {busyId === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Approve
              </button>
              <button
                onClick={() => decide(r, false)}
                disabled={!!busyId}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" /> Reject
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default CentreRequestsPanel;
