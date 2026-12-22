import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { LuSparkles as Sparkles, LuScale as Scale, LuBriefcase as Briefcase, LuBookOpen as BookOpen, LuLoaderCircle as Loader2, LuCircleCheck as CheckCircle2, LuPhone as Phone, LuUser as User, LuGraduationCap as GraduationCap, LuMapPin as MapPin } from "react-icons/lu";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import VidhigyaButton from "@/components/vidhigya/VidhigyaButton";
import { postSubmission } from "@/content/postSubmissionMessages";
import { CLASS_LEVELS, type Stream } from "@/lib/constants";
import CityAutocompleteInput from "@/components/CityAutocompleteInput";

const STORAGE_KEY = "vidhigya_welcome_popup_v1";
// Quick-pick targets; `stream` is a Vidhigya stream (stored as the enquiry category), null = not sure / other.
const GOAL_OPTIONS = [
  { label: "Law (CLAT)", stream: "Law UG", icon: Scale },
  { label: "Management (IPMAT)", stream: "Management", icon: Briefcase },
  { label: "CUET (UG)", stream: "CUET", icon: BookOpen },
  { label: "Others", stream: null, icon: Sparkles },
] as const satisfies readonly { label: string; stream: Stream | null; icon: unknown }[];
type GoalLabel = (typeof GOAL_OPTIONS)[number]["label"];

const WelcomeEnquiryPopup = () => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [classLevel, setClassLevel] = useState<string>("Class 11");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [goal, setGoal] = useState<GoalLabel>("Law (CLAT)");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(STORAGE_KEY)) return;
    const t = setTimeout(() => setOpen(true), 4500);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    setOpen(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim().length < 2) {
      toast.error("Please enter your name");
      return;
    }
    if (!/^\d{10}$/.test(phone.replace(/\D/g, "").slice(-10))) {
      toast.error("Please enter a valid 10-digit mobile");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("enquiries").insert({
      name: name.trim().slice(0, 100),
      phone: phone.replace(/\D/g, "").slice(-10),
      email: null,
      message: `Welcome popup: Wants to start ${goal} journey (${classLevel})`,
      source: "contact",
      source_type: "website",
      category: GOAL_OPTIONS.find((g) => g.label === goal)?.stream ?? "general",
      class_level: classLevel,
      city: city.trim() || null,
      state: state.trim() || null,
      priority: "high",
    });
    setSubmitting(false);
    if (error) {
      toast.error("Could not submit. Please try again.");
      return;
    }
    setDone(true);
    localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    toast.success(postSubmission.welcomePopup.toast);
    setTimeout(() => setOpen(false), 2400);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : dismiss())}>
      <DialogContent className="p-0 overflow-hidden max-w-md border-0 bg-transparent shadow-2xl">
        <div className="relative rounded-2xl overflow-hidden bg-form">
          {/* Header band */}
          <div className="relative bg-gradient-to-br from-vidhigya-purple via-vidhigya-purple to-[#0b1a33] text-white px-6 pt-6 pb-8">
            <div className="absolute inset-0 grid-texture opacity-30" />
            <div className="relative">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-vidhigya-orange/15 border border-vidhigya-orange/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-vidhigya-orange">
                <Sparkles className="h-3 w-3" /> Free Counselling
              </div>
              <DialogTitle asChild>
                <h3 className="mt-3 font-display text-2xl md:text-[26px] font-extrabold leading-tight">
                  Want to start your <span className="text-vidhigya-orange">Law</span> or{" "}
                  <span className="text-vidhigya-orange">Management</span> journey?
                </h3>
              </DialogTitle>
              <DialogDescription asChild>
                <p className="mt-2 text-sm text-white/85">
                  Let's connect. Drop your name & mobile — a senior Vidhigya mentor will call you within 24 hours.
                </p>
              </DialogDescription>
            </div>
          </div>

          {/* Body */}
          <div className="px-6 pb-6 pt-5">
            {done ? (
              <div className="py-8 text-center">
                <div className="h-14 w-14 rounded-full bg-emerald-100 grid place-items-center mx-auto">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                </div>
                <h4 className="mt-3 font-display text-lg font-bold text-vidhigya-ink">{postSubmission.welcomePopup.title(name.split(" ")[0])}</h4>
                <p className="mt-1 text-sm text-vidhigya-mist">{postSubmission.welcomePopup.body(phone)}</p>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-vidhigya-mist">Target</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {GOAL_OPTIONS.map(({ label, icon: Icon }) => (
                      <button
                        type="button"
                        key={label}
                        onClick={() => setGoal(label)}
                        className={`flex flex-col items-center gap-1 rounded-xl border-2 px-2 py-2.5 text-[11px] font-semibold transition ${
                          goal === label
                            ? "border-vidhigya-orange bg-vidhigya-orange/10 text-vidhigya-ink"
                            : "border-vidhigya-cream bg-white text-vidhigya-mist hover:border-vidhigya-orange/40"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-vidhigya-mist">Your Name</label>
                  <div className="relative mt-1.5">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-vidhigya-mist" />
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={100}
                      placeholder="Student / parent name"
                      className="w-full rounded-xl border-2 border-vidhigya-cream bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-vidhigya-orange"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-vidhigya-mist">Current Class</label>
                  <div className="relative mt-1.5">
                    <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-vidhigya-mist" />
                    <select
                      value={classLevel}
                      onChange={(e) => setClassLevel(e.target.value)}
                      className="w-full appearance-none rounded-xl border-2 border-vidhigya-cream bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-vidhigya-orange"
                    >
                      {CLASS_LEVELS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wide text-vidhigya-mist">City</label>
                    <div className="relative mt-1.5">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-vidhigya-mist z-10" />
                      <CityAutocompleteInput
                        value={city}
                        onChange={setCity}
                        onSelectCity={(c, s) => { setCity(c); setState(s); }}
                        placeholder="Your city"
                        className="w-full rounded-xl border-2 border-vidhigya-cream bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-vidhigya-orange"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wide text-vidhigya-mist">State</label>
                    <input
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="Your state"
                      className="w-full mt-1.5 rounded-xl border-2 border-vidhigya-cream bg-white px-3 py-2.5 text-sm outline-none focus:border-vidhigya-orange"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-vidhigya-mist">Mobile Number</label>
                  <div className="relative mt-1.5">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-vidhigya-mist" />
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, "").slice(0, 10))}
                      inputMode="numeric"
                      placeholder="10-digit mobile"
                      className="w-full rounded-xl border-2 border-vidhigya-cream bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-vidhigya-orange"
                    />
                  </div>
                </div>

                <VidhigyaButton type="submit" variant="primary" className="w-full justify-center" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Sending...
                    </>
                  ) : (
                    <>Call Me Back</>
                  )}
                </VidhigyaButton>

                <button
                  type="button"
                  onClick={dismiss}
                  className="w-full text-center text-xs text-vidhigya-mist hover:text-vidhigya-ink underline-offset-2 hover:underline"
                >
                  Maybe later
                </button>
              </form>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default WelcomeEnquiryPopup;
