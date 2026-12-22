import { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "blue" | "orange" | "gray";

const map: Record<Tone, string> = {
  blue: "bg-vidhigya-purple-light text-vidhigya-purple",
  orange: "bg-vidhigya-orange-light text-vidhigya-orange-dark",
  gray: "bg-vidhigya-mist-light text-vidhigya-mist",
};

interface Props {
  tone?: Tone;
  /** Alias for `tone` to keep page code ergonomic. */
  variant?: Tone;
  className?: string;
  children: ReactNode;
}

const VidhigyaBadge = ({ tone, variant, className, children }: Props) => {
  const finalTone: Tone = variant ?? tone ?? "blue";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold",
        map[finalTone],
        className,
      )}
    >
      {children}
    </span>
  );
};

export default VidhigyaBadge;
