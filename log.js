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
  const filePath = path.join(folder, "ai_logs.json");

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

  // console.log("\n========== AI AGENT LOG ==========");
  // console.dir(log, {
  //   depth: null,
  //   colors: true,
  // });
  // console.log("Saved: ailogs/ai_logs.json");
  // console.log("==================================\n");

  return log;
}

export default logAIResponse;
