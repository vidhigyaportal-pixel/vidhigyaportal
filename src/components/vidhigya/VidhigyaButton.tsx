import { ButtonHTMLAttributes, forwardRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "cta" | "outline" | "secondary" | "ghost-white";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  children: ReactNode;
}

const styles: Record<Variant, string> = {
  primary:
    "bg-vidhigya-purple text-white hover:bg-vidhigya-purple-dark shadow-blue",
  cta:
    "bg-vidhigya-orange text-white hover:bg-vidhigya-orange-dark font-semibold",
  outline:
    "border-2 border-vidhigya-purple text-vidhigya-purple bg-transparent hover:bg-vidhigya-purple hover:text-white",
  secondary:
    "bg-vidhigya-purple-light text-vidhigya-purple hover:bg-vidhigya-purple hover:text-white",
  "ghost-white":
    "border-2 border-white text-white bg-transparent hover:bg-white hover:text-vidhigya-purple",
};

const VidhigyaButton = forwardRef<HTMLButtonElement, Props>(
  ({ variant = "primary", className, children, ...rest }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-vidhigya-orange focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed",
        styles[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  ),
);

VidhigyaButton.displayName = "VidhigyaButton";
export default VidhigyaButton;
