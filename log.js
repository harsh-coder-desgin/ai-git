import { logAIResponse ,logGenerateContent,logGoogleSearch,logBackgroundInteraction } from "./check.js"

async function logAI(response, requestInfo = {}) {
  try {
    if (!response) {
      throw new Error("AI response is missing");
    }

    const type = requestInfo?.type;

    const loggers = {
      background: logBackgroundInteraction,
      function_call: logAIResponse,
      google_search: logGoogleSearch,
      generate_content: logGenerateContent
    };

    if (!type) {
      throw new Error("Logger type is required");
    }

    const logger = loggers[type];

    if (!logger) {
      throw new Error(`Invalid logger type: ${type}`);
    }

    return await logger(response, requestInfo);

  } catch (error) {
    console.error("AI LOGGER ERROR:", error.message);
    return null;
  }
}

async function logError(error, name = "general") {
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

export { logAI ,logError}