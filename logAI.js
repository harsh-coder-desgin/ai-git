import { logGPT } from "./model_Logger/logGPT.js";
import { logClaude } from "./model_Logger/logClaude.js";
import { logGemini } from "./model_Logger/logGemini.js";
import fs from "node:fs/promises";
import path from "node:path";

const loggers = { gpt: logGPT, claude: logClaude, gemini: logGemini };

export async function logAI(response,provider,options) {
  const logger = loggers[provider];
  if (!logger) throw new Error(`Unknown provider: ${provider}`);
  return logger(response,options);
}

export async function logError(error, { name = "general", folderName } = {}) {
  try {
    const safeName = String(name).replace(/[^\w-]/g, "_");
    const folder = folderName
      ? path.join(process.cwd(), folderName)
      : path.join(process.cwd(), "ailogs", safeName);
    const errorPath = path.join(folder, "error.json");

    await fs.mkdir(folder, { recursive: true });

    let errors = [];

    try {
      const data = await fs.readFile(errorPath, "utf8");
      if (data.trim()) errors = JSON.parse(data);
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
    }

    errors.push({
      time: new Date().toISOString(),
      reason: error?.name,
      status: error?.status,
      message: error?.message ?? String(error),
    });

    await fs.writeFile(errorPath, JSON.stringify(errors, null, 2), "utf8");

    return { errorPath };
  } catch (err) {
    console.error("Could not save error log:", err.message);
  }
}