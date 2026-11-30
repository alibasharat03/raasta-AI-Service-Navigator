import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Plus,
  Save,
  ArrowUpRight,
  Check,
  BookOpen,
  GitBranch,
  History,
} from "lucide-react";
import { api } from "./api.js";
import {
  useApp,
  useResource,
  Loading,
  ErrorState,
  Notice,
  Badge,
} from "./App.jsx";
import { Modal } from "./pages.jsx";
export default function Admin() {
  const { session } = useApp();
  if (session.user?.role !== "admin")
    return (
      <div className="page">
        <div className="empty-large">
          <ShieldCheck size={38} />
          <h1>Administrator access required</h1>
          <p>
            Only approved administrators can change official sources or publish
            procedures.
          </p>
          <Link className="button primary" to="/">
            Return to navigator
          </Link>
        </div>
      </div>
    );
  return <AdminWorkspace />;
}
function AdminWorkspace() {
  const r = useResource("/admin");
  const [tab, setTab] = useState("sources"),
    [edit, setEdit] = useState(null),
    [spec, setSpec] = useState(null),
    [review, setReview] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const { notify } = useApp();
  async function action(path, body, method = "POST") {
    setBusy(true);
    setError("");
    try {
      const result = await api(path, { method, body });
      r.reload();
      notify("Saved successfully");
      return result;
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (r.loading && !r.data) return <Loading />;
  if (r.error) return <ErrorState error={r.error} retry={r.reload} />;
  return (
    <div className="page admin-page">
      <div className="page-heading">
        <span className="eyebrow">KNOWLEDGE OPERATIONS</span>
        <h1>Keep guidance trustworthy.</h1>
        <p>
          Review evidence, publish versioned rules, and keep an auditable
          history.
        </p>
      </div>
      {error && <Notice type="error">{error}</Notice>}
      <div className="admin-stats">
        {Object.entries(r.data.counts).map(([k, v]) => (
          <div key={k}>
            <strong>{v}</strong>
            <span>{k}</span>
          </div>
        ))}
      </div>
      <nav className="admin-tabs">
        {[
          ["sources", BookOpen],
          ["procedures", GitBranch],
          ["audit", History],
        ].map(([x, Icon]) => (
          <button
            key={x}
            onClick={() => setTab(x)}
            className={tab === x ? "active" : ""}
          >
            <Icon size={17} />
            {x}
          </button>
        ))}
      </nav>
      {tab === "sources" && (
        <>
          <div className="section-heading">
            <h2>Official source register</h2>
            <button
              className="button primary"
              onClick={() =>
                setEdit({
                  key: "",
                  title: "",
                  url: "",
                  serviceIds: ["cnic"],
                  excerpt: "",
                  reviewNote: "",
                })
              }
            >
              <Plus size={16} />
              Add source
            </button>
          </div>
          <Notice>
            Editing evidence resets its review status. Review verifies what an
            administrator has checked; it does not automatically prove that
            every proposed rule is supported.
          </Notice>
          <div className="source-list">
            {r.data.sources.map((s) => (
              <article className="panel admin-source" key={s.key}>
                <div className="section-heading">
                  <div>
                    <h3>{s.title}</h3>
                    <a
                      className="text-link"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={s.url}
                    >
                      {s.key}
                      <ArrowUpRight size={13} />
                    </a>
                  </div>
                  <Badge status={s.reviewStatus} />
                </div>
                <p>{s.reviewNote}</p>
                <details>
                  <summary>Evidence text</summary>
                  <pre className="evidence-pre">
                    {s.excerpt || "No evidence has been imported."}
                  </pre>
                </details>
                <div className="modal-actions">
                  <button
                    className="button secondary"
                    onClick={() => setEdit(s)}
                  >
                    Edit evidence
                  </button>
                  <button
                    className="button primary"
                    onClick={() => setReview(s)}
                  >
                    Review source
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      {tab === "procedures" && (
        <>
          <div className="section-heading">
            <h2>Versioned procedures</h2>
          </div>
          <p className="muted">
            Create a new draft from a published procedure. Existing plans retain
            their original rules.
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Procedure</th>
                  <th>Version</th>
                  <th>Status</th>
                  <th>Data</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {r.data.procedures.map((p) => (
                  <tr key={p._id}>
                    <td>{p.key}</td>
                    <td>v{p.version}</td>
                    <td>{p.state}</td>
                    <td>
                      {p.spec.educational
                        ? "Illustrative"
                        : "Official-source rules"}
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="button small secondary"
                          onClick={() =>
                            setSpec({
                              serviceId: p.serviceId,
                              scenario: p.scenario,
                              text: JSON.stringify(p.spec, null, 2),
                            })
                          }
                        >
                          New version
                        </button>
                        {p.state === "draft" && (
                          <button
                            className="button small primary"
                            disabled={busy}
                            onClick={() =>
                              action(`/admin/procedures/${p._id}/publish`, {})
                            }
                          >
                            Publish
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {tab === "audit" && (
        <section className="panel">
          <h2>Recent changes</h2>
          {r.data.audit.length ? (
            <div className="audit-list">
              {r.data.audit.map((a) => (
                <div key={a._id}>
                  <History size={17} />
                  <div>
                    <strong>{a.action}</strong>
                    <small>
                      {a.target} · {new Date(a.createdAt).toLocaleString()}
                    </small>
                    {a.detail && <p>{a.detail}</p>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No administrative changes yet.</p>
          )}
        </section>
      )}
      {edit && (
        <Modal
          title={edit._id ? "Edit official evidence" : "Add official source"}
          onClose={() => setEdit(null)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = Object.fromEntries(new FormData(e.currentTarget));
              form.serviceIds = form.serviceIds.split(",").map((s) => s.trim());
              const result = await action(
                edit._id ? `/admin/sources/${edit.key}` : "/admin/sources",
                { ...form, ...(edit._id ? { revision: edit.__v } : {}) },
                edit._id ? "PUT" : "POST",
              );
              if (result) setEdit(null);
            }}
          >
            <label>
              Stable source key
              <input
                name="key"
                defaultValue={edit.key}
                readOnly={!!edit._id}
                pattern="[a-z][a-z0-9-]{1,63}"
                required
              />
            </label>
            <label>
              Title
              <input
                name="title"
                defaultValue={edit.title}
                required
                minLength={3}
                maxLength={200}
              />
            </label>
            <label>
              Approved official HTTPS URL
              <input name="url" type="url" defaultValue={edit.url} required />
            </label>
            <label>
              Services (comma separated)
              <input
                name="serviceIds"
                defaultValue={edit.serviceIds.join(",")}
                required
              />
            </label>
            <label>
              Official evidence text
              <textarea
                name="excerpt"
                defaultValue={edit.excerpt}
                rows={8}
                maxLength={50000}
              />
            </label>
            <label>
              Review / provenance note
              <textarea
                name="reviewNote"
                defaultValue={edit.reviewNote}
                rows={3}
                maxLength={2000}
              />
            </label>
            {error && <Notice type="error">{error}</Notice>}
            <button className="button primary" disabled={busy}>
              <Save size={16} />
              Save as unreviewed
            </button>
          </form>
        </Modal>
      )}
      {review && (
        <Modal title="Review source evidence" onClose={() => setReview(null)}>
          <a
            href={review.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-link"
          >
            Open official source
            <ArrowUpRight size={15} />
          </a>
          <p>
            Compare the stored text with the official source. Check
            jurisdiction, current requirements and conflicts before approving.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const values = Object.fromEntries(new FormData(e.currentTarget));
              const result = await action(
                `/admin/sources/${review.key}/review`,
                { revision: review.__v, ...values },
              );
              if (result) setReview(null);
            }}
          >
            <label>
              Decision
              <select name="status">
                <option value="reviewed">Reviewed and current</option>
                <option value="conflict">Conflicting information</option>
                <option value="draft">Needs further review</option>
              </select>
            </label>
            <label>
              What did you verify?
              <textarea
                name="note"
                minLength={10}
                maxLength={2000}
                rows={4}
                required
              />
            </label>
            <label className="consent">
              <input type="checkbox" required />
              <span>
                I have checked the official source and recorded any limitations.
              </span>
            </label>
            {error && <Notice type="error">{error}</Notice>}
            <button className="button primary" disabled={busy}>
              <Check size={16} />
              Save review
            </button>
          </form>
        </Modal>
      )}
      {spec && (
        <Modal
          title="Create a new procedure version"
          onClose={() => setSpec(null)}
        >
          <p>
            Preserve English, Urdu and Roman Urdu labels. Every requirement and
            step must reference a source key. Replace illustrative content
            before setting educational=false.
          </p>
          <label>
            Procedure JSON
            <textarea
              className="code-editor"
              value={spec.text}
              onChange={(e) => setSpec({ ...spec, text: e.target.value })}
              rows={20}
              spellCheck={false}
            />
          </label>
          {error && <Notice type="error">{error}</Notice>}
          <button
            className="button primary"
            disabled={busy}
            onClick={async () => {
              try {
                const parsed = JSON.parse(spec.text);
                const result = await action("/admin/procedures", {
                  serviceId: spec.serviceId,
                  scenario: spec.scenario,
                  spec: parsed,
                });
                if (result) setSpec(null);
              } catch (e) {
                setError(`Invalid JSON: ${e.message}`);
              }
            }}
          >
            <GitBranch size={16} />
            Save new draft
          </button>
        </Modal>
      )}
    </div>
  );
}
