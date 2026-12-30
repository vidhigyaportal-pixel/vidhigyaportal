import { useState } from "react";
import { LuPlus as Plus, LuMinus as Minus, LuCircleHelp as HelpCircle } from "react-icons/lu";
import VidhigyaBadge from "@/components/vidhigya/VidhigyaBadge";
import { useCentreCount } from "@/hooks/useCenters";
import { SHOW_BOOST } from "@/lib/features";

// Answers are supported by Vidhigya's brochure knowledge base (KB §3.3–3.5, §4.1, §1.1).
// The BOOST item is old scholarship-test content; it is shown only when SHOW_BOOST is on.
const getFaqs = (centreCount: number) => [
  {
    q: "What can I do on Vidhigya?",
    a: "Browse courses, access your study materials, and review your practice test results.",
  },
  {
    q: "Which exams do you prepare students for?",
    a: "CLAT, AILET and other UG law entrances such as SLAT and MHCET Law; CLAT PG, AILET PG and other LL.M. entrances through Vidhigya AfterCollege; IPMAT and other integrated management entrances such as JIPMAT, NPAT and SET; and CUET (UG). There is also a Retakers Batch for CLAT.",
  },
  {
    q: "Can I learn online or only in classroom?",
    a: `Both. Classroom programmes run at our ${centreCount}+ centres, and you can also learn from home through the Online Distance Learning Program or an online classroom programme.`,
  },
  {
    q: "Which CLAT programme should I choose?",
    a: "Aspire (2 years) and Vision+ (2 years, intensive) are for students in Class 11th & 12th; Target (1 year) is for Class 12th; Vision (1 year) is for students who have finished Class 12th; and Rapid is a short-term CLAT crash course.",
  },
  {
    q: "What is the CLAT exam pattern?",
    a: "As printed in Vidhigya's brochure: an offline MCQ paper of 120 questions in 120 minutes, +1 for each correct answer and −0.25 for each wrong one. Weightage: English 20%, Current Affairs incl. GK 25%, Logical Reasoning 20%, Legal Reasoning 25% and Quantitative Techniques 10%. Always check the latest official notification.",
  },
  {
    q: "What study material do I get?",
    a: "CLAT students get the LAWgical Series concept & practice modules, the ExpLAWre and CLAT CAM monthly current-affairs magazines, a Mock Analysis Diary and Weekly Round Up handouts. IPMAT and CUET programmes have their own concept & practice modules, daily class sheets and weekly current-affairs handouts.",
  },
  {
    q: "What is the BOOST scholarship and how do I qualify?",
    a: "BOOST is our annual scholarship test open to Classes V–XII. You can win up to 90% off on tuition. Register at ₹99 and appear on any of the scheduled Sundays.",
  },
  {
    q: "Is there a fee refund policy?",
    a: "Contact the admissions team for the refund terms that apply to your course.",
  },
  {
    q: "Will I get a personal mentor?",
    a: "Yes. Saanidhya is Vidhigya's exclusive 1-on-1 mentorship by NLU alumni, to analyse your strengths and weaknesses and plan your preparation.",
  },
  {
    q: "Is there support for parents to track progress?",
    a: "Yes. Parents Connect provides biometric attendance, real-time score updates and regular parent-teacher meetings.",
  },
  {
    q: "Do you have a centre in my city?",
    a: `Vidhigya has ${centreCount}+ centres across India, with its head office in Indore. Use the Centres section above to find the one nearest you — or learn online.`,
  },
  {
    q: "What makes Vidhigya different from other coaching brands?",
    a: "Vidhigya points to results you can verify (real ranks from its Classroom Program), topper-trusted material and mentorship, what it reports as India's highest classroom selection ratio (1 out of every 4 classroom students enters an NLU), and teachers who've been there — NLU alumni and exam veterans.",
  },
];

const LandingFAQ = () => {
  const [open, setOpen] = useState<number | null>(0);
  const centreCount = useCentreCount();
  const faqs = getFaqs(centreCount).filter((f) => SHOW_BOOST || !f.q.includes("BOOST"));
  return (
    <section className="relative py-12 md:py-20 bg-white">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="text-center mb-8">
          <VidhigyaBadge tone="blue">
            <HelpCircle className="h-3 w-3 mr-1" /> Before You Decide
          </VidhigyaBadge>
          <h2 className="mt-3 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink">
            Questions Parents & Students <span className="text-vidhigya-orange">Always Ask</span>
          </h2>
        </div>
        <div className="divide-y divide-border rounded-2xl border border-border bg-vidhigya-cream/30 overflow-hidden">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <button
                key={f.q}
                onClick={() => setOpen(isOpen ? null : i)}
                className="w-full text-left px-5 py-4 hover:bg-white transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-display font-bold text-vidhigya-ink text-sm md:text-base">{f.q}</span>
                  <span className="shrink-0 h-7 w-7 rounded-full bg-vidhigya-purple text-white grid place-items-center mt-0.5">
                    {isOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  </span>
                </div>
                {isOpen && <p className="mt-3 text-sm text-vidhigya-mist leading-relaxed">{f.a}</p>}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default LandingFAQ;
