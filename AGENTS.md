# Instructions for AI agents

1. Read `CONTEXT.md` (domain model, roles, centres, RLS rules) and `PROGRESS.md` (status, next step, roadmap) before starting.
2. Before you finish, update `PROGRESS.md`: module status, health-check numbers you re-ran, and one dated line in the change log.
   Only mark something done if you verified it, and say how.
3. Vidhigya facts (people, results, centres, exam patterns) come only from the brochure knowledge base:
   `../vidhigya-lp/knowledge/Vidhigya_Brochures_Agent_Knowledge_Prompt.md`. Never invent fees, dates, results or people.
4. Conventions: Tailwind `vidhigya-*` colours, `src/components/vidhigya/*` brand components,
   icons from `react-icons/lu` (`import { LuX as X } from "react-icons/lu"`).
5. Use npm (not bun). On Windows PowerShell use `npm.cmd` if script execution is disabled.
6. Database changes go in a new file under `supabase/migrations/`; never edit the live database directly.
