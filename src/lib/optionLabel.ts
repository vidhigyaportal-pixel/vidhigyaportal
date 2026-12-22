// Resolves how MCQ option labels render: numeric "1, 2, 3, 4" vs alpha
// "A, B, C, D". Tests can pin a style explicitly via `option_label_style`
// ("numeric" / "alpha"); otherwise ("Auto" / null) the exam pattern's
// `optionStyle` decides, and unknown/legacy patterns fall back to alpha.
import { examPatternByCode } from "@/lib/examPattern";

export type OptionLabelStyle = "numeric" | "alpha";

export const resolveOptionStyle = (
  test: { option_label_style?: string | null; exam_pattern?: string | null } | null | undefined,
): OptionLabelStyle => {
  const explicit = test?.option_label_style;
  if (explicit === "numeric" || explicit === "alpha") return explicit;
  return examPatternByCode(test?.exam_pattern)?.optionStyle ?? "alpha";
};

export const optionLabel = (index: number, style: OptionLabelStyle): string =>
  style === "numeric" ? String(index + 1) : String.fromCharCode(65 + index);
