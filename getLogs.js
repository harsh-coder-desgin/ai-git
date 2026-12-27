import fs from "node:fs/promises";
import path from "node:path";

const LOG_ROOT = path.join(process.cwd(), "ailogs");
const color = (code, text) => `\x1b[${code}m${text}\x1b[0m`;

async function getLogs() {
  const all = [];
  const folders = await fs.readdir(LOG_ROOT, { withFileTypes: true });

  for (const folder of folders.filter((f) => f.isDirectory())) {
    const folderPath = path.join(LOG_ROOT, folder.name);

    for (const file of await fs.readdir(folderPath)) {
      if (!file.endsWith(".json")) continue;

      try {
        const data = JSON.parse(
          await fs.readFile(path.join(folderPath, file), "utf8"),
          (key, value) =>
            typeof value === "string"
              ? value.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "")
              : value
        );

        for (const log of [data].flat()) {
          if (!log) continue;
          const time = log.time?.response || log.time?.request ||
            (typeof log.time === "string" ? log.time : "");
          all.push({ folder: folder.name, file, time, log });
        }
      } catch (error) {
        console.log(color(31, `Skipped ${folder.name}/${file}: ${error.message}`));
      }
    }
  }

  const ms = (item) => Date.parse(item.time) || 0;
  return all.sort((a, b) => ms(b) - ms(a));
}

const totalTokens = (log) =>
  Number(log.tokens?.total ?? (log.usage ?? log.raw?.usage)?.total_tokens ?? 0);

const getPrice = (log) => {
  const value = log.price ?? log.cost ?? log.usage?.cost;
  return value == null ? null : Number(String(value).replace("$", ""));
};
const money = (n) => (n == null ? "-" : `$${Number(n.toFixed(6))}`);

const clock = (value) =>
  Date.parse(value) ? new Date(value).toLocaleTimeString("en-GB") : "-";

function duration(log) {
  const ms = Date.parse(log.time?.response) - Date.parse(log.time?.request);
  if (Number.isFinite(ms)) return `${(ms / 1000).toFixed(1)}s`;
  return String(log.duration ?? "-");
}

const row = (cells) => cells.map((c) => String(c).padEnd(14)).join(" ");

function showError({ folder, time, log }) {
  const err = log.error ?? log;
  console.log(`time:    ${time || "unknown"}`);
  console.log(`name:    ${log.name ?? err.name ?? folder}`);
  console.log(`status:  ${log.status ?? err.status ?? err.code ?? "unknown"}`);
  console.log(color(31, `message: ${err.message ?? "unknown"}`));
  console.log();
}

function show(item) {
  if (item.file === "error.json") return showError(item);
  const { folder, time, log } = item;

  console.log(`name: ${log.name ?? folder}`);
  console.log(`id:   ${log.id ?? "-"}`);
  console.log(`Date: ${time || "unknown"}`);
  console.log(color(33, row(["model", "totaltoken", "price", "request", "duration"])));
  console.log(row([
    log.model ?? "unknown",
    totalTokens(log),
    money(getPrice(log)),
    clock(log.time?.request),
    duration(log),
  ]));

  const answer = log.finalOutput || log.output?.outputText || log.output?.text ||
    log.behavior?.textResponses?.join(" ");
  console.log(color(32, `\nAI: ${answer || "-"}`));
  console.log();
}

function showUsage(logs) {
  const models = new Map();
  for (const { file, log } of logs) {
    if (file === "error.json") continue;
    const key = log.model ?? "unknown";
    const m = models.get(key) ?? { requests: 0, tokens: 0, price: null };
    m.requests += 1;
    m.tokens += totalTokens(log);
    const price = getPrice(log);
    if (price != null) m.price = (m.price ?? 0) + price;
    models.set(key, m);
  }
  if (!models.size) return console.log("No usage found");

  console.log(color(33, row(["model", "requests", "totaltoken", "price"])));
  for (const [model, m] of models) {
    console.log(row([model, m.requests, m.tokens, money(m.price)]));
  }
}

const COMMANDS = ["logs", "error", "usage"];
const PAGE_SIZE = 10;
const args = process.argv.slice(2);

const page = /^[1-9]\d*$/.test(args.at(-1) ?? "") ? Number(args.pop()) : 1;

let [name, command = "logs"] = args;

if (COMMANDS.includes(name) && args.length === 1) {
  [name, command] = [undefined, name];
}

try {
  if (["logs", "error", "usage"].includes(command)) {
    let logs = await getLogs();
    if (name) logs = logs.filter((l) => l.folder === name);
    if (command === "error") logs = logs.filter((l) => l.file === "error.json");

    if (!logs.length) console.log("No logs found");
    else if (command === "usage") showUsage(logs);
    else {
      const pages = Math.ceil(logs.length / PAGE_SIZE);
      const start = (page - 1) * PAGE_SIZE;
      logs.slice(start, start + PAGE_SIZE).forEach(show);

      console.log(`Page ${page} of ${pages} (${logs.length} entries)`);
      if (page < pages) {
        const next = [name, command, page + 1].filter(Boolean).join(" ");
        console.log(`Next: node getLogs ${next}`);
      }
    }
  } else {
    console.log("Usage: node getLogs [name] [logs|error|usage] [page]");
  }
} catch (error) {
  console.log(error.code === "ENOENT" ? "No ailogs folder here" : error.message);
}