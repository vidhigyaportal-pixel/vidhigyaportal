import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { LuArrowLeft as ArrowLeft, LuFlame as Flame, LuMail as Mail, LuEye as Eye, LuEyeOff as EyeOff, LuPhone as Phone, LuUser as User, LuMapPin as MapPin, LuCheck as Check, LuSparkles as Sparkles, LuLoaderCircle as Loader2, LuBuilding2 as Building2 } from "react-icons/lu";
import { supabase } from "@/integrations/supabase/client";
import Seo from "@/components/Seo";
import { clearPhoneProof, phoneProofFor } from "@/lib/phoneProof";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import { CLASS_LEVELS, STREAMS, STREAM_LABELS } from "@/lib/constants";

const SignupPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const verifiedPhone = (searchParams.get("phone") ?? "").replace(/\D/g, "").slice(-10);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    countryCode: "+91",
    phone: "",
    email: "",
    password: "",
    target_exam: "Law UG",
    class_level: "Class 11",
    city: "",
    country: "India",
    is_offline_student: "no" as "yes" | "no",
    centre_id: "",
  });

  useEffect(() => {
    if (verifiedPhone) setForm((current) => ({ ...current, countryCode: "+91", phone: verifiedPhone }));
  }, [verifiedPhone]);

  const [centers, setCenters] = useState<Array<{ id: string; city: string; area: string | null; state: string; is_pinned?: boolean }>>([]);
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("centres")
        .select("id, city, area, state, is_pinned")
        .eq("is_published", true)
        .order("is_pinned", { ascending: false })
        .order("city", { ascending: true });
      setCenters(data ?? []);
    })();
  }, []);

  const update = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSignup = async () => {
    if (!form.full_name || !form.phone || !form.email || !form.password) {
      toast.error("Name, phone, email and password are required");
      return;
    }
    if (form.countryCode === "+91" && !/^[6-9]\d{9}$/.test(form.phone)) {
      toast.error("Enter a valid 10-digit Indian mobile number");
      return;
    }
    if (form.password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (form.is_offline_student === "yes" && !form.centre_id) {
      toast.error("Please select your Vidhigya centre");
      return;
    }

    setSubmitting(true);
    const redirectUrl = `${window.location.origin}/auth/callback`;

    const { data: signedUp, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: form.full_name,
          phone: `${form.countryCode}${form.phone}`,
          // Present only when this number just passed a one-time code.
          phone_proof: form.countryCode === "+91" ? phoneProofFor(form.phone) : undefined,
          target_exam: form.target_exam,
          class_level: form.class_level,
          city: form.city,
          country: form.country,
          is_offline_student: form.is_offline_student === "yes",
          centre_id: form.is_offline_student === "yes" ? form.centre_id : "",
        },
      },
    });

    setSubmitting(false);

    if (error) {
      if (error.message.toLowerCase().includes("already")) {
        toast.error("An account with this email already exists. Please log in.");
      } else {
        toast.error(error.message);
      }
      return;
    }

    // The new account has used the token. (An existing email returns no identities.)
    if (signedUp.user?.identities?.length) clearPhoneProof();
    toast.success("Verification email sent! Check your inbox.");
    navigate(`/verify-email?email=${encodeURIComponent(form.email)}`);
  };

  return (
    <div className="flex min-h-screen">
      <Seo title="Sign Up" raw description="Create your Vidhigya account." noindex />
      {/* Left Panel */}
      <div className="hidden w-[60%] grid-texture p-12 lg:flex lg:flex-col lg:justify-center" style={{ background: "linear-gradient(135deg, hsl(222 47% 11%) 0%, hsl(222 47% 18%) 50%, hsl(222 47% 15%) 100%)" }}>
        <div className="mx-auto max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent">
              <Flame className="h-7 w-7 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-black font-display text-white">Vidhigya</h1>
              <p className="text-sm text-white/85">Start Now, Reach Your Destination</p>
            </div>
          </div>
          <div className="space-y-5 mt-12">
            {["Live classes from top educators", "CLAT, AILET, IPMAT & CUET mock tests with rank", "Regular doubt-clearing sessions with mentors"].map((t) => (
              <div key={t} className="flex items-center gap-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary/30">
                  <Check className="h-4 w-4 text-white" />
                </div>
                <span className="text-sm font-medium text-white">{t}</span>
              </div>
            ))}
          </div>
          <p className="mt-12 text-sm text-white/85">950+ NLU selections from our Classroom Programme</p>
          <Sparkles className="mt-8 h-6 w-6 text-accent animate-pulse" />
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex flex-1 items-center justify-center bg-form p-8 overflow-y-auto">
        <div className="w-full max-w-sm">
          <Link to="/" className="inline-flex items-center gap-1.5 mb-4 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <h2 className="text-2xl font-black font-display text-foreground">Create Account</h2>
          <p className="mt-1 text-sm text-muted-foreground">Start your preparation journey</p>

          <GoogleSignInButton divider="below" label="or sign up with email" />

          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium text-foreground">Full Name</label>
              <div className="relative mt-1">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input value={form.full_name} onChange={(e) => update("full_name", e.target.value)} type="text" placeholder="Enter your name" className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Phone Number</label>
              <div className="mt-1 flex gap-2">
                <select value={form.countryCode} onChange={(e) => update("countryCode", e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm font-medium text-foreground">
                  <option value="+91">IN +91</option>
                  <option value="+971">AE +971</option>
                </select>
                <input value={form.phone} onChange={(e) => update("phone", e.target.value.replace(/\D/g, ""))} type="tel" inputMode="numeric" maxLength={15} placeholder="Phone number" className="flex-1 rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
              {form.countryCode === "+91" && phoneProofFor(form.phone) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  This verified number will be linked to your new account for OTP sign-in. Change it if it is not yours.
                </p>
              )}
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Email</label>
              <div className="relative mt-1">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input value={form.email} onChange={(e) => update("email", e.target.value)} type="email" placeholder="you@example.com" className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Password</label>
              <div className="relative mt-1">
                <input value={form.password} onChange={(e) => update("password", e.target.value)} type={showPassword ? "text" : "password"} placeholder="Min 8 characters" className="w-full rounded-lg border border-border bg-background py-2.5 px-3 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground">Stream</label>
                <select value={form.target_exam} onChange={(e) => update("target_exam", e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground">
                  {STREAMS.map((s) => (
                    <option key={s} value={s}>{STREAM_LABELS[s]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Class</label>
                <select value={form.class_level} onChange={(e) => update("class_level", e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground">
                  {CLASS_LEVELS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground">City</label>
                <div className="relative mt-1">
                  <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input value={form.city} onChange={(e) => update("city", e.target.value)} type="text" placeholder="City" className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary outline-none" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Country</label>
                <select value={form.country} onChange={(e) => update("country", e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground">
                  <option>India</option>
                </select>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-background/40 p-3 space-y-2">
              <label className="text-sm font-medium text-foreground inline-flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" /> Are you studying at a Vidhigya offline centre?
              </label>
              <div className="flex gap-2">
                {(["no", "yes"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => update("is_offline_student", v)}
                    className={`flex-1 rounded-md border px-3 py-2 text-xs font-bold uppercase ${
                      form.is_offline_student === v
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    {v === "yes" ? "Yes" : "No"}
                  </button>
                ))}
              </div>
              {form.is_offline_student === "yes" && (
                <>
                  <select
                    value={form.centre_id}
                    onChange={(e) => update("centre_id", e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Choose your centre…</option>
                    {centers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.city}{c.area && c.area !== c.city ? ` — ${c.area}` : ""}, {c.state}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Your centre confirms this before centre classes and tests appear in your account.
                  </p>
                </>
              )}
            </div>

            <button onClick={handleSignup} disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-primary to-accent py-3 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-60 transition-opacity">
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating Account...</> : "Create Account"}
            </button>
          </div>

          <div className="mt-4 text-center">
            <span className="text-sm text-muted-foreground">Already have an account? </span>
            <Link to="/login" className="text-sm font-semibold text-primary hover:text-primary-dark">Login →</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignupPage;
