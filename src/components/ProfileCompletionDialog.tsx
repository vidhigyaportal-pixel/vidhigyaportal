import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { LuLoaderCircle as Loader2, LuGraduationCap as GraduationCap } from "react-icons/lu";
import { toast } from "sonner";
import { z } from "zod";
import CityAutocompleteInput from "@/components/CityAutocompleteInput";
import { useNavigate } from "react-router-dom";
import type { NavigateFunction } from "react-router-dom";
import { consumePendingEnrollment } from "@/lib/pendingEnrollment";
import { startCashfreeCheckout } from "@/lib/cashfree";
import { trackCompleteRegistrationOnce, trackInitiateCheckout } from "@/lib/metaPixel";
import { INDIAN_STATES_AND_UTS } from "@/lib/indianStates";
import { CLASS_LEVELS, STREAMS, STREAM_LABELS } from "@/lib/constants";
import { CENTRE_REQUEST_EVENT } from "@/components/CentreRequestNotice";

// Values saved before the Vidhigya taxonomy (e.g. "11", "IIT-JEE") count as unset so the student re-picks.
const knownOr = (v: string | null | undefined, allowed: readonly string[]) => (v && allowed.includes(v) ? v : "");

const phoneRegex = /^[0-9+\-\s()]{7,20}$/;

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z.string().trim().regex(phoneRegex, "Enter a valid phone"),
  parent_phone: z.string().trim().regex(phoneRegex, "Enter a valid parent phone"),
  father_name: z.string().trim().min(2, "Enter father's name").max(100),
  dob: z.string().min(1, "Enter your date of birth").refine((v) => {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return false;
    return d < new Date();
  }, "Enter a valid date of birth"),
  class_level: z.string().refine((v) => (CLASS_LEVELS as readonly string[]).includes(v), "Select your class"),
  target_exam: z.string().refine((v) => (STREAMS as readonly string[]).includes(v), "Select your stream"),
  city: z.string().trim().min(2, "Enter your city").max(100),
  state: z.string().min(1, "Select your state"),
});

/** If the student had an enrollment in flight before logging in, resume it now. */
async function resumePendingEnrollment(userId: string, navigate: NavigateFunction) {
  const pending = consumePendingEnrollment();
  if (!pending) return;
  try {
    // Unpriced courses only take enquiries (already saved), so there is nothing to resume.
    if (!(pending.coursePrice > 0)) return;
    toast.success(`Redirecting you to payment for ${pending.courseName}…`);
    trackInitiateCheckout({ content_name: pending.courseName, value: pending.coursePrice, currency: "INR" });
    await startCashfreeCheckout({
      orderType: "course",
      courseId: pending.courseId,
      enquiryId: pending.enquiryId,
      centreId: pending.centreId,
      couponCode: pending.couponCode,
    } as any);
  } catch (e: any) {
    toast.error(e?.message || "Could not resume payment. Please try enrolling again.");
  }
}

function toE164In(phone: string): string | null {
  const d = phone.replace(/\D/g, "");
  if (d.length === 10) return `+91${d}`;
  if (d.length === 12 && d.startsWith("91")) return `+${d}`;
  if (d.length === 11 && d.startsWith("0")) return `+91${d.slice(1)}`;
  return null;
}

