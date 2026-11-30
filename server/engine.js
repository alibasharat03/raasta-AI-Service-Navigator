import { config } from "./config.js";
export const tr = (value, language = "en") =>
  typeof value === "string" ? value : value?.[language] || value?.en || "";
export const applies = (item, answers) =>
  !item.when || answers[item.when.field] === item.when.eq;
export function cleanAnswers(spec, answers = {}) {
  const clean = {};
  for (const q of spec.questions)
    if (applies(q, clean) && q.options.some((o) => o.value === answers[q.id]))
      clean[q.id] = answers[q.id];
  return clean;
}
export function sourceIsFresh(source, now = new Date()) {
  if (!source || source.reviewStatus !== "reviewed" || !source.lastVerified)
    return false;
  const age = now.getTime() - new Date(source.lastVerified).getTime();
  return age >= -60_000 && age <= config.maxAgeDays * 86400000;
}
export function evaluate(plan, sources = [], now = new Date()) {
  const spec = plan.snapshot;
  const answers = cleanAnswers(spec, plan.answers);
  const questions = spec.questions.filter((q) => applies(q, answers));
  const pending = questions.filter((q) => !answers[q.id]);
  const requirements = spec.requirements
    .filter((r) => applies(r, answers))
    .map((r) => ({ ...r, checked: plan.checklist?.[r.id] === true }));
  const blockers = spec.blockers.filter((b) => applies(b, answers));
  const evidenceIssues = spec.sourceKeys.filter((k) => {
    const s = sources.find((s) => s.key === k);
    return (
      !sourceIsFresh(s, now) ||
      (plan.sourceHashes?.[k] && plan.sourceHashes[k] !== s?.contentHash)
    );
  });
  const mandatory = requirements.filter((r) => r.required);
  const missing = mandatory.filter((r) => !r.checked);
  let status = "needs-verification";
  if (pending.length) status = "interview";
  else if (blockers.length) status = "needs-review";
  else if (
    spec.educational ||
    evidenceIssues.length ||
    !mandatory.length ||
    !spec.sourceKeys.length
  )
    status = "needs-verification";
  else if (missing.length) status = "not-ready";
  else status = "ready";
  return {
    status,
    answers,
    nextQuestion: pending[0] || null,
    questionsAnswered: questions.length - pending.length,
    questionCount: questions.length,
    requirements,
    missingIds: missing.map((r) => r.id),
    blockers,
    evidenceIssues,
    percent: mandatory.length
      ? Math.round(
          ((mandatory.length - missing.length) / mandatory.length) * 100,
        )
      : 0,
    ready: status === "ready",
  };
}
export function inferIntent(text) {
  const t = text.toLowerCase();
  const candidates = [];
  if (/cnic|شناختی|شناخت|identity card|id card|shanakhti/.test(t))
    candidates.push("cnic");
  if (/passport|پاسپورٹ|pasport/.test(t)) candidates.push("passport");
  if (/domicile|ڈومیسائل|domisile|domisil/.test(t)) candidates.push("domicile");
  let scenario = /renew|تجدید|expire|expired|میعاد/.test(t)
    ? "renewal"
    : /lost|gum|گم|stolen|chori|چوری|damag|خراب/.test(t)
      ? "lost"
      : /modif|change|تبدیل|address|pata|پتہ/.test(t)
        ? "modification"
        : /new|first|نیا|پہلی|pehli|naya/.test(t)
          ? "new"
          : null;
  const language = /[\u0600-\u06ff]/.test(text)
    ? "ur"
    : /\b(mera|meri|mujhe|hogya|gaya|hun|hoon|karna|chahiye|hai|gum|banwana)\b/i.test(
          text,
        )
      ? "roman"
      : "en";
  const location = /karachi|کراچی/.test(t)
    ? "karachi"
    : /lahore|لاہور/.test(t)
      ? "lahore"
      : /islamabad|اسلام آباد/.test(t)
        ? "islamabad"
        : null;
  if (candidates[0] === "domicile" && !scenario) scenario = "new";
  if (/damag|خراب/.test(t) && ["passport", "cnic"].includes(candidates[0]))
    scenario = "damaged";
  if (/not (?:lost|stolen|renew|new)|gum nahi|گم نہیں/.test(t)) scenario = null;
  return {
    serviceId: candidates.length === 1 ? candidates[0] : null,
    candidates,
    scenario,
    language,
    location,
    method: "rules",
  };
}
