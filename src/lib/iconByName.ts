import type { IconType } from "react-icons";
import {
  LuAward, LuBadgeCheck, LuBell, LuBookOpen, LuBookmark, LuBrain, LuBriefcase, LuBuilding2, LuCalendar,
  LuChartBar, LuCircleCheck, LuClipboardList, LuClock, LuCompass, LuCrown, LuFileText, LuFlag, LuGavel,
  LuGift, LuGlobe, LuGraduationCap, LuHandshake, LuHeart, LuIndianRupee, LuLaptop, LuLightbulb, LuMapPin,
  LuMedal, LuMessageCircle, LuMic, LuNewspaper, LuPenTool, LuRocket, LuScale, LuShieldCheck, LuSparkles,
  LuStar, LuTarget, LuThumbsUp, LuTimer, LuTrendingUp, LuTrophy, LuUserCheck, LuUsers, LuVideo, LuZap,
} from "react-icons/lu";

/**
 * Icons that CMS content (landing highlights / USPs, BOOST benefit cards) may
 * reference by name. Kept as an explicit list: a namespace import of
 * react-icons/lu would put every Lucide icon (~1.4 MB) into the main bundle.
 * Add a name here (and to the import above) to make it selectable.
 */
export const CMS_ICONS: Record<string, IconType> = {
  Award: LuAward, BadgeCheck: LuBadgeCheck, Bell: LuBell, BookOpen: LuBookOpen, Bookmark: LuBookmark,
  Brain: LuBrain, Briefcase: LuBriefcase, Building2: LuBuilding2, Calendar: LuCalendar, BarChart: LuChartBar,
  CheckCircle: LuCircleCheck, ClipboardList: LuClipboardList, Clock: LuClock, Compass: LuCompass,
  Crown: LuCrown, FileText: LuFileText, Flag: LuFlag, Gavel: LuGavel, Gift: LuGift, Globe: LuGlobe,
  GraduationCap: LuGraduationCap, Handshake: LuHandshake, Heart: LuHeart, IndianRupee: LuIndianRupee,
  Laptop: LuLaptop, Lightbulb: LuLightbulb, MapPin: LuMapPin, Medal: LuMedal, MessageCircle: LuMessageCircle,
  Mic: LuMic, Newspaper: LuNewspaper, PenTool: LuPenTool, Rocket: LuRocket, Scale: LuScale,
  ShieldCheck: LuShieldCheck, Sparkles: LuSparkles, Star: LuStar, Target: LuTarget, ThumbsUp: LuThumbsUp,
  Timer: LuTimer, TrendingUp: LuTrendingUp, Trophy: LuTrophy, UserCheck: LuUserCheck, Users: LuUsers,
  Video: LuVideo, Zap: LuZap,
};

export const CMS_ICON_NAMES = Object.keys(CMS_ICONS);

/** Resolve a CMS icon name ("Trophy" or "LuTrophy"); unknown names fall back to Sparkles. */
export function iconByName(name: string | null | undefined, fallback: IconType = LuSparkles): IconType {
  if (!name) return fallback;
  return CMS_ICONS[name.replace(/^Lu/, "")] ?? fallback;
}
