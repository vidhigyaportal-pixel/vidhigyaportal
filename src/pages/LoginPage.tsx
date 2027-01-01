import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { LuArrowLeft as ArrowLeft, LuLoaderCircle as Loader2, LuPhone as Phone, LuSparkles as Sparkles } from "react-icons/lu";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import VidhigyaLogo from "@/components/vidhigya/VidhigyaLogo";
import VidhigyaButton from "@/components/vidhigya/VidhigyaButton";
import Seo from "@/components/Seo";
import { loginRedirect } from "@/lib/loginRedirect";
import { savePhoneProof } from "@/lib/phoneProof";
import GoogleSignInButton from "@/components/GoogleSignInButton";

type Step = "phone" | "email" | "otp" | "name";

const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = loginRedirect(searchParams.get("redirect"), useLocation().state);
  const { signIn, session, user, isStaff, isCenterAdmin, roleReady, loading } = useAuth();

  useEffect(() => {
    if (loading || !session || !roleReady) return;
    if (isStaff) {
      navigate("/admin/dashboard", { replace: true });
      return;
    }
    if (isCenterAdmin) {
      navigate("/admin/students", { replace: true });
      return;
    }
    // Check the profile (source of truth) before forcing the name step —
    // admin-created students have a profile name even without user_metadata.
    let cancelled = false;
    (async () => {
      if (!user?.id) return;
      const metaName = user.user_metadata?.full_name || user.user_metadata?.name;
      if (metaName) {
        navigate(redirectTo || "/dashboard", { replace: true });
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (data?.full_name && data.full_name.trim().length > 0) {
        navigate(redirectTo || "/dashboard", { replace: true });
      } else {
        setStep("name");
      }
    })();
    return () => { cancelled = true; };
  }, [loading, session, user, roleReady, isStaff, isCenterAdmin, navigate, redirectTo]);

  const [step, setStep] = useState<Step>("phone");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const timerRef = useRef<number | null>(null);

  const startTimer = () => {
    setResendIn(60);
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setResendIn((s) => {
        if (s <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  };

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); }, []);

  const sendOtp = async () => {
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      toast.error("Enter a valid 10-digit Indian mobile number");
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("prpsms-send-otp", {
        body: { phone: `+91${mobile}`, purpose: "login" },
      });
      if (error || !data?.ok) {
        const msg = (data as { error?: string } | null)?.error || error?.message || "Could not send OTP";
        throw new Error(msg);
      }
      setStep("otp");
      startTimer();
      toast.success(`OTP sent to +91 ${mobile}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send OTP");
    } finally {
      setSubmitting(false);
    }
  };


  const handleOtpChange = (i: number, v: string) => {
    if (v.length > 1) return;
    const next = [...otp];
    next[i] = v.replace(/\D/g, "");
    setOtp(next);
    if (next[i] && i < 5) document.getElementById(`otp-${i + 1}`)?.focus();
  };

  const handleOtpKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...otp];
      if (otp[i]) {
        next[i] = "";
        setOtp(next);
      } else if (i > 0) {
        next[i - 1] = "";
        setOtp(next);
        document.getElementById(`otp-${i - 1}`)?.focus();
      }
    } else if (e.key === "ArrowLeft" && i > 0) {
      document.getElementById(`otp-${i - 1}`)?.focus();
    } else if (e.key === "ArrowRight" && i < 5) {
      document.getElementById(`otp-${i + 1}`)?.focus();
    }
  };

  const verifyOtp = async () => {
    const code = otp.join("");
    if (code.length !== 6) {
      toast.error("Enter the 6-digit OTP");
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("prpsms-verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: { phone: `+91${mobile}`, otp: code, purpose: "login" },
      });
      if (error) {
        let msg = error.message || "Could not verify OTP";
        const ctx = (error as { context?: Response }).context;
        if (ctx && typeof ctx.json === "function") {
          try {
            const body = await ctx.json();
            if (body?.error) msg = body.error;
          } catch { /* ignore */ }
        }
        throw new Error(msg);
      }
      if (data?.registration_required) {
        savePhoneProof(mobile, data.phone_proof);
        toast.success("Number verified. Complete your registration, or log in with your email within 15 minutes to link it.");
        navigate(`/signup?phone=${encodeURIComponent(mobile)}`, { replace: true });
        return;
      }
      if (!data?.token_hash || !data?.email) {
        throw new Error("Could not verify OTP");
      }
      const verify = await supabase.auth.verifyOtp({
        type: "magiclink", token_hash: data.token_hash,
      });
      if (verify.error) throw verify.error;
      toast.success("Logged in!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const signInWithEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Enter your email and password");
      return;
    }
    setSubmitting(true);
    try {
      // On success the effect above sends the user on, by role.
      const { error } = await signIn(email.trim(), password);
      if (error) toast.error("Sign-in failed", { description: error });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const saveName = async () => {
    if (name.trim().length < 2) {
      toast.error("Please enter your full name");
      return;
    }
    setSubmitting(true);
    const { error: metaErr } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
    if (!metaErr && user?.id) {
      await supabase.from("profiles").update({ full_name: name.trim() }).eq("user_id", user.id);
    }
    setSubmitting(false);
    navigate(redirectTo || "/dashboard", { replace: true });
  };

  return (
    <div className="flex min-h-screen">
      <Seo title="Login" raw description="Sign in to Vidhigya." noindex />
      {/* Left brand panel */}
      <div
        className="hidden lg:flex w-[55%] flex-col justify-between p-12 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, hsl(var(--vidhigya-purple-dark)) 0%, hsl(var(--vidhigya-purple)) 100%)" }}
      >
        <div className="absolute inset-0 grid-texture opacity-40" />
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-vidhigya-orange/20 blur-3xl" />

        <div className="relative">
          <VidhigyaLogo className="h-14 w-auto" variant="white" />
        </div>

        <div className="relative max-w-md animate-fade-in-up">
          <Sparkles className="h-8 w-8 text-vidhigya-orange mb-4" />
          <p className="font-display text-3xl md:text-4xl font-bold leading-tight">
            "Education is not information but formation."
          </p>
          <p className="font-accent mt-5 text-white/85">— Prof. (Dr.) R. Venkata Rao, then Vice-Chancellor, NLSIU Bengaluru</p>
        </div>

        <div className="relative font-accent text-white/80 text-sm">
          Vidhigya · Indore, Madhya Pradesh
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 items-center justify-center bg-form p-6">
        <div className="w-full max-w-sm animate-fade-in-up">
          <Link to="/" className="inline-flex items-center gap-1.5 mb-6 text-sm font-medium text-vidhigya-mist hover:text-vidhigya-purple">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>

          <div className="lg:hidden mb-6">
            <VidhigyaLogo className="h-10 w-auto" />
          </div>

          {(step === "phone" || step === "email") && (
            <>
              <h2 className="font-display text-3xl font-extrabold text-vidhigya-ink">Welcome</h2>
              <p className="mt-1 text-sm text-vidhigya-mist">Sign in to continue.</p>

              {step === "phone" ? (
                <>
                <div className="mt-8">
                  <label className="text-sm font-semibold text-vidhigya-ink">Mobile Number</label>
                  <div className="mt-2 flex items-stretch rounded-lg border-2 border-border focus-within:border-vidhigya-purple overflow-hidden">
                    <div className="px-3 flex items-center bg-vidhigya-mist-light text-sm font-semibold text-vidhigya-ink border-r border-border">
                      +91
                    </div>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                      placeholder="10-digit mobile"
                      className="flex-1 px-3 py-3 text-sm text-vidhigya-ink placeholder:text-vidhigya-mist outline-none"
                    />
                  </div>
                </div>

                <VidhigyaButton variant="primary" onClick={sendOtp} disabled={submitting} className="w-full mt-6">
                  {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending OTP...</> : <><Phone className="h-4 w-4" /> Send OTP</>}
                </VidhigyaButton>
                </>
              ) : (
                <form onSubmit={signInWithEmail} className="mt-8" noValidate>
                  <label htmlFor="login-email" className="text-sm font-semibold text-vidhigya-ink">Email</label>
                  <input id="login-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full rounded-lg border-2 border-border bg-white px-3 py-3 text-sm text-vidhigya-ink placeholder:text-vidhigya-mist focus:border-vidhigya-purple outline-none" />
                  <label htmlFor="login-password" className="mt-4 block text-sm font-semibold text-vidhigya-ink">Password</label>
                  <input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-lg border-2 border-border bg-white px-3 py-3 text-sm text-vidhigya-ink placeholder:text-vidhigya-mist focus:border-vidhigya-purple outline-none" />
                  <VidhigyaButton type="submit" variant="primary" disabled={submitting} className="w-full mt-6">
                    {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in...</> : "Sign in"}
                  </VidhigyaButton>
                </form>
              )}

              <button
                type="button"
                onClick={() => setStep(step === "phone" ? "email" : "phone")}
                className="w-full mt-3 text-sm font-semibold text-vidhigya-purple hover:text-vidhigya-orange"
              >
                {step === "phone" ? "Sign in with email and password" : "Sign in with mobile OTP"}
              </button>

              <GoogleSignInButton divider="above" label="or" returnTo={redirectTo} />

              <p className="mt-4 text-xs text-vidhigya-mist text-center">
                By continuing you agree to our <Link to="/terms" className="text-vidhigya-purple font-semibold">Terms</Link> &amp; <Link to="/privacy" className="text-vidhigya-purple font-semibold">Privacy Policy</Link>.
              </p>
            </>
          )}

          {step === "otp" && (
            <>
              <h2 className="font-display text-3xl font-extrabold text-vidhigya-ink">Verify OTP</h2>
              <p className="mt-1 text-sm text-vidhigya-mist">
                We sent a 6-digit code to <span className="font-semibold text-vidhigya-ink">+91 {mobile}</span>.
              </p>

              <div className="mt-8 flex gap-2 justify-between">
                {otp.map((d, i) => (
                  <input
                    key={i}
                    id={`otp-${i}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    className="h-14 w-12 rounded-lg border-2 border-border bg-white text-center font-display text-xl font-bold text-vidhigya-ink focus:border-vidhigya-purple outline-none"
                  />
                ))}
              </div>

              <div className="mt-3 text-xs text-vidhigya-mist">
                {resendIn > 0 ? (
                  <>Resend OTP in <span className="font-semibold text-vidhigya-ink">{resendIn}s</span></>
                ) : (
                  <button onClick={sendOtp} className="font-semibold text-vidhigya-purple hover:text-vidhigya-orange">Resend OTP</button>
                )}
              </div>

              <VidhigyaButton variant="cta" onClick={verifyOtp} disabled={submitting} className="w-full mt-6">
                {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Verifying...</> : "Verify & Continue"}
              </VidhigyaButton>

              <button
                onClick={() => { setStep("phone"); setOtp(["", "", "", "", "", ""]); }}
                className="w-full mt-3 text-xs text-vidhigya-mist hover:text-vidhigya-purple"
              >
                Change mobile number
              </button>
            </>
          )}



          {step === "name" && (
            <>
              <h2 className="font-display text-3xl font-extrabold text-vidhigya-ink">Welcome aboard!</h2>
              <p className="mt-1 text-sm text-vidhigya-mist">Tell us your name so we can personalise your dashboard.</p>

              <div className="mt-8">
                <label className="text-sm font-semibold text-vidhigya-ink">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="mt-2 w-full rounded-lg border-2 border-border bg-white px-3 py-3 text-sm text-vidhigya-ink placeholder:text-vidhigya-mist focus:border-vidhigya-purple outline-none"
                />
              </div>

              <VidhigyaButton variant="primary" onClick={saveName} disabled={submitting} className="w-full mt-6">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue"}
              </VidhigyaButton>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
