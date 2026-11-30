import mongoose from "mongoose";
import { request } from "node:https";
import { lookup } from "node:dns/promises";
import { readFile } from "node:fs/promises";
import { Source, Audit } from "../server/models.js";
import { officialUrl, hashText, indexSource } from "../server/retrieval.js";
import { config } from "../server/config.js";
const sourceKey = process.argv[2],
  file = process.argv[3];
if (!sourceKey)
  throw new Error(
    "Usage: npm run ingest -- source-key [local-plain-text-file]. Sources must already exist in the admin register.",
  );
const publicAddress = (ip) =>
  !ip.includes(":") &&
  !/^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(
    ip,
  );
async function fetchOfficial(url, depth = 0) {
  if (!officialUrl(url) || depth > 3)
    throw new Error(
      "Only approved official HTTPS URLs and up to three redirects are allowed.",
    );
  const addresses = await lookup(new URL(url).hostname, {
    all: true,
    family: 4,
  });
  const address = addresses.find((a) => publicAddress(a.address));
  if (!address)
    throw new Error(
      "The official hostname did not resolve to an allowed public address.",
    );
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        headers: {
          "User-Agent": "RaastaSourceReview/1.0",
          Accept: "text/html,application/pdf,text/plain",
        },
        lookup: (host, options, callback) =>
          options.all
            ? callback(null, [address])
            : callback(null, address.address, 4),
      },
      async (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
          res.resume();
          try {
            resolve(
              await fetchOfficial(
                new URL(res.headers.location, url).href,
                depth + 1,
              ),
            );
          } catch (e) {
            reject(e);
          }
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(
            new Error(
              `Official source returned HTTP ${res.statusCode}; review manually. Do not bypass access controls.`,
            ),
          );
          return;
        }
        let size = 0;
        const chunks = [];
        res.on("data", (chunk) => {
          size += chunk.length;
          if (size > 5 * 1024 * 1024) {
            req.destroy(new Error("Source exceeds 5 MB limit."));
            return;
          }
          chunks.push(chunk);
        });
        res.on("error", reject);
        res.on("end", () =>
          resolve({
            buffer: Buffer.concat(chunks),
            type: res.headers["content-type"] || "",
          }),
        );
      },
    );
    req.on("error", reject);
    req.setTimeout(15000, () =>
      req.destroy(new Error("Official source timed out.")),
    );
    req.end();
  });
}
await mongoose.connect(config.mongo);
try {
  const source = await Source.findOne({ key: sourceKey });
  if (!source)
    throw new Error("Create the source record in the admin area first.");
  let text;
  if (file) {
    const raw = await readFile(file);
    if (raw.length > 500000) throw new Error("Text file is too large.");
    text = raw.toString("utf8");
  } else {
    const { buffer, type } = await fetchOfficial(source.url);
    if (type.includes("pdf")) {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const pdf = await pdfjs.getDocument({
        data: new Uint8Array(buffer),
        isEvalSupported: false,
      }).promise;
      try {
        if (pdf.numPages > 30)
          throw new Error("Split sources longer than 30 pages before import.");
        text = "";
        for (let page = 1; page <= pdf.numPages; page++) {
          const content = await (await pdf.getPage(page)).getTextContent();
          text += content.items.map((x) => x.str || "").join(" ") + "\n";
        }
        if (!text.trim())
          throw new Error(
            "Scanned PDF: extract OCR text separately and import the reviewed text file.",
          );
      } finally {
        await pdf.destroy();
      }
    } else if (type.includes("html")) {
      const { load } = await import("cheerio");
      const $ = load(buffer.toString("utf8"));
      $("script,style,nav,footer,header,noscript").remove();
      text = $("main").text() || $("body").text();
    } else if (type.includes("text/plain")) text = buffer.toString("utf8");
    else
      throw new Error("Only HTML, text or PDF source documents are supported.");
  }
  text = text
    .replace(/[\t ]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (text.length < 30) throw new Error("Insufficient extractable evidence.");
  if (text.length > 50000)
    throw new Error(
      "Split this source into smaller registered sources (50,000 characters maximum).",
    );
  const changed = hashText(text) !== source.contentHash;
  if (changed) {
    source.excerpt = text;
    source.contentHash = hashText(text);
    source.reviewStatus = "draft";
    source.lastVerified = null;
    source.reviewNote =
      "Content changed during ingestion. Manual review required.";
  }
  source.retrievedAt = new Date();
  await source.save();
  await indexSource(
    source,
    config.vectorEnabled && source.reviewStatus === "reviewed",
  );
  await Audit.create({
    actor: "ingestion-cli",
    action: changed ? "source-change-detected" : "source-rechecked",
    target: source.key,
  });
  console.log(
    changed
      ? "Source imported and marked unreviewed. Review in the admin area."
      : "No evidence change detected. Review date was not automatically extended.",
  );
} finally {
  await mongoose.disconnect();
}
