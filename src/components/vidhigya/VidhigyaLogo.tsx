type LogoProps = {
  className?: string;
  /** "full" = wordmark on white; "white" = inverted version on dark bg */
  variant?: "full" | "white";
};

const VidhigyaLogo = ({ className = "h-10 w-auto", variant = "full" }: LogoProps) => {
  return (
    <span className={`inline-flex items-center whitespace-nowrap font-display text-xl font-extrabold ${variant === "white" ? "text-white" : "text-foreground"} ${className}`}>
      Vidhigya
    </span>
  );
};

export default VidhigyaLogo;
