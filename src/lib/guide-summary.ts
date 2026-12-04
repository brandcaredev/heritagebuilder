export const getGuideSummary = (guide: {
  summary?: string | null;
  bio?: string | null;
}) => guide.summary?.trim() || guide.bio?.trim() || "";
