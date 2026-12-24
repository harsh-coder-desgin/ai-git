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

function show({ folder, file, time, log }) {
  console.log(color(33, `log ${log.id || "(no id)"}  [${folder}/${file}]`));
  console.log(`Date:     ${time || "unknown"}`);

  if (file === "error.json") {
    console.log(color(31, `Error:    ${log.message}`));
    console.log();
    return;
  }

  const usage = log.usage ?? log.raw?.usage ?? {};
  console.log(`Model:    ${log.model || "unknown"}`);
  console.log(`Tokens:   ${log.tokens?.total ?? usage.total_tokens ?? 0}`);

  const steps = Array.isArray(log.behavior) ? log.behavior : log.steps ?? [];
  const calls = [
    ...(log.behavior?.functionCalls ?? []),
    ...(log.behavior?.toolCalls ?? []),
    ...steps.filter((s) => s.type === "function_call"),
  ];
  for (const call of calls) {
    console.log(color(36, `Function: ${call.name ?? "(no name)"}`));
  }

  const answer = log.finalOutput || log.output?.outputText || log.output?.text ||
    log.behavior?.textResponses?.join(" ");
  if (answer) console.log(color(32, `\n    ${answer}`));
  console.log();
}

const [command = "log", name] = process.argv.slice(2);

try {
  if (command === "log" || command === "errors") {
    let logs = await getLogs();
    if (name) logs = logs.filter((l) => l.folder === name);
    if (command === "errors") logs = logs.filter((l) => l.file === "error.json");

    if (!logs.length) console.log("No logs found");
    logs.forEach(show);
  } else {
    console.log("Usage: node mytodo [log|errors] [folder]");
  }
} catch (error) {
  console.log(error.code === "ENOENT" ? "No ailogs folder here" : error.message);
}