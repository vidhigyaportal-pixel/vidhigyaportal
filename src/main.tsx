import { createRoot } from "react-dom/client";
import { IconContext } from "react-icons";
import App from "./App.tsx";
import "./index.css";
import "katex/dist/katex.min.css";

// react-icons default to 1em; keep the 24px default the UI was designed with.
// Icons sized with Tailwind classes (h-4 w-4 …) or a size prop are unaffected.
const iconDefaults = { size: "24" };

createRoot(document.getElementById("root")!).render(
  <IconContext.Provider value={iconDefaults}>
    <App />
  </IconContext.Provider>,
);
