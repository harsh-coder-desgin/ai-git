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

async function logGoogleSearch(interaction, requestInfo = {}) {
  try {
    const steps = interaction.steps ?? [];

    const searchQueries = [];
    const searchSuggestions = [];
    const textResponses = [];
    const citations = [];
    const otherSteps = [];

    // Read every step returned by Gemini
    for (const step of steps) {

      // 1. Google search queries
      if (step.type === "google_search_call") {
        searchQueries.push(...(step.arguments?.queries ?? []));
      }

      // 2. Google search suggestions
      else if (step.type === "google_search_result") {
        for (const result of step.result ?? []) {
          if (result.search_suggestions) {
            searchSuggestions.push(result.search_suggestions);
          }
        }
      }

      // 3. Gemini's final answer and citations
      else if (step.type === "model_output") {
        for (const content of step.content ?? []) {

          if (content.type === "text") {
            textResponses.push(content.text ?? "");

            for (const annotation of content.annotations ?? []) {
              if (annotation.type === "url_citation") {
                citations.push({
                  title: annotation.title ?? null,
                  url: annotation.url ?? null,
                  startIndex: annotation.start_index ?? null,
                  endIndex: annotation.end_index ?? null,
                });
              }
            }
          }
        }
      }

      // 4. Keep track of other step types too
      else {
        otherSteps.push({
          type: step.type ?? "unknown",
          id: step.id ?? null,
        });
      }
    }

    // Determine response type
    let responseType = "other";

    if (searchQueries.length && textResponses.length) {
      responseType = "google_search_and_text";
    } else if (searchQueries.length) {
      responseType = "google_search";
    } else if (textResponses.length) {
      responseType = "normal_text";
    }

    const log = {
      id: interaction.id ?? null,
      model: interaction.model ?? requestInfo.model ?? "unknown",
      status: interaction.status ?? "unknown",

      time: {
        request: requestInfo.requestTime ?? null,
        response: getReadableTime(),
        duration: `${requestInfo.durationMs ?? 0}ms`,
      },

      responseType,

      input: requestInfo.input ?? null,

      output: {
        text: textResponses.join("\n"),
        outputText: interaction.output_text ?? "",
      },

      googleSearch: {
        queries: searchQueries,
        suggestions: searchSuggestions,
      },

      citations,

      steps: steps.map(step => ({
        type: step.type ?? "unknown",
        id: step.id ?? null,
      })),

      otherSteps,

      // These fields are saved only if the API returns them.
      usage: interaction.usage ??
        interaction.usage_metadata ??
        null,
    };

    // Create folder
    const folder = path.join(process.cwd(), "ailogs");
    await fs.mkdir(folder, { recursive: true });

    const filePath = path.join(folder, "google_search_logs.json");

    // Read existing logs
    let logs = [];

    try {
      const data = await fs.readFile(filePath, "utf8");
      logs = JSON.parse(data);

      if (!Array.isArray(logs)) {
        throw new Error("Log file must contain a JSON array");
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    // Add new log
    logs.push(log);

    // Save logs
    await fs.writeFile(
      filePath,
      JSON.stringify(logs, null, 2),
      "utf8"
    );

    console.log("Google Search log saved:", filePath);

    return log;

  } catch (error) {
    console.error("GOOGLE SEARCH LOG ERROR:", error);
    throw error;
  }
}

async function logBackgroundInteraction(
  interaction,
  requestInfo = {}
) {
  try {
    const output = interaction.output ?? [];

    // Extract text from output items
    const textResponses = output
      .filter(item =>
        item.type === "message"
      )
      .flatMap(item =>
        (item.content ?? [])
          .filter(content => content.type === "output_text")
          .map(content => content.text)
      );

    // Extract tool calls
    const toolCalls = output
      .filter(item =>
        item.type === "function_call" ||
        item.type === "google_search_call"
      )
      .map(item => ({
        type: item.type,
        name: item.name ?? null,
        arguments: item.arguments ?? null,
        id: item.id ?? null,
      }));

    const usage = interaction.usage ?? {};

    let responseType = "other";

    if (textResponses.length && toolCalls.length) {
      responseType = "tool_and_text";
    } else if (toolCalls.length) {
      responseType = "tool_call";
    } else if (textResponses.length) {
      responseType = "normal_text";
    }

    const log = {
      id: interaction.id ?? null,

      model: interaction.model ?? requestInfo.model ?? "unknown",

      request: {
        input: requestInfo.input ?? null,
        background: requestInfo.background ?? true,
        tools: requestInfo.tools ?? [],
        systemInstruction: requestInfo.systemInstruction ?? null,
      },

      time: {
        request: requestInfo.requestTime ?? null,
        response: getReadableTime(),
        duration: `${requestInfo.durationMs ?? 0}ms`,
      },

      status: interaction.status ?? "unknown",

      responseType,

      tokens: {
        input: usage.input_tokens ?? 0,
        output: usage.output_tokens ?? 0,
        total: usage.total_tokens ?? 0,
      },

      behavior: {
        textResponses,
        toolCalls,
        finishReason: interaction.finish_reason ?? null,
      },

      error: interaction.error ?? null,

      // Preserve the complete API response
      raw: interaction,
    };

    const folder = path.join(process.cwd(), "ailogs");

    await fs.mkdir(folder, { recursive: true });

    const filePath = path.join(
      folder,
      "background_interaction_logs.json"
    );

    let logs = [];

    try {
      const data = await fs.readFile(filePath, "utf8");
      logs = JSON.parse(data);

      if (!Array.isArray(logs)) {
        throw new Error("Log file must contain an array");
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

    console.log("Background AI log saved:", filePath);

    return log;

  } catch (error) {
    console.error("BACKGROUND LOG ERROR:", error);
    throw error;
  }
}

export { logAIResponse ,logGenerateContent ,logGoogleSearch,logBackgroundInteraction };
