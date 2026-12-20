import fs from "fs/promises";
import path from "path";

function getReadableTime() {
  return new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

async function logAIResponse(ai_res, requestInfo = {}) {
  const log = {
    id: ai_res.id,
    model: ai_res.model,
    status: ai_res.status,

    time: {
      request: requestInfo.requestTime ?? "Unknown",
      response: getReadableTime(),
      duration: `${requestInfo.durationMs ?? 0}ms`,
    },

    tokens: {
      input: ai_res.usage?.total_input_tokens,
      output: ai_res.usage?.total_output_tokens,
      total: ai_res.usage?.total_tokens,
    },

    behavior: (ai_res.steps ?? []).map((step) => {
      if (step.type === "function_call") {
        return {
          type: "function_call",
          name: step.name,
          arguments: step.arguments,
          callId: step.id,
        };
      }

      if (step.type === "function_result") {
        return {
          type: "function_result",
          result: step.result,
        };
      }

      if (step.type === "model_output") {
        return {
          type: "model_output",
          content: step.content,
        };
      }

      return {
        type: step.type,
      };
    }),

    finalOutput: ai_res.output_text,
  };

  // Create folder
  const folder = path.join(process.cwd(), "ailogs");

  await fs.mkdir(folder, { recursive: true });

  // JSON file path
  const filePath = path.join(folder, "funcion_calling.json");

  // Read existing logs
  let logs = [];

  try {
    const data = await fs.readFile(filePath, "utf8");
    logs = JSON.parse(data);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  // Add new log
  logs.push(log);

  // Save all logs
  await fs.writeFile(
    filePath,
    JSON.stringify(logs, null, 2),
    "utf8"
  );

  return log;
}

async function logGenerateContent(response, requestInfo = {}) {
  console.log(response);
  
  try {
    const candidate = response.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];
    const usage = response.usageMetadata ?? {};

    const textResponses = parts
      .filter(part => part.text)
      .map(part => part.text);

    const functionCalls = parts
      .filter(part => part.functionCall)
      .map(part => ({
        name: part.functionCall.name,
        args: part.functionCall.args,
      }));

    let responseType = "other";

    if (textResponses.length && functionCalls.length) {
      responseType = "function_call_and_text";
    } else if (functionCalls.length) {
      responseType = "function_call";
    } else if (textResponses.length) {
      responseType = "normal_text";
    }

    const log = {
      model: response.modelVersion ?? "unknown",

      time: {
        request: requestInfo.requestTime ?? "Unknown",
        response: getReadableTime(),
        duration: `${requestInfo.durationMs ?? 0}ms`,
      },

      responseType,

      tokens: {
        input: usage.promptTokenCount ?? 0,
        output: usage.candidatesTokenCount ?? 0,
        total: usage.totalTokenCount ?? 0,
        thoughts: usage.thoughtsTokenCount ?? 0,
        cached: usage.cachedContentTokenCount ?? 0,
      },

      behavior: {
        finishReason: candidate?.finishReason ?? null,
        textResponses,
        functionCalls,
      },
    };

    const folder = path.join(process.cwd(), "ailogs");

    await fs.mkdir(folder, { recursive: true });

    const filePath = path.join(
      folder,
      "generate_content_logs.json"
    );

    let logs = [];

    try {
      const data = await fs.readFile(filePath, "utf8");
      logs = JSON.parse(data);

      if (!Array.isArray(logs)) {
        throw new Error("Existing log file must contain a JSON array");
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    logs.push(log);

    await fs.writeFile(
      filePath,
      JSON.stringify(logs, null, 2),
      "utf8"
    );

    console.log("AI log saved:", filePath);

    return log;

  } catch (error) {
    console.error("AI LOG ERROR:", error);
    throw error;
  }
}

export {logAIResponse ,logGenerateContent};
