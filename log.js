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

export default logAI