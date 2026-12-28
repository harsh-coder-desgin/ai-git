import fs from "node:fs/promises";
import path from "node:path";

let usageQueue = Promise.resolve();

export async function saveUsage(tokens, log, options={}) {
  const result = usageQueue.then(() => writeUsage(tokens, log, options.name,options.folderName));
  usageQueue = result.catch(() => {});
  return result;
}

const toPrice = (value) =>
  String(value ?? 0)
    .split("$")
    .reduce((sum, part) => sum + (Number(part) || 0), 0);


function addStats(stats, tokens, log) {
  stats.requests = (stats.requests ?? 0) + 1;
  stats.inputTokens = (stats.inputTokens ?? 0) + (tokens.input ?? 0);
  stats.outputTokens = (stats.outputTokens ?? 0) + (tokens.output ?? 0);
  stats.totalTokens = (stats.totalTokens ?? 0) + (tokens.total ?? 0);
  const total = toPrice(stats.totalPrice) + toPrice(log.total_cost);
  stats.totalPrice = `$${total.toFixed(8)}`; 
}

async function writeUsage(
  tokens,
  log,
  name = "generate_content",
  folderName
) {
  const folder = folderName
    ? path.join(process.cwd(), folderName)
    : path.join(process.cwd(), "ailogs", name);

  await fs.mkdir(folder, { recursive: true });
  const usagePath = path.join(folder, "usage.json");

  let usage = {};

  try {
    const data = await fs.readFile(usagePath, "utf8");
    if (data.trim()) usage = JSON.parse(data);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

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
