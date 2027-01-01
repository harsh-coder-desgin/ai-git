import fs from "node:fs/promises";
import path from "node:path";

// usage: node getLogs.js <folder> logs [page]
const LOG_ROOT = path.join(process.cwd(), "ailogs");
const PAGE_SIZE = 10;
const SKIP_FILES = ["error.json", "usage.json"];
const color = (code, text) => `\x1b[${code}m${text}\x1b[0m`;

// remove hidden terminal codes from log text
const clean = (key, value) =>
  typeof value === "string"
    ? value.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "")
    : value;

// read all AI logs inside ailogs/<name>/, in the same order as saved
async function getLogs(name) {
  const folderPath = path.join(LOG_ROOT, name);
  const logs = [];

  const files = (await fs.readdir(folderPath)).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }));

  for (const file of files) {
    // error and usage files are not AI logs
    if (!file.endsWith(".json") || SKIP_FILES.includes(file)) continue;

    try {
      const text = await fs.readFile(path.join(folderPath, file), "utf8");
      [JSON.parse(text, clean)].flat().forEach((log, i) => {
        if (log) logs.push({ log, source: `${file} [${i + 1}]` });
      });
    } catch (error) {
      console.log(color(31, `Skipped ${file}: ${error.message}`));
    }
  }

  return logs;
}

// turn a string, message list or object into readable text
function toText(value) {
  if (value == null || value === "") return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    // for a chat history, show only the latest user message
    const users = value.filter((v) => v?.role === "user");
    if (users.length) return toText(users.at(-1));
    return value.map(toText).filter(Boolean).join(" ");
  }
  const inner = value.text ?? value.content ?? value.parts ?? value.prompt ??
    value.messages;
  return inner == null ? JSON.stringify(value) : toText(inner);
}

// first column is wider for long model names
const row = (cells) =>
  cells.map((c, i) => String(c).padEnd(i ? 12 : 24)).join(" ");

function show({ log, source }, number, name) {
  const tokens = log.tokens?.total ??
    (log.usage ?? log.raw?.usage)?.total_tokens ?? 0;
  const price = log.price_count?.totalCost ?? log.cost ?? log.usage?.cost ?? "-";
  // works when time is a string or { request, response }
  const sent = Date.parse(log.time?.request ?? log.time);
  const ms = Date.parse(log.time?.response) - sent;
  const request = sent ? new Date(sent).toLocaleTimeString("en-GB") : "-";
  const duration = Number.isFinite(ms)
    ? `${(ms / 1000).toFixed(1)}s`
    : log.duration ?? "-";
  const input = toText(log.user_query ?? log.input ?? log.prompt ??
    log.messages ?? log.raw?.messages) || "-";
  const answer = toText(log.output?.[0]?.value) || "-";

  console.log(color(36, `${number}. name: ${log.name ?? name}     systemprompt: version 1`));
  // console.log(color(90, `from: ${source}`));
  console.log(`id:   ${log.id ?? "-"}`);
  console.log(color(33, row(["model", "totaltoken", "price", "request", "duration"])));
  console.log(row([log.model ?? "unknown", tokens, price, request, duration]));
  console.log(`\nuser input: ${input}`);
  console.log(color(32, `AI: ${answer}`));
  console.log(color(90, "-".repeat(76)));
}

const [name, command, pageArg = "1"] = process.argv.slice(2);
const page = Number(pageArg);

if (!name || command !== "logs" || !Number.isInteger(page) || page < 1) {
  console.log("Usage: node getLogs.js <folder> logs [page]");
} else {
  try {
    const logs = await getLogs(name);
    const pages = Math.ceil(logs.length / PAGE_SIZE);
    const start = (page - 1) * PAGE_SIZE;

    if (!logs.length) console.log("No logs found");
    else if (page > pages) console.log(`Only ${pages} page(s)`);
    else {
      logs.slice(start, start + PAGE_SIZE).forEach((item, i) => show(item, start + i + 1, name));
      console.log(`Page ${page} of ${pages} (${logs.length} logs)`);
      if (page < pages) console.log(`Next: node getLogs.js ${name} logs ${page + 1}`);
    }
  } catch (error) {
    console.log(error.code === "ENOENT" ? `Folder not found: ailogs/${name}` : error.message);
  }
}