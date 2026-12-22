import { useState } from "react";
import { LuMail as Mail, LuPhone as Phone, LuMapPin as MapPin, LuMessageCircle as MessageCircle, LuSend as Send, LuCircleCheck as CheckCircle2, LuLoaderCircle as Loader2, LuClock as Clock, LuChevronDown as ChevronDown } from "react-icons/lu";
import { z } from "zod";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import VidhigyaButton from "@/components/vidhigya/VidhigyaButton";
import VidhigyaCard from "@/components/vidhigya/VidhigyaCard";
import VidhigyaBadge from "@/components/vidhigya/VidhigyaBadge";
import contactHero from "@/assets/contact-hero.webp";
import { FloatingIcons, DotTexture, GlowBlob } from "@/components/vidhigya/VidhigyaDecor";
import SubmissionSuccess from "@/components/SubmissionSuccess";
import { sendConfirmation } from "@/lib/sendConfirmation";
import Seo from "@/components/Seo";
import { useFranchiseContacts } from "@/hooks/useFranchiseContacts";
import { useContactChannels, type ContactChannel } from "@/hooks/useContactChannels";
import { getEnquiryAttribution } from "@/lib/enquiryAttribution";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Invalid email").max(255),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number")),
  subject: z.string().trim().max(150).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Please share a few details").max(2000),
});

