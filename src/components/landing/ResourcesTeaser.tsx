import { Link } from "react-router-dom";
import { LuBookOpen as BookOpen, LuSparkles as Sparkles, LuYoutube as Youtube, LuFileText as FileText, LuArrowRight as ArrowRight, LuBrain as Brain } from "react-icons/lu";
import VidhigyaBadge from "@/components/vidhigya/VidhigyaBadge";

// Copy follows the portal's own features and Vidhigya's study material (KB §3.4, §3.7).
const items = [
  {
    Icon: FileText,
    title: "Past Papers & Mocks",
    desc: "Practise with previous-year papers plus full-length, sectional and topic tests — with detailed analysis.",
    to: "/resources/papers",
    tone: "bg-vidhigya-orange",
  },
  {
    Icon: Brain,
    title: "AI Doubt Solver",
    desc: "Ask a question and get a step-by-step explanation in seconds.",
    to: "/ai-doubts",
    tone: "bg-vidhigya-purple",
  },
  {
    Icon: Youtube,
    title: "Live Classes",
    desc: "Live & interactive sessions with Vidhigya mentors, plus recorded sessions for revision.",
    to: "/live-classes",
    tone: "bg-vidhigya-orange",
  },
  {
    Icon: BookOpen,
    title: "Books & Magazines",
    desc: "LAWgical Series modules and the ExpLAWre and CLAT CAM monthly current-affairs magazines.",
    to: "/books",
    tone: "bg-vidhigya-purple",
  },
];

const ResourcesTeaser = () => (
  <section className="relative py-12 md:py-20 bg-gradient-to-br from-vidhigya-purple-light/40 via-white to-vidhigya-orange-light/30">
    <div className="container mx-auto px-4">
      <div className="text-center max-w-2xl mx-auto mb-8 md:mb-10">
        <VidhigyaBadge tone="blue">
          <Sparkles className="h-3 w-3 mr-1" /> Study Resources
        </VidhigyaBadge>
        <h2 className="mt-3 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-vidhigya-ink">
          Start Studying the <span className="text-vidhigya-orange">Vidhigya Way</span> — Today
        </h2>
        <p className="mt-2 text-sm md:text-base text-vidhigya-mist">
          Practice tests, live classes and study material on the Vidhigya App & Portal.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {items.map(({ Icon, title, desc, to, tone }) => (
          <Link
            key={title}
            to={to}
            className="group rounded-2xl bg-card border border-border p-5 hover-lift shadow-sm hover:shadow-xl transition-all flex flex-col"
          >
            <div className={`h-12 w-12 rounded-xl ${tone} text-white grid place-items-center shadow-md`}>
              <Icon className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-display font-bold text-vidhigya-ink text-base">{title}</h3>
            <p className="mt-1.5 text-sm text-vidhigya-mist flex-1">{desc}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-vidhigya-purple group-hover:text-vidhigya-orange">
              Open <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  </section>
);

export default ResourcesTeaser;
