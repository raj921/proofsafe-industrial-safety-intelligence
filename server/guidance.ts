export type GuidanceSource = {
  id: string;
  title: string;
  publisher: string;
  url: string;
  scope: string;
  summary: string;
  tags: string[];
};

export const GUIDANCE_SOURCES: GuidanceSource[] = [
  {
    id: "factories-act-sections-36-37",
    title: "The Factories Act, 1948 — Sections 36 and 37",
    publisher: "DGFASLI",
    url: "https://dgfasli.gov.in/public/Admin/Cms/AllPdf/factories-act-1948.pdf",
    scope: "Confined spaces and work involving explosive or inflammable dust, gas, fume, or vapour.",
    summary: "Use verified atmospheric controls and competent-person checks for confined spaces. Before welding, cutting, brazing, or similar heat work, flammable materials or fumes must be removed or made safe.",
    tags: ["confined", "space", "hot", "work", "gas", "fume", "welding", "ventilation", "permit"],
  },
  {
    id: "oisd-work-permit-system",
    title: "OISD-STD-105: Work Permit System",
    publisher: "Oil Industry Safety Directorate",
    url: "https://www.oisd.gov.in/en-in/oisd-standards-list",
    scope: "Current OISD standards list identifies the August 2023 edition of OISD-STD-105.",
    summary: "Use this as a work-permit control reference for the petroleum sector. It is not automatically a universal compliance rule for steel plants; configure the product to the site’s applicable rules and SOPs.",
    tags: ["permit", "work", "hot", "concurrent", "audit", "issuer", "receiver", "safety"],
  },
  {
    id: "dgfasli-state-factory-rules",
    title: "DGFASLI FAQ — State and UT factory rules",
    publisher: "DGFASLI",
    url: "https://dgfasli.gov.in/en/faq",
    scope: "Factory Act enforcement and applicable factory rules are administered by the relevant State or UT authority.",
    summary: "Treat this panel as cited guidance, not a legal determination. A production deployment requires review against the site’s State Factory Rules, licence conditions, and approved procedures.",
    tags: ["compliance", "factory", "state", "rules", "audit", "approval", "legal"],
  },
];

function terms(query: string): string[] {
  return Array.from(new Set(query.toLowerCase().match(/[a-z0-9]+/g) ?? [])).filter((term) => term.length > 2);
}

export function searchGuidance(query: string, limit = 3): GuidanceSource[] {
  const queryTerms = terms(query);
  const score = (source: GuidanceSource) => {
    const title = source.title.toLowerCase();
    const body = `${source.scope} ${source.summary}`.toLowerCase();
    return queryTerms.reduce((total, term) => total
      + (source.tags.includes(term) ? 4 : 0)
      + (title.includes(term) ? 2 : 0)
      + (body.includes(term) ? 1 : 0), 0);
  };

  return GUIDANCE_SOURCES
    .map((source, index) => ({ source, score: score(source), index }))
    .filter((item) => item.score > 0 || queryTerms.length === 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, limit)
    .map((item) => item.source);
}
