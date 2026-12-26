import fs from "node:fs/promises";
import path from "node:path";

let usageQueue = Promise.resolve();

// Updates run one at a time, so parallel calls don't overwrite each other
export function saveUsage(tokens, log, options = {}) {
  const result = usageQueue.then(() => writeUsage(tokens, log, options));
  usageQueue = result.catch(() => {});
  return result;
}

function addStats(stats, tokens, log) {
  stats.requests = (stats.requests ?? 0) + 1;
  stats.inputTokens = (stats.inputTokens ?? 0) + (tokens.input ?? 0);
  stats.outputTokens = (stats.outputTokens ?? 0) + (tokens.output ?? 0);
  stats.totalTokens = (stats.totalTokens ?? 0) + (tokens.total ?? 0);
  stats.totalPrice = (stats.totalPrice ?? 0) + (log.total_cost ?? 0);
}

async function writeUsage(
  tokens,
  log,
  { name = "generate_content", folderName = "ailogs" }
) {
  const folder = path.join(process.cwd(), folderName, name);
  await fs.mkdir(folder, { recursive: true });
  const usagePath = path.join(folder, "usage.json");

  let usage = {};

  try {
    const data = await fs.readFile(usagePath, "utf8");
    if (data.trim()) usage = JSON.parse(data);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  // YYYY-MM-DD in Indian time
  const day = new Date(log.time).toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });

  const periods = {
    daily: day,
    monthly: day.slice(0, 7),
    yearly: day.slice(0, 4),
  };

  for (const [period, key] of Object.entries(periods)) {
    usage[period] ??= {};
    const current = (usage[period][key] ??= {});
    addStats(current, tokens, log);

    current.models ??= {};
    addStats((current.models[log.model ?? "unknown"] ??= {}), tokens, log);
  }

  await fs.writeFile(usagePath, JSON.stringify(usage, null, 2), "utf8");

  return usagePath;
}