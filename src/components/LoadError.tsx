import { LuRotateCcw as RotateCcw, LuTriangleAlert as AlertTriangle } from "react-icons/lu";
import { Button } from "@/components/ui/button";

/** Shown when a list could not be loaded, so a failed request never looks like an empty list. */
const LoadError = ({ what, onRetry, className = "" }: { what: string; onRetry: () => void; className?: string }) => (
  <div role="alert" className={`rounded-2xl border border-destructive/30 bg-card p-10 text-center ${className}`}>
    <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-destructive" />
    <p className="text-sm font-semibold text-foreground">We could not load {what}.</p>
    <p className="mt-1 text-xs text-muted-foreground">Check your internet connection and try again.</p>
    <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={onRetry}>
      <RotateCcw className="h-3.5 w-3.5" /> Retry
    </Button>
  </div>
);

export default LoadError;
