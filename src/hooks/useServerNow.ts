import { useEffect, useState } from "react";
import { readServerClock, type ServerClock } from "@/lib/serverClock";

/** The current time in ms, ticking every second, from the server's clock (the device's until that is read). */
export function useServerNow(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    let clock: ServerClock | null = null;
    const tick = () => setNow(clock ? clock() : Date.now());
    const sync = () => {
      void readServerClock().then((read) => {
        if (!active || !read) return;
        clock = read;
        tick();
      });
    };
    // performance.now() can stop while a computer sleeps, so read the time again on return.
    const onVisible = () => { if (document.visibilityState === "visible") sync(); };
    sync();
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return now;
}
