import bannerPhysics from "@/assets/landing-banners/banner-physics.jpg";
import bannerChemistry from "@/assets/landing-banners/banner-chemistry.jpg";
import type { BannerItem } from "@/lib/landingSchemas";

export const DEFAULT_BANNERS: BannerItem[] = [
  {
    image_url: bannerPhysics,
    caption: "Physics — Mechanics & Waves (Class 12)",
    alt: "Physics course thumbnail",
  },
  {
    image_url: bannerChemistry,
    caption: "Chemistry — Organic & Inorganic (Class 12)",
    alt: "Chemistry course thumbnail",
  },
];