const KIND_ICON: Record<ContactChannel["kind"], typeof Phone> = {
  phone: Phone,
  email: Mail,
  whatsapp: MessageCircle,
};

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const { channels } = useContactChannels();
  const { sections: franchiseSections } = useFranchiseContacts();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = contactSchema.safeParse(form);
    if (!parsed.success) {
      toast({ title: parsed.error.issues[0].message, variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const { data: dup } = await supabase.rpc("enquiry_recently_submitted", {
        _email: parsed.data.email,
        _phone: parsed.data.phone,
      });
      if (dup) {
        toast({
          title: "We already have your enquiry",
          description: "Our team will reach out shortly. Please wait 24 hours before resubmitting.",
          variant: "destructive",
        });
        setSubmitting(false);
        return;
      }
      const { error } = await supabase.from("enquiries").insert({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        message: parsed.data.subject ? `[${parsed.data.subject}]\n\n${parsed.data.message}` : parsed.data.message,
        source: "contact",
        region: "india",
        ...getEnquiryAttribution(window.location.search),
      });
      if (error) throw error;
      setSubmitted(true);
      void sendConfirmation({
        templateName: "enquiry-confirmation",
        recipientEmail: parsed.data.email,
        idempotencyKey: `enquiry-contact-${parsed.data.email}-${Date.now()}`,
        templateData: { name: parsed.data.name, source: "contact", message: parsed.data.message },
      });
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch (err) {
      toast({
        title: "Something went wrong",
        description: err instanceof Error ? err.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title="Contact Us | Vidhigya"
        description="Get in touch with Vidhigya for admissions, course enquiries and centre information. Call, email or visit any of our centres across India."
        path="/contact"
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-[hsl(var(--navy))] text-white py-14 md:py-20">
        <img
          src={contactHero}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[hsl(var(--navy))]/85 via-[hsl(var(--navy2))]/75 to-[hsl(222,47%,15%)]/90" />
        <FloatingIcons defaultTone="white" />
        <DotTexture tone="white" className="opacity-30 decor-fade" />
        <div className="container relative z-10 mx-auto px-4 text-center max-w-3xl">
          <VidhigyaBadge variant="orange" className="mb-4">
            Reach Us
          </VidhigyaBadge>
          <h1 className="font-display text-4xl md:text-5xl font-bold mb-4">
            We're here to <span className="text-vidhigya-orange">guide you</span>.
          </h1>
          <p className="text-white/85 text-lg">
            Have questions about courses, admissions, BOOST, or careers? Drop us a message — a Vidhigya counsellor will
            respond within 24 hours.
          </p>
        </div>
      </section>

      <section className="py-14">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="grid lg:grid-cols-5 gap-8 items-start">
            {/* Form */}
            <VidhigyaCard className="lg:col-span-3 p-8 form-surface">
              {submitted ? (
                <SubmissionSuccess
                  title="Thank you! Your message is on its way."
                  message="Our admissions team will call you within the next 24 hours. Please keep your phone handy."
                  onReset={() => setSubmitted(false)}
                  ctaLabel="Back to Home"
                />
              ) : (
                <>
                  <h2 className="font-display text-2xl font-bold text-vidhigya-ink mb-1">Send us a message</h2>
                  <p className="text-sm text-muted-foreground mb-6">
                    Fill the form and our admissions team will reach out.
                  </p>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-vidhigya-ink uppercase tracking-wide">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          placeholder="Your name"
                          maxLength={100}
                          required
                          className="mt-1 w-full rounded-lg border border-border bg-white px-4 py-3 text-sm text-vidhigya-ink focus:outline-none focus:ring-2 focus:ring-vidhigya-orange"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-vidhigya-ink uppercase tracking-wide">
                          Phone *
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="[6-9][0-9]{9}"
                          maxLength={10}
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                          placeholder="10-digit mobile"
                          required
                          className="mt-1 w-full rounded-lg border border-border bg-white px-4 py-3 text-sm text-vidhigya-ink focus:outline-none focus:ring-2 focus:ring-vidhigya-orange"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-vidhigya-ink uppercase tracking-wide">Email *</label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="you@example.com"
                        maxLength={255}
                        required
                        className="mt-1 w-full rounded-lg border border-border bg-white px-4 py-3 text-sm text-vidhigya-ink focus:outline-none focus:ring-2 focus:ring-vidhigya-orange"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-vidhigya-ink uppercase tracking-wide">Subject</label>
                      <select
                        value={form.subject}
                        onChange={(e) => setForm({ ...form, subject: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-border bg-white px-4 py-3 text-sm text-vidhigya-ink focus:outline-none focus:ring-2 focus:ring-vidhigya-orange"
                      >
                        <option value="">Select a topic</option>
                        <option value="JEE Admission">JEE Admission</option>
                        <option value="NEET Admission">NEET Admission</option>
                        <option value="Foundation (Class 5-10)">Foundation (Class 5-10)</option>
                        <option value="BOOST Scholarship">BOOST Scholarship</option>
                        <option value="Centre Visit">Centre Visit</option>
                        <option value="Careers">Careers</option>
                        <option value="General Enquiry">General Enquiry</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-vidhigya-ink uppercase tracking-wide">
                        Message *
                      </label>
                      <textarea
                        rows={5}
                        value={form.message}
                        onChange={(e) => setForm({ ...form, message: e.target.value })}
                        placeholder="Tell us about your goals, current class, target exam…"
                        maxLength={2000}
                        required
                        className="mt-1 w-full rounded-lg border border-border bg-white px-4 py-3 text-sm text-vidhigya-ink focus:outline-none focus:ring-2 focus:ring-vidhigya-orange resize-none"
                      />
                    </div>
                    <VidhigyaButton type="submit" variant="cta" disabled={submitting} className="w-full">
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Sending…
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" /> Send Message
                        </>
                      )}
                    </VidhigyaButton>
                    <p className="text-xs text-muted-foreground text-center">
                      By submitting, you agree to be contacted by Vidhigya admissions team.
                    </p>
                  </form>
                </>
              )}
            </VidhigyaCard>

            {/* Right column: channels + HQ */}
            <div className="lg:col-span-2 space-y-5">
              <VidhigyaCard>
                <h3 className="font-display text-lg font-bold text-vidhigya-ink mb-4">Direct Channels</h3>
                <div className="space-y-3">
                  {channels.map((c) => {
                    const Icon = KIND_ICON[c.kind] ?? Phone;
                    return (
                      <a
                        key={c.id}
                        href={c.href}
                        target={c.href.startsWith("http") ? "_blank" : undefined}
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-lg p-3 hover:bg-vidhigya-purple-light transition-colors group"
                      >
                        <div className="h-9 w-9 rounded-lg bg-vidhigya-purple-light text-vidhigya-purple flex items-center justify-center group-hover:bg-vidhigya-purple group-hover:text-white transition-colors">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs text-muted-foreground">{c.label}</div>
                          <div className="text-sm font-semibold text-vidhigya-ink truncate">{c.value}</div>
                        </div>
                      </a>
                    );
                  })}
                </div>

                <details className="group mt-4 border-t border-border pt-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-display text-base font-bold text-vidhigya-ink [&::-webkit-details-marker]:hidden">
                    Franchise
                    <ChevronDown className="h-5 w-5 text-vidhigya-purple transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="mt-3 space-y-4">
                    {franchiseSections.map((section) => (
                      <div key={section.region}>
                        <div className="text-xs font-bold uppercase tracking-wide text-vidhigya-orange">{section.region}</div>
                        {section.region === "Karnataka Business Associate" && (
                          <div className="mt-1 text-sm font-semibold text-vidhigya-purple">Golden Grove Learning Pvt. Ltd.</div>
                        )}
                        <div className="mt-1 space-y-1">
                          {section.people.map((p) => (
                            <a
                              key={p.phone}
                              href={`tel:+91${p.phone}`}
                              className="flex items-center gap-3 rounded-lg p-3 hover:bg-vidhigya-purple-light transition-colors group/row"
                            >
                              <div className="h-9 w-9 shrink-0 rounded-lg bg-vidhigya-purple-light text-vidhigya-purple flex items-center justify-center group-hover/row:bg-vidhigya-purple group-hover/row:text-white transition-colors">
                                <Phone className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-vidhigya-ink">{p.name}</div>
                                <div className="text-xs text-muted-foreground">{p.role}</div>
                                <div className="text-sm font-semibold text-vidhigya-purple">+91 {p.phone}</div>
                              </div>
                            </a>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              </VidhigyaCard>

              <VidhigyaCard>
                <h3 className="font-display text-lg font-bold text-vidhigya-ink mb-4 flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-vidhigya-orange" /> Indore Head Office
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  1st, 2nd & 4th Floor, Tulsi Tower, Geeta Bhawan Sq., A.B. Road, Indore (M.P.), India
                </p>
                <div className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
                  <Clock className="h-4 w-4 text-vidhigya-orange mt-0.5" />
                  <span>Mon–Sat · 9:00 AM – 7:00 PM IST</span>
                </div>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Vidhigya+Tulsi+Tower+Geeta+Bhawan+Indore"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block mt-4"
                >
                  <VidhigyaButton variant="outline" className="w-full text-sm">
                    Open in Maps
                  </VidhigyaButton>
                </a>
              </VidhigyaCard>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
