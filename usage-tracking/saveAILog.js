import fs from "node:fs/promises";
import path from "node:path";

export async function saveAILog({
  log,
  name = "generate_content",
  folderName = "ailogs",
  total_token = 0,
  total_price = 0,
  free_token = 0,
  model = "unknown",
  mode = "paid"
}) {
  const safeName = name || "generate_content";

  const folder = path.join(
    process.cwd(),
    folderName,
    safeName
  );

  await fs.mkdir(folder, { recursive: true });

  // 1. Save individual AI logs
  const logPath = path.join(folder, "logs.json");

  let logs = [];

  try {
    const data = await fs.readFile(logPath, "utf8");

    if (data.trim()) {
      logs = JSON.parse(data);
    }

    if (!Array.isArray(logs)) {
      throw new Error("Logs must contain a JSON array");
    }

  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  logs.push(log);

  await fs.writeFile(
    logPath,
    JSON.stringify(logs, null, 2),
    "utf8"
  );

  // 2. Generate date keys
  const now = new Date();

  const daily = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");

  const monthly = daily.slice(0, 7);
  const yearly = String(now.getFullYear());

  // 3. Usage file
  const usagePath = path.join(folder, "usage.json");

  let usage = {
    paid: {
      daily: {},
      monthly: {},
      yearly: {}
    },
    free: {
      daily: {},
      monthly: {},
      yearly: {}
    }
  };

  try {
    const data = await fs.readFile(usagePath, "utf8");

    if (data.trim()) {
      usage = JSON.parse(data);
    }

  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  // 4. Ensure usage structure exists
  for (const type of ["paid", "free"]) {
    usage[type] ??= {};

    usage[type].daily ??= {};
    usage[type].monthly ??= {};
    usage[type].yearly ??= {};
  }

  // 5. Determine usage type
  const type = mode === "free" ? "free" : "paid";

  const periods = {
    daily,
    monthly,
    yearly
  };

  // 6. Update usage statistics
  for (const [period, key] of Object.entries(periods)) {

    const stats = usage[type][period];

    const current = stats[key] ??= {
      totalTokens: 0,
      requests: 0,
      models: {}
    };

    current.totalTokens += Number(total_token) || 0;
    current.requests += 1;

    // Paid API cost
    if (type === "paid") {
      current.totalPrice ??= 0;

      current.totalPrice += Number(total_price) || 0;
    }

    // Model-wise statistics
    const modelStats = current.models[model] ??= {
      totalTokens: 0,
      requests: 0
    };

    modelStats.totalTokens += Number(total_token) || 0;
    modelStats.requests += 1;

    if (type === "paid") {
      modelStats.totalPrice ??= 0;

      modelStats.totalPrice += Number(total_price) || 0;
    }
  }

  // 7. Save usage statistics
  await fs.writeFile(
    usagePath,
    JSON.stringify(usage, null, 2),
    "utf8"
  );

  return {
    logPath,
    usagePath
  };
}
