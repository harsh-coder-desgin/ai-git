import { logGPT } from "./model_Logger/logGPT.js";
import { logClaude } from "./model_Logger/logClaude.js";
import { logGemini } from "./model_Logger/logGemini.js";

const loggers = { gpt: logGPT, claude: logClaude, gemini: logGemini };

export async function logAI(response, provider) {
  const logger = loggers[provider];
  if (!logger) throw new Error(`Unknown provider: ${provider}`);
  return logger(response);
}

export async function logError(error, name = "general") {
  // allow only letters, numbers, _ and - in the folder name
  const safeName = String(name).replace(/[^\w-]/g, "_");

  const errorFolder = path.join(process.cwd(), "ailogs", safeName);
  const errorPath = path.join(errorFolder, "error.json");

  try {
    // creates ailogs and the inner folder if they don't exist
    await fs.mkdir(errorFolder, { recursive: true });

    let errors = [];

    try {
      const data = await fs.readFile(errorPath, "utf8");
      if (data.trim()) errors = JSON.parse(data);
      if (!Array.isArray(errors)) {
        throw new Error("error.json must contain a JSON array");
      }
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
    }

    errors.push({
      time: new Date().toISOString(),
      name: error?.name,
      message: error?.message ?? String(error),
      stack: error?.stack,
    });

    await fs.writeFile(errorPath, JSON.stringify(errors, null, 2), "utf8");
  } catch (err) {
    console.log("Could not save error log:", err.message);
  }
}

export async function logError(error, name = "general") {
  const safeName = String(name).replace(/[^\w-]/g, "_");
  const folder = path.join(process.cwd(), "ailogs", safeName);
  const errorPath = path.join(folder, "error.json");

  try {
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
      name: error?.name,
      status: error?.status,
      message: error?.message ?? String(error),
      stack: error?.stack,
    });

    await fs.writeFile(errorPath, JSON.stringify(errors, null, 2), "utf8");
  } catch (err) {
    console.error("Could not save error log:", err.message);
  }
}