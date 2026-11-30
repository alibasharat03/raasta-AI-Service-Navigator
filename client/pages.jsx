import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Send,
  ShieldCheck,
  IdCard,
  BookOpen,
  MapPin,
  FileText,
  Check,
  ChevronRight,
  FolderOpen,
  Plus,
  Search,
  ArrowLeft,
  RefreshCw,
  Printer,
  Trash2,
  Upload,
  Download,
  CheckCircle2,
  Clock,
  MessageSquare,
  LockKeyhole,
  Globe,
  AlertTriangle,
} from "lucide-react";
import { api } from "./api.js";
import { t, tr } from "./i18n.js";
import {
  useApp,
  useResource,
  Loading,
  ErrorState,
  Notice,
  Badge,
} from "./App.jsx";
import DocumentPanel from "./documents.jsx";
const icons = { cnic: IdCard, passport: BookOpen, domicile: MapPin };
const date = (v) =>
  v
    ? new Date(v).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;
export function Modal({ title, children, onClose }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="modal"
    >
      <div className="modal-heading">
        <h2>{title}</h2>
        <button className="icon-button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function PlanCard({ plan }) {
  const { lang } = useApp();
  const Icon = icons[plan.serviceId] || FileText;
  return (
    <Link className="plan-card" to={`/plans/${plan.id}`}>
      <span className={`service-icon ${plan.serviceId}`}>
        <Icon size={22} />
      </span>
      <div>
        <h3>{tr(plan.snapshot.title, lang)}</h3>
        <small>
          {date(plan.updatedAt)} · v{plan.procedureVersion}
        </small>
      </div>
      <Badge status={plan.evaluation.status} lang={lang} />
      <ChevronRight size={18} />
    </Link>
  );
}
export function Home() {
  const { lang, setLang, session } = useApp();
  const navigate = useNavigate();
  const resource = useResource("/services");
  const recent = useResource("/plans");
  const [goal, setGoal] = useState(""),
    [query, setQuery] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [pick, setPick] = useState(null);
  const examples = [
    {
      en: "I lost my CNIC in Karachi",
      ur: "کراچی میں میرا شناختی کارڈ گم ہو گیا ہے",
      roman: "Mera CNIC gum hogya hai, Karachi mein hun",
    },
    {
      en: "I need to renew my passport",
      ur: "مجھے پاسپورٹ کی تجدید کرنی ہے",
      roman: "Mujhe passport renew karwana hai",
    },
    {
      en: "How do I apply for a domicile?",
      ur: "ڈومیسائل کے لیے درخواست کیسے دوں؟",
      roman: "Domicile ke liye apply kaise karun?",
    },
  ];
  async function create(serviceId, scenario, extra = {}) {
    setBusy(true);
    setError("");
    try {
      const p = await api("/plans", {
        method: "POST",
        body: {
          serviceId,
          scenario,
          language: extra.language || lang,
          goal,
          ...(extra.location ? { location: extra.location } : {}),
        },
      });
      navigate(`/plans/${p.id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function start(e) {
    e?.preventDefault();
    if (!goal.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await api("/navigate", {
        method: "POST",
        body: {
          text: goal,
          ...(localStorage.getItem("raasta-language")
            ? { language: lang }
            : {}),
        },
      });
      setLang(result.language);
      if (
        result.serviceId &&
        result.scenario &&
        resource.data?.services
          .find((s) => s.id === result.serviceId)
          ?.scenarios.includes(result.scenario)
      )
        await create(result.serviceId, result.scenario, result);
      else setPick(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const list =
    resource.data?.services.filter((s) =>
      JSON.stringify(s).toLowerCase().includes(query.toLowerCase()),
    ) || [];
  return (
    <div className="page home-page">
      <div className="page-heading">
        <span className="eyebrow">YOUR CITIZEN WORKSPACE</span>
        <h1>{t("heading", lang)}</h1>
        <p>{t("intro", lang)}</p>
      </div>
      <section className="start-surface" aria-label={t("navigator", lang)}>
        <div className="start-label">
          <span className="sparkle">✦</span>{" "}
          {lang === "ur"
            ? "اپنی صورتحال سے شروع کریں"
            : lang === "roman"
              ? "Apni situation se shuru karein"
              : "Start with your situation"}
          <span className="mode-pill">
            {session.capabilities.ai
              ? "AI + guided rules"
              : "Guided mode · AI not connected"}
          </span>
        </div>
        <form onSubmit={start}>
          <label className="sr-only" htmlFor="goal">
            {t("placeholder", lang)}
          </label>
          <textarea
            id="goal"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder={t("placeholder", lang)}
            maxLength={2000}
            rows={3}
          />
          <div className="prompt-footer">
            <span>
              <LockKeyhole size={14} />{" "}
              {lang === "ur"
                ? "شناختی نمبر نہ لکھیں"
                : lang === "roman"
                  ? "Identity numbers share na karein"
                  : "No identity numbers needed"}
            </span>
            <button className="button lime" disabled={busy || !goal.trim()}>
              {busy ? (
                <span className="spinner dark" />
              ) : (
                <ArrowUpRight size={18} />
              )}{" "}
              {t("start", lang)}
            </button>
          </div>
        </form>
      </section>
      <div className="suggestions">
        {examples.map((x, i) => (
          <button key={i} onClick={() => setGoal(tr(x, lang))}>
            {tr(x, lang)}
            <ArrowUpRight size={13} />
          </button>
        ))}
      </div>
      {error && <Notice type="error">{error}</Notice>}
      <section>
        <div className="section-heading">
          <h2>{t("supported", lang)}</h2>
          <label className="search-field">
            <Search size={16} />
            <input
              aria-label={t("search", lang)}
              placeholder={t("search", lang)}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        {resource.loading ? (
          <Loading />
        ) : resource.error ? (
          <ErrorState error={resource.error} retry={resource.reload} />
        ) : (
          <div className="service-grid">
            {list.map((s, i) => {
              const Icon = icons[s.id];
              return (
                <button
                  className="service-card"
                  key={s.id}
                  onClick={() => setPick({ serviceId: s.id, language: lang })}
                >
                  <div className="service-top">
                    <span className={`service-icon ${s.id}`}>
                      <Icon size={25} />
                    </span>
                    <span className="service-number">0{i + 1}</span>
                  </div>
                  <h3>
                    {s.name}
                    <ArrowUpRight size={20} />
                  </h3>
                  <p>{tr(s.description, lang)}</p>
                  <div className="service-bottom">
                    <span>{s.department}</span>
                    <span
                      className={`source-dot ${s.sourceStatus === "reviewed" ? "reviewed" : ""}`}
                    >
                      {t(
                        s.sourceStatus === "reviewed"
                          ? "reviewed"
                          : "unreviewed",
                        lang,
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
            {!list.length && <p>No matching service.</p>}
          </div>
        )}
      </section>
      <section className="recent-section">
        <div className="section-heading">
          <h2>{t("recent", lang)}</h2>
          <Link to="/plans" className="text-link">
            {t("viewAll", lang)}
            <ArrowRight size={15} />
          </Link>
        </div>
        {recent.error ? (
          <ErrorState error={recent.error} retry={recent.reload} />
        ) : recent.data?.plans.length ? (
          <div className="plan-list">
            {recent.data.plans.slice(0, 3).map((p) => (
              <PlanCard key={p.id} plan={p} />
            ))}
          </div>
        ) : (
          <div className="empty-plans">
            <span className="empty-icon">
              <FolderOpen size={24} />
            </span>
            <div>
              <h3>{t("emptyPlans", lang)}</h3>
              <p>{t("emptyPlansBody", lang)}</p>
            </div>
          </div>
        )}
      </section>
      <div className="assurance-strip">
        <ShieldCheck size={21} />
        <div>
          <strong>
            {lang === "ur"
              ? "ثبوت پہلے، اندازے نہیں"
              : lang === "roman"
                ? "Pehle evidence, andazay nahi"
                : "Evidence first. Clear next steps."}
          </strong>
          <p>{t("noGovernmentAccess", lang)}</p>
        </div>
        <Link to="/sources">
          <ArrowUpRight size={21} />
          <span className="sr-only">Sources</span>
        </Link>
      </div>
      {pick && (
        <Modal
          title={t(pick.serviceId ? "chooseScenario" : "chooseService", lang)}
          onClose={() => setPick(null)}
        >
          {pick.warning && <Notice>{pick.warning}</Notice>}
          <div className="choice-list">
            {!pick.serviceId
              ? resource.data?.services.map((s) => (
                  <button
                    className="choice-button"
                    key={s.id}
                    onClick={() => setPick({ ...pick, serviceId: s.id })}
                  >
                    {s.name}
                    <ChevronRight size={18} />
                  </button>
                ))
              : resource.data?.services
                  .find((s) => s.id === pick.serviceId)
                  ?.scenarios.map((s) => (
                    <button
                      disabled={busy}
                      className="choice-button"
                      key={s}
                      onClick={() => create(pick.serviceId, s, pick)}
                    >
                      {tr(resource.data.scenarioLabels[s], lang)}
                      <ArrowRight size={18} />
                    </button>
                  ))}
          </div>
          {error && <Notice type="error">{error}</Notice>}
        </Modal>
      )}
    </div>
  );
}
export function Plans() {
  const { lang, session } = useApp();
  const [page, setPage] = useState(1);
  const r = useResource(`/plans?page=${page}`);
  return (
    <div className="page">
      <div className="page-heading heading-row">
        <div>
          <span className="eyebrow">YOUR PROGRESS</span>
          <h1>{t("plans", lang)}</h1>
          <p>{session.user ? t("authIntro", lang) : t("guestNote", lang)}</p>
        </div>
        <Link to="/" className="button primary">
          <Plus size={17} />
          {t("newPlan", lang)}
        </Link>
      </div>
      {r.loading ? (
        <Loading />
      ) : r.error ? (
        <ErrorState error={r.error} retry={r.reload} />
      ) : (
        <>
          <div className="plan-list">
            {r.data.plans.map((p) => (
              <PlanCard key={p.id} plan={p} />
            ))}
          </div>
          {!r.data.plans.length && (
            <div className="empty-large">
              <FolderOpen size={38} />
              <h2>{t("emptyPlans", lang)}</h2>
              <p>{t("emptyPlansBody", lang)}</p>
              <Link className="button primary" to="/">
                {t("newPlan", lang)}
                <ArrowRight size={16} />
              </Link>
            </div>
          )}
          <div className="pagination">
            <button
              className="button secondary"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              {t("previous", lang)}
            </button>
            <span>
              {page} / {Math.max(1, Math.ceil(r.data.total / 20))}
            </span>
            <button
              className="button secondary"
              disabled={page * 20 >= r.data.total}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("next", lang)}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
export function PlanPage() {
  const { id } = useParams(),
    { lang, session } = useApp(),
    navigate = useNavigate();
  const r = useResource(`/plans/${id}`);
  const [tab, setTab] = useState("interview"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [editing, setEditing] = useState(null),
    [deleting, setDeleting] = useState(false),
    [ask, setAsk] = useState(""),
    [response, setResponse] = useState(null);
  useEffect(() => {
    setTab("interview");
    setEditing(null);
    setResponse(null);
  }, [id]);
  async function mutate(path, body, method = "POST") {
    setBusy(true);
    setError("");
    try {
      const p = await api(`/plans/${id}${path}`, { method, body });
      r.setData(p);
      setEditing(null);
      return p;
    } catch (e) {
      setError(e.message);
      if (e.status === 409) r.reload();
    } finally {
      setBusy(false);
    }
  }
  if (r.loading) return <Loading />;
  if (r.error) return <ErrorState error={r.error} retry={r.reload} />;
  const p = r.data,
    e = p.evaluation,
    q = editing || e.nextQuestion;
  const sourceChanged = e.evidenceIssues.some((k) =>
    p.sources.some((s) => s.key === k && s.fresh),
  );
  async function askQuestion(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api(`/plans/${id}/ask`, {
        method: "POST",
        body: { question: ask },
      });
      setResponse(data);
      setAsk("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page plan-page">
      <Link to="/plans" className="back-link">
        <ArrowLeft size={15} />
        {t("plans", lang)}
      </Link>
      <div className="page-heading heading-row">
        <div>
          <span className="eyebrow">
            YOUR PERSONALISED GUIDE · V{p.procedureVersion}
          </span>
          <h1>{tr(p.snapshot.title, lang)}</h1>
          <p>{p.goal || tr(p.snapshot.description, lang)}</p>
        </div>
        <div className="heading-actions">
          <button className="button secondary" onClick={() => window.print()}>
            <Printer size={16} />
            {t("print", lang)}
          </button>
          <button
            className="icon-button danger"
            aria-label={t("delete", lang)}
            onClick={() => setDeleting(true)}
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>
      {p.snapshot.educational && (
        <Notice>
          <strong>{t("illustrative", lang)}</strong>
          <p>{t("illustrativeBody", lang)}</p>
        </Notice>
      )}
      {(p.updateAvailable || sourceChanged) && (
        <Notice>
          <p>{t("refreshNote", lang)}</p>
          <button
            className="button small secondary"
            disabled={busy}
            onClick={async () => {
              const next = await mutate("/refresh", {});
              if (next) navigate(`/plans/${next.id}`);
            }}
          >
            <RefreshCw size={14} />
            {t("refresh", lang)}
          </button>
        </Notice>
      )}
      {error && <Notice type="error">{error}</Notice>}
      <div className="plan-layout">
        <div className="plan-main">
          <nav className="plan-tabs" aria-label="Plan sections">
            {[
              ["interview", "interview"],
              ["checklist", "checklist"],
              ["timeline", "timeline"],
              ["evidence", "evidence"],
            ].map(([key, label], i) => (
              <button
                className={tab === key ? "active" : ""}
                key={key}
                onClick={() => setTab(key)}
                aria-current={tab === key ? "page" : undefined}
              >
                <span>{i + 1}</span>
                {t(label, lang)}
              </button>
            ))}
          </nav>
          {tab === "interview" && (
            <section className="panel interview-panel">
              <div className="section-heading">
                <h2>{t("interview", lang)}</h2>
                <span className="muted">
                  {e.questionsAnswered}/{e.questionCount}
                </span>
              </div>
              <div className="slim-progress">
                <span
                  style={{
                    width: `${e.questionCount ? (e.questionsAnswered / e.questionCount) * 100 : 0}%`,
                  }}
                />
              </div>
              {q ? (
                <div className="question-block">
                  <span className="eyebrow">
                    {t("question", lang)}{" "}
                    {p.snapshot.questions.findIndex((x) => x.id === q.id) + 1}
                  </span>
                  <h2>{tr(q.label, lang)}</h2>
                  <div className="answer-options">
                    {q.options.map((o) => (
                      <button
                        disabled={busy}
                        className={`answer-option ${e.answers[q.id] === o.value ? "selected" : ""}`}
                        key={o.value}
                        onClick={() =>
                          mutate("/answers", {
                            questionId: q.id,
                            value: o.value,
                            revision: p.revision,
                          })
                        }
                      >
                        <span>{tr(o.label, lang)}</span>
                        {e.answers[q.id] === o.value ? (
                          <Check size={18} />
                        ) : (
                          <ArrowRight size={17} />
                        )}
                      </button>
                    ))}
                  </div>
                  {editing && (
                    <button
                      className="text-link"
                      onClick={() => setEditing(null)}
                    >
                      {t("cancel", lang)}
                    </button>
                  )}
                </div>
              ) : (
                <div className="interview-done">
                  <span className="complete-icon">
                    <Check size={28} />
                  </span>
                  <h2>{t("completeInterview", lang)}</h2>
                  <button
                    className="button primary"
                    onClick={() => setTab("checklist")}
                  >
                    {t("viewChecklist", lang)}
                    <ArrowRight size={17} />
                  </button>
                </div>
              )}
              {Object.keys(e.answers).length > 0 && (
                <div className="answer-summary">
                  <h3>{t("answers", lang)}</h3>
                  {p.snapshot.questions
                    .filter((q) => e.answers[q.id])
                    .map((q) => (
                      <div key={q.id}>
                        <span>
                          {tr(q.label, lang)}
                          <strong>
                            {tr(
                              q.options.find((o) => o.value === e.answers[q.id])
                                ?.label,
                              lang,
                            )}
                          </strong>
                        </span>
                        <button
                          className="text-link"
                          onClick={() => setEditing(q)}
                        >
                          {t("change", lang)}
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}
          {tab === "checklist" && (
            <>
              <section className="panel">
                <div className="section-heading">
                  <h2>{t("checklist", lang)}</h2>
                  <span className="count-pill">
                    {e.requirements.filter((r) => r.checked).length}/
                    {e.requirements.length}
                  </span>
                </div>
                {e.nextQuestion && (
                  <Notice>
                    {t("inInterview", lang)}.{" "}
                    <button
                      className="text-link"
                      onClick={() => setTab("interview")}
                    >
                      {t("continue", lang)}
                    </button>
                  </Notice>
                )}
                <div className="checklist">
                  {e.requirements.map((item) => (
                    <label
                      className={`checklist-item ${item.checked ? "checked" : ""}`}
                      key={item.id}
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        disabled={busy || !!e.nextQuestion}
                        onChange={(ev) =>
                          mutate(
                            "",
                            {
                              requirementId: item.id,
                              checked: ev.target.checked,
                              revision: p.revision,
                            },
                            "PATCH",
                          )
                        }
                      />
                      <span>
                        <strong>{tr(item.label, lang)}</strong>
                        <small>
                          {t(item.required ? "mandatory" : "optional", lang)} ·{" "}
                          {p.sources.find((s) => s.key === item.sourceKey)
                            ?.title || item.sourceKey}
                        </small>
                      </span>
                    </label>
                  ))}
                </div>
              </section>
              <DocumentPanel plan={p} />
            </>
          )}
          {tab === "timeline" && (
            <section className="panel">
              <div className="section-heading">
                <h2>{t("timeline", lang)}</h2>
                <span className="muted">
                  {p.completedSteps.length}/{p.snapshot.steps.length}
                </span>
              </div>
              <div className="timeline">
                {p.snapshot.steps.map((s, i) => (
                  <div
                    className={`timeline-step ${p.completedSteps.includes(s.id) ? "done" : ""}`}
                    key={s.id}
                  >
                    <button
                      className="step-marker"
                      disabled={busy}
                      aria-label={`${p.completedSteps.includes(s.id) ? "Unmark" : "Mark"} ${tr(s.title, lang)}`}
                      onClick={() =>
                        mutate(
                          "",
                          {
                            stepId: s.id,
                            completed: !p.completedSteps.includes(s.id),
                            revision: p.revision,
                          },
                          "PATCH",
                        )
                      }
                    >
                      {p.completedSteps.includes(s.id) ? (
                        <Check size={17} />
                      ) : (
                        i + 1
                      )}
                    </button>
                    <div>
                      <h3>{tr(s.title, lang)}</h3>
                      <p>{tr(s.body, lang)}</p>
                      <a
                        className="source-inline"
                        target="_blank"
                        rel="noopener noreferrer"
                        href={p.sources.find((x) => x.key === s.sourceKey)?.url}
                      >
                        {p.sources.find((x) => x.key === s.sourceKey)?.title}
                        <ArrowUpRight size={12} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
              <div className="info-grid">
                <div>
                  <Clock size={19} />
                  <h3>{t("timing", lang)}</h3>
                  <p>{tr(p.snapshot.timingNote, lang)}</p>
                </div>
                <div>
                  <FileText size={19} />
                  <h3>{t("fees", lang)}</h3>
                  <p>{tr(p.snapshot.feeNote, lang)}</p>
                </div>
              </div>
              <a
                className="button primary"
                href={p.snapshot.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("officialRoute", lang)}
                <ArrowUpRight size={17} />
              </a>
            </section>
          )}
          {tab === "evidence" && (
            <>
              <section className="panel">
                <h2>{t("evidence", lang)}</h2>
                <div className="source-list">
                  {p.sources.map((s) => (
                    <SourceCard key={s.key} source={s} />
                  ))}
                </div>
              </section>
              <section className="panel">
                <h2>{t("ask", lang)}</h2>
                <p className="muted">{t("sourceLanguage", lang)}</p>
                <form className="ask-form" onSubmit={askQuestion}>
                  <label className="sr-only" htmlFor="ask">
                    {t("ask", lang)}
                  </label>
                  <input
                    id="ask"
                    value={ask}
                    onChange={(e) => setAsk(e.target.value)}
                    maxLength={1000}
                    placeholder={t("askPlaceholder", lang)}
                  />
                  <button
                    className="button primary"
                    disabled={busy || !ask.trim()}
                  >
                    <Send size={16} />
                    <span className="sr-only">{t("send", lang)}</span>
                  </button>
                </form>
                {(response ? [response] : p.messages?.slice(-3) || []).map(
                  (a, i) => (
                    <div className="evidence-response" key={i}>
                      <strong>{a.question}</strong>
                      {a.warning && <Notice>{a.warning}</Notice>}
                      {a.evidence?.length ? (
                        a.evidence.map((ev) => (
                          <blockquote key={ev.id}>
                            <p dir="auto">{ev.text}</p>
                            <a
                              href={ev.source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {ev.source.title}
                              <ArrowUpRight size={12} />
                            </a>
                          </blockquote>
                        ))
                      ) : (
                        <p>{t("noEvidence", lang)}</p>
                      )}
                      <small className="muted">
                        Retrieval: {a.method} · {a.aiMethod}
                      </small>
                    </div>
                  ),
                )}
              </section>
            </>
          )}
        </div>
        <aside className="readiness-column">
          <section className="readiness-card">
            <div className="readiness-title">
              <ShieldCheck size={21} />
              <h2>{t("readiness", lang)}</h2>
            </div>
            <div
              className={`progress-ring ${e.ready ? "complete" : ""}`}
              style={{ "--progress": `${e.percent}%` }}
            >
              <div>
                <strong>
                  {e.percent}
                  <span>%</span>
                </strong>
                <small>{t("completed", lang)}</small>
              </div>
            </div>
            <Badge status={e.status} lang={lang} />
            <p>{t("readinessNote", lang)}</p>
            <div className="readiness-stats">
              <span>
                {e.requirements.filter((r) => r.required).length -
                  e.missingIds.length}
                /{e.requirements.filter((r) => r.required).length}
              </span>
              <span>{t("documents", lang)}</span>
            </div>
            {e.blockers.map((b, i) => (
              <div className="readiness-blocker" key={i}>
                <AlertTriangle size={16} />
                <span>{tr(b.message, lang)}</span>
              </div>
            ))}
            {e.evidenceIssues.length > 0 && (
              <div className="readiness-blocker">
                <BookOpen size={16} />
                <span>{t("needsVerification", lang)}</span>
              </div>
            )}
          </section>
          <div className="save-note">
            <LockKeyhole size={17} />
            <p>{t(session.user ? "authIntro" : "guestNote", lang)}</p>
            {!session.user && (
              <Link to="/login">
                {t("signIn", lang)}
                <ArrowRight size={13} />
              </Link>
            )}
          </div>
          <OfficePanel
            serviceId={p.serviceId}
            city={p.answers.location || ""}
          />
        </aside>
      </div>
      <PrintPlan plan={p} />
      {deleting && (
        <Modal title={t("delete", lang)} onClose={() => setDeleting(false)}>
          <p>{t("deletePlan", lang)}</p>
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={() => setDeleting(false)}
            >
              {t("cancel", lang)}
            </button>
            <button
              className="button danger-solid"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(`/plans/${id}`, { method: "DELETE" });
                  navigate("/plans");
                } catch (e) {
                  setError(e.message);
                  setDeleting(false);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("delete", lang)}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function SourceCard({ source: s }) {
  const { lang } = useApp();
  return (
    <article className="source-card">
      <div className="source-card-heading">
        <span className="source-symbol">
          <BookOpen size={19} />
        </span>
        <div>
          <h3>{s.title}</h3>
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {new URL(s.url).hostname}
            <ArrowUpRight size={12} />
          </a>
        </div>
        <Badge
          status={
            s.fresh
              ? "reviewed"
              : s.reviewStatus === "conflict"
                ? "conflict"
                : "draft"
          }
          lang={lang}
        />
      </div>
      <p className="source-note">{s.reviewNote}</p>
      <div className="source-card-footer">
        <span>
          {t("lastReviewed", lang)}:{" "}
          {date(s.lastVerified) || t("notVerified", lang)}
        </span>
        <a
          className="text-link"
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("officialRoute", lang)}
          <ArrowUpRight size={13} />
        </a>
      </div>
    </article>
  );
}
export function Sources() {
  const { lang } = useApp();
  const r = useResource("/sources");
  return (
    <div className="page">
      <div className="page-heading">
        <span className="eyebrow">TRACEABLE GUIDANCE</span>
        <h1>{t("sources", lang)}</h1>
        <p>{t("sourceIntro", lang)}</p>
      </div>
      {r.loading ? (
        <Loading />
      ) : r.error ? (
        <ErrorState error={r.error} retry={r.reload} />
      ) : (
        <div className="sources-page-list">
          {r.data.sources.map((s) => (
            <SourceCard key={s.key} source={s} />
          ))}
        </div>
      )}
    </div>
  );
}
export function AuthPage({ register = false }) {
  const { lang, refreshSession, session } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (session.user)
    return (
      <div className="page">
        <div className="empty-large">
          <CheckCircle2 size={38} />
          <h1>{session.user.name}</h1>
          <Link to="/plans" className="button primary">
            {t("plans", lang)}
            <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    );
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(register ? "/auth/register" : "/auth/login", {
        method: "POST",
        body: fields,
      });
      await refreshSession();
      navigate("/plans");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page auth-page">
      <div className="auth-story">
        <span className="eyebrow">A LITTLE LESS PAPERWORK.</span>
        <h1>
          {lang === "ur"
            ? "ہر قدم، ایک جگہ۔"
            : lang === "roman"
              ? "Har qadam, ek jagah."
              : "Every step.\nOne place."}
        </h1>
        <p>{t("authIntro", lang)}</p>
        <div className="auth-points">
          <span>
            <CheckCircle2 size={18} />
            {t("plans", lang)}
          </span>
          <span>
            <ShieldCheck size={18} />
            {t("sources", lang)}
          </span>
          <span>
            <Globe size={18} />
            English · اردو · Roman Urdu
          </span>
        </div>
      </div>
      <section className="panel auth-panel">
        <span className="service-icon cnic">
          <UserIcon />
        </span>
        <h2>{t(register ? "createAccount" : "signIn", lang)}</h2>
        <p className="muted">{t("authIntro", lang)}</p>
        <form onSubmit={submit}>
          {register && (
            <label>
              {t("name", lang)}
              <input
                name="name"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
              />
            </label>
          )}
          <label>
            {t("email", lang)}
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              maxLength={254}
            />
          </label>
          <label>
            {t("password", lang)}
            <input
              name="password"
              type="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          <small className="muted">{t("passwordHint", lang)}</small>
          {error && <Notice type="error">{error}</Notice>}
          <button className="button primary full" disabled={busy}>
            {busy ? (
              <span className="spinner" />
            ) : (
              t(register ? "createAccount" : "signIn", lang)
            )}
            <ArrowRight size={17} />
          </button>
        </form>
        <p className="auth-switch">
          {t(register ? "alreadyAccount" : "newHere", lang)}{" "}
          <Link to={register ? "/login" : "/register"}>
            {t(register ? "signIn" : "createAccount", lang)}
          </Link>
        </p>
        <Link className="text-link" to="/">
          {t("keepGuest", lang)}
          <ArrowRight size={14} />
        </Link>
      </section>
    </div>
  );
}
function UserIcon() {
  return <LockKeyhole size={24} />;
}
export function SettingsPage() {
  const { lang, setLang, session, refreshSession, notify } = useApp();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [del, setDel] = useState(false);
  const navigate = useNavigate();
  async function profile(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/profile", {
        method: "PATCH",
        body: Object.fromEntries(new FormData(e.currentTarget)),
      });
      await refreshSession();
      notify(t("saved", lang));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page settings-page">
      <div className="page-heading">
        <span className="eyebrow">MAKE IT YOURS</span>
        <h1>{t("settings", lang)}</h1>
      </div>
      {error && <Notice type="error">{error}</Notice>}
      <section className="panel">
        <h2>{t("language", lang)}</h2>
        <div className="language-options">
          {[
            ["en", "English"],
            ["ur", "اردو"],
            ["roman", "Roman Urdu"],
          ].map(([v, label]) => (
            <button
              key={v}
              className={`button ${lang === v ? "primary" : "secondary"}`}
              onClick={() => setLang(v)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>{session.user?.name || t("guest", lang)}</h2>
        {session.user ? (
          <form onSubmit={profile}>
            <label>
              {t("name", lang)}
              <input
                name="name"
                defaultValue={session.user.name}
                minLength={2}
                maxLength={80}
                required
              />
            </label>
            <label>
              {t("email", lang)}
              <input value={session.user.email} disabled readOnly />
            </label>
            <button disabled={busy} className="button primary">
              {t("save", lang)}
            </button>
          </form>
        ) : (
          <>
            <p>{t("guestNote", lang)}</p>
            <Link className="button primary" to="/login">
              {t("signIn", lang)}
              <ArrowRight size={16} />
            </Link>
          </>
        )}
      </section>
      {session.user && (
        <section className="panel">
          <h2>Change password</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              const form = e.currentTarget;
              try {
                await api("/auth/password", {
                  method: "POST",
                  body: Object.fromEntries(new FormData(form)),
                });
                form.reset();
                notify(t("saved", lang));
              } catch (err) {
                setError(err.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Current password
              <input
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
            <label>
              New password
              <input
                name="newPassword"
                type="password"
                minLength={12}
                maxLength={128}
                required
                autoComplete="new-password"
              />
            </label>
            <button className="button secondary" disabled={busy}>
              {t("save", lang)}
            </button>
          </form>
        </section>
      )}
      <section className="panel">
        <h2>{t("privacy", lang)}</h2>
        <p>{t("documentPrivacy", lang)}</p>
        <p>{t("noGovernmentAccess", lang)}</p>
        {session.user && (
          <div className="privacy-actions">
            <a className="button secondary" href="/api/account/export" download>
              <Download size={16} />
              {t("export", lang)}
            </a>
            <button
              className="button danger-outline"
              onClick={() => setDel(true)}
            >
              <Trash2 size={16} />
              {t("deleteAccount", lang)}
            </button>
          </div>
        )}
      </section>
      {del && (
        <Modal title={t("deleteAccount", lang)} onClose={() => setDel(false)}>
          <p>
            This permanently removes your account, plans and document-check
            records. Download your data first if needed.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                await api("/account", {
                  method: "DELETE",
                  body: Object.fromEntries(new FormData(e.currentTarget)),
                });
                await refreshSession();
                navigate("/");
              } catch (err) {
                setError(err.message);
                setDel(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              {t("password", lang)}
              <input type="password" name="password" required />
            </label>
            <label>
              Type DELETE to confirm
              <input name="confirmation" pattern="DELETE" required />
            </label>
            <button className="button danger-solid" disabled={busy}>
              {t("deleteAccount", lang)}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
function OfficePanel({ serviceId, city }) {
  const { lang } = useApp();
  const r = useResource(
    `/offices?serviceId=${encodeURIComponent(serviceId)}&city=${encodeURIComponent(city)}`,
  );
  return (
    <section className="panel office-panel">
      <h2>
        <MapPin size={17} />
        {lang === "ur"
          ? "دفتر کی معلومات"
          : lang === "roman"
            ? "Office ki information"
            : "Office information"}
      </h2>
      {r.loading ? (
        <span className="spinner" />
      ) : r.error ? (
        <p className="muted">Office information is temporarily unavailable.</p>
      ) : r.data.offices.length ? (
        r.data.offices.map((o) => (
          <article key={o.key}>
            <h3>{o.name}</h3>
            <p>{o.note}</p>
            <a
              className="text-link"
              href={o.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("officialRoute", lang)}
              <ArrowUpRight size={12} />
            </a>
          </article>
        ))
      ) : (
        <p className="muted">
          {lang === "ur"
            ? "اس مقام کی جانچ شدہ فہرست موجود نہیں۔ سرکاری پورٹل سے دفتر کی تصدیق کریں۔"
            : lang === "roman"
              ? "Is location ki reviewed listing nahi. Official portal se office confirm karein."
              : "No reviewed listing for this location. Confirm the office through the official portal."}
        </p>
      )}
    </section>
  );
}
function PrintPlan({ plan: p }) {
  const { lang } = useApp();
  return (
    <div className="print-only">
      <h2>
        {t("readiness", lang)}:{" "}
        <Badge status={p.evaluation.status} lang={lang} />
      </h2>
      <p>{t("readinessNote", lang)}</p>
      <h2>{t("checklist", lang)}</h2>
      <ul>
        {p.evaluation.requirements.map((r) => (
          <li key={r.id}>
            {r.checked ? "✓" : "○"} {tr(r.label, lang)}
          </li>
        ))}
      </ul>
      <h2>{t("timeline", lang)}</h2>
      <ol>
        {p.snapshot.steps.map((s) => (
          <li key={s.id}>
            <strong>{tr(s.title, lang)}</strong>
            <p>{tr(s.body, lang)}</p>
          </li>
        ))}
      </ol>
      <h2>{t("fees", lang)}</h2>
      <p>{tr(p.snapshot.feeNote, lang)}</p>
      <h2>{t("timing", lang)}</h2>
      <p>{tr(p.snapshot.timingNote, lang)}</p>
      <h2>{t("sources", lang)}</h2>
      {p.sources.map((s) => (
        <p key={s.key}>
          {s.title} · {s.url} · {t("lastReviewed", lang)}:{" "}
          {date(s.lastVerified) || t("notVerified", lang)}
        </p>
      ))}
    </div>
  );
}
export function NotFound() {
  return (
    <div className="page empty-large">
      <CompassIcon />
      <h1>This path doesn’t exist.</h1>
      <Link className="button primary" to="/">
        Back to your navigator
        <ArrowRight size={16} />
      </Link>
    </div>
  );
}
function CompassIcon() {
  return <MapPin size={40} />;
}
