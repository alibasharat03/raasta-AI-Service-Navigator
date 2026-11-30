import React, { useRef, useState } from "react";
import { FileScan, Upload, FileText, CheckCircle2 } from "lucide-react";
import { useApp, Notice } from "./App.jsx";
import { api } from "./api.js";
import { t, tr } from "./i18n.js";
export default function DocumentPanel({ plan }) {
  const { lang } = useApp();
  const [consent, setConsent] = useState(false),
    [type, setType] = useState(plan.evaluation.requirements[0]?.id || ""),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [error, setError] = useState(""),
    [result, setResult] = useState(null);
  const fileRef = useRef();
  async function readFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setResult(null);
    setText("");
    if (!consent) {
      setError("Confirm that your document is synthetic first.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("The file must be 5 MB or smaller.");
      return;
    }
    setBusy(true);
    try {
      let extracted = "";
      if (
        file.type === "text/plain" ||
        file.name.toLowerCase().endsWith(".txt")
      ) {
        extracted = await file.text();
      } else if (file.type === "application/pdf") {
        setStatus("Reading PDF text…");
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        const pdf = await pdfjs.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
          isEvalSupported: false,
        }).promise;
        try {
          if (pdf.numPages > 5)
            throw new Error("Use a synthetic PDF with no more than 5 pages.");
          for (let page = 1; page <= pdf.numPages; page++) {
            const content = await (await pdf.getPage(page)).getTextContent();
            extracted += content.items.map((x) => x.str || "").join(" ") + "\n";
          }
          if (!extracted.trim())
            throw new Error(
              "This PDF contains scanned images. Upload a page as PNG/JPEG for OCR.",
            );
        } finally {
          await pdf.destroy();
        }
      } else if (["image/png", "image/jpeg"].includes(file.type)) {
        const image = await createImageBitmap(file);
        if (image.width * image.height > 20_000_000) {
          image.close();
          throw new Error("Use an image smaller than 20 megapixels.");
        }
        image.close();
        setStatus("Loading OCR language files…");
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker(
          lang === "ur" ? "eng+urd" : "eng",
          1,
          {
            workerPath: "/ocr/worker.min.js",
            corePath: "/ocr",
            logger: (m) => {
              if (m.status === "recognizing text")
                setStatus(`Reading text… ${Math.round(m.progress * 100)}%`);
            },
          },
        );
        try {
          const output = await worker.recognize(file);
          extracted = output.data.text;
        } finally {
          await worker.terminate();
        }
      } else throw new Error("Choose a PNG, JPEG, text-based PDF or TXT file.");
      setText(extracted.slice(0, 20000));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setStatus("");
      e.target.value = "";
    }
  }
  async function match() {
    setBusy(true);
    setError("");
    try {
      setResult(
        await api(`/plans/${plan.id}/document-check`, {
          method: "POST",
          body: { documentType: type, text, consent, synthetic: true },
        }),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel document-panel">
      <div className="section-heading">
        <h2>
          <FileScan size={21} />
          {t("documentCheck", lang)}
        </h2>
        <span className="badge draft">DEMO ONLY</span>
      </div>
      <p>{t("documentPrivacy", lang)}</p>
      <label className="consent">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>{t("consent", lang)}</span>
      </label>
      <label>
        {t("documents", lang)}
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setResult(null);
          }}
        >
          {plan.evaluation.requirements.map((r) => (
            <option key={r.id} value={r.id}>
              {tr(r.label, lang)}
            </option>
          ))}
        </select>
      </label>
      <div className="upload-zone">
        <Upload size={25} />
        <p>PNG, JPEG, PDF, TXT · 5 MB max</p>
        <div>
          <button
            className="button secondary"
            disabled={!consent || busy}
            onClick={() => fileRef.current.click()}
          >
            {t("upload", lang)}
          </button>
          <button
            className="text-link"
            disabled={!consent || busy}
            onClick={() => {
              const requirement = plan.evaluation.requirements.find(
                (r) => r.id === type,
              );
              setText(
                `SYNTHETIC DEMO DOCUMENT — NOT VALID\nDocument: ${requirement?.label.en || type}\nKeywords: ${requirement?.keywords.join(", ") || ""}\nName: Sample Citizen\nFor software testing only.`,
              );
              setResult(null);
            }}
          >
            {t("sample", lang)}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,application/pdf,text/plain"
          onChange={readFile}
          hidden
        />
      </div>
      {status && (
        <div className="loading">
          <span className="spinner" />
          {status}
        </div>
      )}
      {text && (
        <label>
          {t("extracted", lang)}
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setResult(null);
            }}
            rows={6}
            maxLength={20000}
          />
        </label>
      )}
      {error && <Notice type="error">{error}</Notice>}
      <button
        className="button primary"
        disabled={busy || !consent || !text.trim() || !type}
        onClick={match}
      >
        <FileText size={16} />
        {t("match", lang)}
      </button>
      {result && (
        <div className="document-result">
          <CheckCircle2 size={20} />
          <div>
            <strong>
              {result.suggestedRequirementIds.length
                ? "Possible match found"
                : "No match confirmed"}
            </strong>
            <p>{result.message}</p>
            {result.extractedFields && (
              <dl>
                {Object.entries(result.extractedFields).map(([key, value]) => (
                  <React.Fragment key={key}>
                    <dt>{key}</dt>
                    <dd>{value}</dd>
                  </React.Fragment>
                ))}
              </dl>
            )}
            <small>{t("noAutoCheck", lang)}</small>
          </div>
        </div>
      )}
    </section>
  );
}