const ProfileCompletionDialog = () => {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    parent_phone: "",
    father_name: "",
    dob: "",
    class_level: "",
    target_exam: "",
    city: "",
    state: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Offered to students with no centre and no request yet (e.g. Google sign-ins).
  const [centres, setCentres] = useState<Array<{ id: string; city: string; area: string | null }>>([]);
  const [centreId, setCentreId] = useState("");

  useEffect(() => {
    if (!user) {
      setChecking(false);
      return;
    }
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, phone, parent_phone, father_name, dob, class_level, target_exam, city, state, onboarding_completed, centre_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      const p = data as any;
      if (!p?.onboarding_completed) {
        setForm({
          full_name: p?.full_name ?? "",
          phone: p?.phone ?? "",
          parent_phone: p?.parent_phone ?? "",
          father_name: p?.father_name ?? "",
          dob: p?.dob ?? "",
          class_level: knownOr(p?.class_level, CLASS_LEVELS),
          target_exam: knownOr(p?.target_exam, STREAMS),
          city: p?.city ?? "",
          state: p?.state ?? "",
        });
        setOpen(true);
        if (p && !p.centre_id) {
          const [{ data: asked }, { data: list }] = await Promise.all([
            supabase.from("centre_join_requests" as never).select("id").eq("user_id", user.id).limit(1),
            supabase.from("centres").select("id, city, area").eq("is_published", true).order("city"),
          ]);
          if (active && Array.isArray(asked) && !asked.length) setCentres(list ?? []);
        }
      } else {
        // Profile already complete (e.g. returning student) — resume any
        // enrollment they started before logging in.
        resumePendingEnrollment(user.id, navigate);
      }
      setChecking(false);
    })();
    return () => { active = false; };
  }, [user]);

  const handleSubmit = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        fieldErrors[i.path[0] as string] = i.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        ...parsed.data,
        phone_e164: toE164In(parsed.data.phone),
        parent_phone_e164: toE164In(parsed.data.parent_phone),
        onboarding_completed: true,
      } as any)
      .eq("user_id", user.id);
    setSaving(false);
    if (error) {
      toast.error("Could not save your details. Please try again.");
      return;
    }
    if (centreId) {
      const { error: centreError } = await supabase.rpc("request_centre_join" as never, { _centre_id: centreId } as never);
      if (centreError) toast.error("Your details are saved, but the centre request failed", { description: centreError.message });
      else window.dispatchEvent(new Event(CENTRE_REQUEST_EVENT));
    }
    toast.success("Welcome aboard!");
    await refreshProfile();
    setOpen(false);
    await resumePendingEnrollment(user.id, navigate);
  };

  if (checking || !user) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <GraduationCap className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center font-display">Complete your profile</DialogTitle>
          <DialogDescription className="text-center">
            We need a few details before you start learning. This takes under a minute.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2 mt-2">
          <Field label="Full Name" value={form.full_name} onChange={(v) => setForm({ ...form, full_name: v })} error={errors.full_name} />
          <Field label="Email" value={user.email || ""} disabled />
          <Field label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} error={errors.phone} />
          <Field label="Parent's Phone" value={form.parent_phone} onChange={(v) => setForm({ ...form, parent_phone: v })} error={errors.parent_phone} />
          <Field label="Father's Name" value={form.father_name} onChange={(v) => setForm({ ...form, father_name: v })} error={errors.father_name} />
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date of Birth</label>
            <input
              type="date"
              value={form.dob}
              onChange={(e) => setForm({ ...form, dob: e.target.value })}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
            />
            {errors.dob && <p className="mt-0.5 text-[10px] text-destructive">{errors.dob}</p>}
          </div>
          <Select label="Class" value={form.class_level} options={CLASS_LEVELS} onChange={(v) => setForm({ ...form, class_level: v })} error={errors.class_level} />
          <Select label="Stream" value={form.target_exam} options={STREAMS} labels={STREAM_LABELS} onChange={(v) => setForm({ ...form, target_exam: v })} error={errors.target_exam} />
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">City</label>
            <CityAutocompleteInput
              value={form.city}
              onChange={(city) => setForm({ ...form, city })}
              onSelectCity={(city, state) => setForm({ ...form, city, state })}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
            />
            {errors.city && <p className="mt-0.5 text-[10px] text-destructive">{errors.city}</p>}
          </div>
          <Select label="State" value={form.state} options={[...INDIAN_STATES_AND_UTS]} onChange={(v) => setForm({ ...form, state: v })} error={errors.state} />
          {centres.length > 0 && (
            <div className="sm:col-span-2">
              <label htmlFor="profile-centre" className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Studying at a Vidhigya centre? (optional)
              </label>
              <select
                id="profile-centre"
                value={centreId}
                onChange={(e) => setCentreId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                <option value="">No, I study online</option>
                {centres.map((c) => (
                  <option key={c.id} value={c.id}>{c.area && c.area !== c.city ? `${c.city} — ${c.area}` : c.city}</option>
                ))}
              </select>
              {centreId && <p className="mt-0.5 text-[10px] text-muted-foreground">The centre confirms this before centre classes and tests appear.</p>}
            </div>
          )}
        </div>

        <button
          onClick={handleSubmit}
          disabled={saving}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Save and continue
        </button>
      </DialogContent>
    </Dialog>
  );
};

const Field = ({
  label, value, onChange, disabled, error,
}: { label: string; value: string; onChange?: (v: string) => void; disabled?: boolean; error?: string }) => (
  <div>
    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{label}</label>
    <input
      type="text"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.value)}
      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary disabled:opacity-60"
    />
    {error && <p className="mt-0.5 text-[10px] text-destructive">{error}</p>}
  </div>
);

const Select = ({
  label, value, options, labels, onChange, error,
}: { label: string; value: string; options: readonly string[]; labels?: Record<string, string>; onChange: (v: string) => void; error?: string }) => (
  <div>
    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{label}</label>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
    >
      <option value="">Select...</option>
      {options.map((o) => <option key={o} value={o}>{labels?.[o] ?? o}</option>)}
    </select>
    {error && <p className="mt-0.5 text-[10px] text-destructive">{error}</p>}
  </div>
);

export default ProfileCompletionDialog;
