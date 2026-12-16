import { Link } from "react-router-dom";
import Seo from "@/components/Seo";
import { buttonVariants } from "@/components/ui/button";

export default function AboutPage() {
  return (
    <section className="container mx-auto max-w-4xl px-4 py-16 md:py-24">
      <Seo
        title="About Vidhigya"
        description="Learn how to find courses, study resources, and practice tests on Vidhigya."
        path="/about"
      />
      <h1 className="font-display text-4xl font-extrabold md:text-5xl">About Vidhigya</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        Vidhigya brings together courses, study materials, and practice tests. Students can follow their lessons,
        complete assessments, and review their progress in one place.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/courses" className={buttonVariants()}>Explore courses</Link>
        <Link to="/contact" className={buttonVariants({ variant: "outline" })}>Contact us</Link>
      </div>
    </section>
  );
}
