import React, { createContext, useContext, useEffect, useState } from "react";
import { NavLink, Link, Routes, Route, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Compass,
  FolderOpen,
  BookOpen,
  Settings,
  ShieldCheck,
  LogOut,
  ArrowRight,
  Menu,
  X,
  AlertTriangle,
  RefreshCw,
  UserRound,
  ChevronDown,
} from "lucide-react";
import { api } from "./api.js";
import { t } from "./i18n.js";
import {
  Home,
  Plans,
  PlanPage,
  Sources,
  AuthPage,
  SettingsPage,
  NotFound,
} from "./pages.jsx";
import Admin from "./admin.jsx";
const Context = createContext(null);
export const useApp = () => useContext(Context);
export function Notice({ children, type = "warning" }) {
  return (
    <div
      className={`notice ${type}`}
      role={type === "error" ? "alert" : "status"}
    >
      <AlertTriangle size={18} />
      <div>{children}</div>
    </div>
  );
}
export function Loading() {
  const { lang } = useApp();
  return (
    <div className="loading">
      <span className="spinner" />
      {t("loading", lang)}
    </div>
  );
}
export function ErrorState({ error, retry }) {
  const { lang } = useApp();
  return (
    <div className="error-state">
      <AlertTriangle size={28} />
      <h2>{error?.message || "Something went wrong"}</h2>
      {retry && (
        <button className="button secondary" onClick={retry}>
          <RefreshCw size={16} />
          {t("retry", lang)}
        </button>
      )}
    </div>
  );
}
export function Badge({ status, lang = "en" }) {
  const labels = {
    ready: "ready",
    "not-ready": "notReady",
    "needs-review": "needsReview",
    "needs-verification": "needsVerification",
    interview: "inInterview",
    reviewed: "reviewed",
    draft: "unreviewed",
    conflict: "needsReview",
  };
  return (
    <span className={`badge ${status}`}>
      {t(labels[status] || "unreviewed", lang)}
    </span>
  );
}
export function useResource(path) {
  const [data, setData] = useState(null),
    [error, setError] = useState(null),
    [loading, setLoading] = useState(true),
    [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    api(path)
      .then((d) => {
        if (active) {
          setData(d);
          setError(null);
        }
      })
      .catch((e) => active && setError(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [path, tick]);
  return { data, setData, error, loading, reload: () => setTick((x) => x + 1) };
}
export default function App() {
  const [lang, setLanguage] = useState(
    () => localStorage.getItem("raasta-language") || "en",
  );
  const [session, setSession] = useState(null),
    [error, setError] = useState(null),
    [mobile, setMobile] = useState(false),
    [notice, setNotice] = useState("");
  const navigate = useNavigate();
  const setLang = (value) => {
    if (!["en", "ur", "roman"].includes(value)) return;
    setLanguage(value);
    localStorage.setItem("raasta-language", value);
  };
  async function refreshSession() {
    try {
      const data = await api("/auth/session");
      setSession(data);
      setError(null);
    } catch (e) {
      setError(e);
    }
  }
  useEffect(() => {
    refreshSession();
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang === "roman" ? "ur-Latn" : lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  }, [lang]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => setNotice(""), 4000);
      return () => clearTimeout(id);
    }
  }, [notice]);
  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
      await refreshSession();
      navigate("/");
    } catch (e) {
      setNotice(e.message);
    }
  }
  const context = {
    lang,
    setLang,
    session,
    setSession,
    refreshSession,
    notify: setNotice,
  };
  return (
    <Context.Provider value={context}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app-shell">
        <aside className={`sidebar ${mobile ? "open" : ""}`}>
          <Link
            to="/"
            className="brand"
            aria-label="Raasta home"
            onClick={() => setMobile(false)}
          >
            <span className="brand-mark">
              r<span>↗</span>
            </span>
            <span>
              raasta<span className="brand-sub">CITIZEN NAVIGATOR</span>
            </span>
          </Link>
          <button
            className="button lime sidebar-start"
            onClick={() => {
              navigate("/");
              setMobile(false);
            }}
          >
            <span>{t("newPlan", lang)}</span>
            <ArrowUpRight size={18} />
          </button>
          <div className="nav-caption">WORKSPACE</div>
          <nav aria-label="Main navigation">
            {[
              [Compass, "/", "navigator"],
              [FolderOpen, "/plans", "plans"],
              [BookOpen, "/sources", "sources"],
            ].map(([Icon, to, key]) => (
              <NavLink
                end={to === "/"}
                to={to}
                key={to}
                onClick={() => setMobile(false)}
              >
                <Icon size={19} />
                {t(key, lang)}
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="trust-note">
              <ShieldCheck size={20} />
              <span>{t("independent", lang)}</span>
            </div>
            <nav>
              <NavLink to="/settings" onClick={() => setMobile(false)}>
                <Settings size={18} />
                {t("settings", lang)}
              </NavLink>
              {session?.user?.role === "admin" && (
                <NavLink to="/admin" onClick={() => setMobile(false)}>
                  <ShieldCheck size={18} />
                  {t("admin", lang)}
                </NavLink>
              )}
            </nav>
            {session?.user ? (
              <div className="sidebar-user">
                <span className="avatar">
                  {session.user.name.slice(0, 1).toUpperCase()}
                </span>
                <span>
                  <strong>{session.user.name}</strong>
                  <small>
                    {session.user.role === "admin"
                      ? "Administrator"
                      : "Citizen account"}
                  </small>
                </span>
                <button
                  className="icon-button"
                  onClick={logout}
                  title={t("signOut", lang)}
                  aria-label={t("signOut", lang)}
                >
                  <LogOut size={18} />
                </button>
              </div>
            ) : (
              <Link to="/login" className="sidebar-user">
                <span className="avatar">
                  <UserRound size={17} />
                </span>
                <span>
                  <strong>{t("guest", lang)}</strong>
                  <small>
                    {t("signIn", lang)} <ArrowRight size={12} />
                  </small>
                </span>
              </Link>
            )}
          </div>
        </aside>
        {mobile && (
          <button
            className="sidebar-scrim"
            onClick={() => setMobile(false)}
            aria-label="Close menu"
          />
        )}
        <div className="workspace">
          <header className="topbar">
            <button
              className="icon-button mobile-toggle"
              onClick={() => setMobile(!mobile)}
              aria-label="Toggle navigation"
            >
              {mobile ? <X size={22} /> : <Menu size={22} />}
            </button>
            <div className="topbar-title">
              <span className="tiny-mark" />
              <span>Government Service AI Navigator</span>
            </div>
            <div className="topbar-actions">
              <label className="language-select">
                <span className="sr-only">{t("language", lang)}</span>
                <select value={lang} onChange={(e) => setLang(e.target.value)}>
                  <option value="en">English</option>
                  <option value="ur">اردو</option>
                  <option value="roman">Roman Urdu</option>
                </select>
                <ChevronDown size={14} />
              </label>
              {!session?.user && (
                <Link className="button small secondary" to="/login">
                  {t("signIn", lang)}
                  <ArrowUpRight size={15} />
                </Link>
              )}
            </div>
          </header>
          <main id="main" tabIndex={-1}>
            {session?.capabilities.fixture && (
              <div className="fixture-banner" role="status">
                UI TEST PREVIEW · Temporary fixtures, not a live database or
                SaaS deployment
              </div>
            )}
            {error ? (
              <div className="page">
                <div className="page-heading">
                  <span className="eyebrow">CONNECTION REQUIRED</span>
                  <h1>Your workspace is waiting.</h1>
                  <p>
                    The application needs its MongoDB-backed API to be running.
                    No actions are being saved while it is disconnected.
                  </p>
                </div>
                <ErrorState error={error} retry={refreshSession} />
              </div>
            ) : !session ? (
              <Loading />
            ) : (
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/plans" element={<Plans />} />
                <Route path="/plans/:id" element={<PlanPage />} />
                <Route path="/sources" element={<Sources />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/register" element={<AuthPage register />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            )}
          </main>
          <footer className="page-footer">
            <span>
              raasta <span className="footer-dot">/</span>{" "}
              {t("independent", lang)}
            </span>
            <Link to="/sources">
              {t("sources", lang)} <ArrowUpRight size={12} />
            </Link>
          </footer>
        </div>
      </div>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </Context.Provider>
  );
}
