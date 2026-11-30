export function matchDocument(text, documentType, requirements) {
  const normal = text.toLowerCase().replace(/\s+/g, " ");
  if (!/synthetic|specimen|demo|نمونہ/i.test(text))
    return {
      suggestedRequirementIds: [],
      confidence: "none",
      message:
        "Use a synthetic document clearly marked DEMO, SPECIMEN or SYNTHETIC. Do not upload real identity documents.",
    };
  const candidates = requirements.filter((r) => r.id === documentType);
  const matches = candidates.filter((r) =>
    r.keywords.some((k) => normal.includes(k.toLowerCase())),
  );
  const name = text
    .match(/(?:^|\n)\s*(?:name|نام)\s*[:：]\s*([^\n]{1,80})/i)?.[1]
    ?.trim();
  const expiry = text.match(
    /(?:expiry|expires|valid until|میعاد)\s*[:：]\s*(\d{4}-\d{2}-\d{2})/i,
  )?.[1];
  const reference = text.match(/\b\d{5}[- ]?\d{7}[- ]?\d\b/)?.[0];
  const extractedFields = {
    ...(name ? { name } : {}),
    ...(expiry ? { expiry } : {}),
    ...(reference
      ? {
          referenceMasked: `•••••••••${reference.replace(/[- ]/g, "").slice(-4)}`,
        }
      : {}),
  };
  return {
    suggestedRequirementIds: matches.map((r) => r.id),
    confidence: matches.length ? "suggestion-only" : "none",
    extractedFields,
    message: matches.length
      ? "Possible document match. Review the extracted text and confirm the checklist yourself. This is not identity or authenticity verification."
      : "No matching document text found. You can correct the OCR text and try again.",
  };
}
