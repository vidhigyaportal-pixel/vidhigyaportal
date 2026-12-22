import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuLoaderCircle as Loader2, LuShieldCheck as ShieldCheck, LuSparkles as Sparkles, LuFlame as Flame, LuHash as Hash, LuLock as Lock, LuEye as Eye, LuEyeOff as EyeOff } from "react-icons/lu";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { markKioskSession } from "@/lib/cbtKiosk";
import VidhigyaLogo from "@/components/vidhigya/VidhigyaLogo";
import Seo from "@/components/Seo";

const CbtLoginPage = () => {
  const navigate = useNavigate();
  const [roll, setRoll] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // HQ rolls are plain numeric (e.g. 93685); every franchise centre's
    // rolls are alphanumeric ({CITY_CODE}{CENTRE_CODE}{SEQ4}, e.g. KOLH0001) —
    // see assign_roll_number(). Accept both.
    const r = roll.trim();
    const pwd = password;
    if (!/^[A-Za-z0-9][A-Za-z0-9./_ -]{1,159}$/.test(r)) return toast.error("Enter your roll number (registration no).");
    if (!pwd || pwd.length < 4) return toast.error("Enter your password.");
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("cbt-login", {
        body: { roll_number: r, password: pwd },
      });
      const payload = data as {
        success?: boolean;
        error?: string;
        message?: string;
        session?: { access_token: string; refresh_token: string };
      } | null;

      // supabase-js surfaces non-2xx as error with a generic message; the real
      // reason lives in the response body (data and/or error.context).
      if (error || !payload?.success || !payload.session) {
        let msg = payload?.error || payload?.message || "";
        const ctx = (error as { context?: Response } | null)?.context;
        if (!msg && ctx && typeof ctx.json === "function") {
          try {
            const body = (await ctx.json()) as { error?: string; message?: string };
            msg = body?.error || body?.message || "";
          } catch {
            /* ignore parse failures */
          }
        }
        if (!msg) {
          const raw = error instanceof Error ? error.message : "";
          msg = /non-2xx|FunctionsHttpError/i.test(raw) ? "Unable to sign in. Please try again." : raw;
        }
        throw new Error(msg || "Unable to sign in");
      }

      const { error: sErr } = await supabase.auth.setSession({
        access_token: payload.session.access_token,
        refresh_token: payload.session.refresh_token,
      });
      if (sErr) throw sErr;
      markKioskSession();
      toast.success("Welcome, Beta! Best of luck.");
      navigate("/cbt/tests", { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to sign in");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      <Seo title="CBT Login" raw description="Vidhigya CBT kiosk login." noindex />
      {/* Left: branded blessing panel */}
      <div
        className="relative lg:w-[55%] flex flex-col justify-between p-8 lg:p-12 text-white overflow-hidden"
        style={{ background: "linear-gradient(135deg, hsl(var(--vidhigya-purple-dark)) 0%, hsl(var(--vidhigya-purple)) 60%, #0b1f3d 100%)" }}
      >
        {/* decorative accents */}
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "24px 24px" }} />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-vidhigya-orange/30 blur-3xl" />
        <div className="absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-vidhigya-orange/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <VidhigyaLogo className="h-12 w-auto" variant="white" />
        </div>

        <div className="relative max-w-lg animate-fade-in-up py-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-vidhigya-orange/20 border border-vidhigya-orange/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-vidhigya-orange">
            <Flame className="h-3.5 w-3.5" /> CBT Test Kiosk
          </div>
          <h1 className="mt-5 font-display text-4xl md:text-5xl font-black leading-tight">
            Best of luck, <span className="text-vidhigya-orange">Beta!</span>
          </h1>
          <p className="mt-5 text-lg text-white/90 leading-relaxed">
            The blessings of the entire <b className="text-white">Vidhigya family</b> are with you today.
            Walk in confident, write with focus, and make your centre proud.
          </p>
          <div className="mt-6 flex items-center gap-3 text-sm text-white/70">
            <Sparkles className="h-4 w-4 text-vidhigya-orange" />
            <span className="italic">"Integrity is doing the right thing when nobody is watching."</span>
          </div>
          <p className="mt-1 ml-7 text-xs text-white/60">— Prof. (Dr.) R. Venkata Rao, who inaugurated Vidhigya in 2014</p>
        </div>

        <div className="relative flex items-center justify-between text-xs text-white/60">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Secure exam environment</span>
          <span>Vidhigya · Indore, Madhya Pradesh</span>
        </div>
      </div>

      {/* Right: sign-in form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-10 bg-gradient-to-br from-white via-orange-50/40 to-white">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border-2 border-border bg-form shadow-xl overflow-hidden">
            <div className="px-7 pt-7 pb-2">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-vidhigya-purple">
                <ShieldCheck className="h-3.5 w-3.5" /> Secure Sign-In
              </div>
              <h2 className="mt-2 font-display text-2xl font-black text-vidhigya-ink">
                Sign in to yout test
              </h2>
              <p className="mt-1 text-sm text-vidhigya-mist">
                Use your <b>registration number</b> and <b>password</b>.
              </p>
            </div>

            <form className="px-7 pb-7 pt-5 space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="text-xs font-bold text-vidhigya-ink uppercase tracking-wide">Roll Number</label>
                <div className="mt-1.5 flex items-stretch rounded-lg border-2 border-border focus-within:border-vidhigya-purple overflow-hidden transition-colors">
                  <div className="flex items-center justify-center px-3 bg-vidhigya-mist-light border-r border-border">
                    <Hash className="h-4 w-4 text-vidhigya-mist" />
                  </div>
                  <input
                    type="text"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    value={roll}
                    onChange={(e) => setRoll(e.target.value)}
                    autoFocus
                    className="flex-1 px-3 py-3 text-sm font-semibold text-vidhigya-ink placeholder:text-vidhigya-mist/70 outline-none"
                    placeholder="e.g. 261059 or KOLH0001"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-vidhigya-ink uppercase tracking-wide">Password</label>
                <div className="mt-1.5 flex items-stretch rounded-lg border-2 border-border focus-within:border-vidhigya-purple overflow-hidden transition-colors">
                  <div className="flex items-center justify-center px-3 bg-vidhigya-mist-light border-r border-border">
                    <Lock className="h-4 w-4 text-vidhigya-mist" />
                  </div>
                  <input
                    type={showPwd ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 px-3 py-3 text-sm font-semibold text-vidhigya-ink placeholder:text-vidhigya-mist/70 outline-none"
                    placeholder="Enter password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="px-3 text-vidhigya-mist hover:text-vidhigya-ink"
                    aria-label={showPwd ? "Hide password" : "Show password"}
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-vidhigya-mist">Forgot your password? Please contact your centre.</p>
              </div>


              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-vidhigya-orange to-[#E86511] hover:from-[#E86511] hover:to-vidhigya-orange px-4 py-3 text-sm font-black text-white uppercase tracking-wider shadow-lg shadow-vidhigya-orange/30 disabled:opacity-60 transition-all"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flame className="h-4 w-4" />}
                {submitting ? "Signing in…" : "Begin My Test"}
              </button>

              <p className="text-[11px] text-vidhigya-mist text-center pt-2 leading-relaxed">
                By signing in, you agree to follow the test rules set by your invigilator.
                Tab switching is monitored.
              </p>
            </form>
          </div>

          <p className="mt-5 text-center text-xs text-vidhigya-mist">
            Trouble logging in? Speak to your <b className="text-vidhigya-ink">centre invigilator</b>.
          </p>
        </div>
      </div>
    </div>
  );
};

export default CbtLoginPage;
