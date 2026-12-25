import { calculateCost ,calculateSearchCost } from "./usage-tracking/count_price.js";
import { calculateFreeLimit, calculateFreeSearchLimit}  from "./usage-tracking/rate_limit.js"
import { saveAILog } from "./usage-tracking/saveAILog.js"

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

async function all_res(res, requestedModel) {
const u = res.usage ?? res.usageMetadata ?? {};
  const steps = res.steps ?? [];
  const cands = res.candidates ?? [];
  const parts = res.steps
    ? steps.filter(s => s.type === "model_output").flatMap(s => s.content ?? [])
    : cands.flatMap(c => c.content?.parts ?? []);
  const grounding = cands.map(c => c.groundingMetadata ?? {});

  const output = parts.filter(p => !p.thought).map(p => {
    if (p.text !== undefined) return { type: "text", value: p.text };
    const data = p.data ?? p.inlineData?.data;
    const mime = p.mime_type ?? p.inlineData?.mimeType;
    if (data) return { type: mime ?? p.type, file: null };
    const uri = p.uri ?? p.fileData?.fileUri;
    if (uri) return { type: p.type ?? "file", uri };
    return { type: "other", value: p };
  });

  const searchQueries = [
    ...steps.filter(s => s.type === "google_search_call")
      .flatMap(s => s.arguments?.queries ?? []),
    ...grounding.flatMap(g => g.webSearchQueries ?? []),
  ];

  const links = [
    ...parts.flatMap(p => p.annotations ?? []).filter(a => a.url)
      .map(a => ({ title: a.title, url: a.url })),
    ...grounding.flatMap(g => g.groundingChunks ?? []).filter(c => c.web)
      .map(c => ({ title: c.web.title, url: c.web.uri })),
  ];

  const toolCalls = [
    ...steps.filter(s => s.type === "function_call")
      .map(s => ({ name: s.name, args: s.arguments })),
    ...parts.filter(p => p.functionCall)
      .map(p => ({ name: p.functionCall.name, args: p.functionCall.args })),
  ];

  return {
    time: new Date().toISOString(),
    id: res.id ?? res.responseId ?? null,
    model: res.model ?? res.modelVersion ?? requestedModel,
    status: res.status ?? cands[0]?.finishReason ?? null,
    error: res.error ?? res.promptFeedback?.blockReason ?? null,
    tokens: {
      input: u.total_input_tokens ?? u.promptTokenCount ?? null,
      output: u.total_output_tokens ?? u.candidatesTokenCount ?? null,
      thinking: u.total_thought_tokens ?? u.thoughtsTokenCount ?? null,
      cached: u.total_cached_tokens ?? u.cachedContentTokenCount ?? null,
      toolUse: u.total_tool_use_tokens ?? u.toolUsePromptTokenCount ?? null,
      total: u.total_tokens ?? u.totalTokenCount ?? null,
    },
    outputTypes: [...new Set(output.map(o => o.type))],
    output,
    searchQueries,
    sources: [...new Map(links.map(l => [l.url, l])).values()],
    toolCalls,
  };
}

async function logGenerateContent(response, requestInfo = {}) {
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
      // Request information
      request: {
        user_input: requestInfo.user_input ?? null,
        model: requestInfo.model ?? response.modelVersion ?? "unknown",
        systemprompt: requestInfo.systemprompt ?? null,
        evals: requestInfo.evals ?? false,
        functionall: requestInfo.functionall ?? [],
      },

      // Response information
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

      ...(requestInfo.mode === "free"
        ? {
          free_model: [
            await calculateFreeLimit({
              model: requestInfo.model ?? response.modelVersion ?? "unknown",
              inputTokens: usage.promptTokenCount,
              outputTokens: usage.candidatesTokenCount,
              cachedTokens: usage.cachedContentTokenCount
            })
          ]
        }
        : {
          price_count: [
            await calculateCost({
              model: requestInfo.model ?? response.modelVersion ?? "unknown",
              inputTokens: usage.promptTokenCount,
              outputTokens: usage.candidatesTokenCount,
              cachedTokens: usage.cachedContentTokenCount
            })
          ]
        }),

      behavior: {
        finishReason: candidate?.finishReason ?? null,
        textResponses,
        functionCalls,
      },
    };

  await saveAILog({
    log,
    name: requestInfo?.name,
    folderName: requestInfo?.name | "ailogs",
    total_token:log.tokens.total,
    total_price:price_count[0]?.totalCost,
    free_token: requestInfo.mode === "free"
    ? log.tokens.total
    : 0,
    mode: requestInfo.mode,
    model:requestInfo.model
  });

  return log;

  } catch (error) {
    console.error("AI LOG ERROR:", error);
    throw error;
  }
}

async function logAIResponse(ai_res, requestInfo = {}) {
  try {
    const log = {
      id: ai_res.id ?? null,

      // Request information
      request: {
        user_input: requestInfo.user_input ?? null,
        model: requestInfo.model ?? ai_res.model ?? "unknown",
        systemprompt: requestInfo.systemprompt ?? null,
        evals: requestInfo.evals ?? false,
        functionall: requestInfo.functionall ?? [],
      },

      status: ai_res.status ?? "unknown",

      time: {
        request: requestInfo.requestTime ?? "Unknown",
        response: getReadableTime(),
        duration: `${requestInfo.durationMs ?? 0}ms`,
      },

      tokens: {
        input: ai_res.usage?.total_input_tokens ?? 0,
        output: ai_res.usage?.total_output_tokens ?? 0,
        cached: ai_res.usage?.total_cached_tokens ?? 0,
        total: ai_res.usage?.total_tokens ?? 0,
        total_tool_use_tokens: ai_res.usage?.total_tool_use_tokens ?? 0,
        total_thought_tokens: ai_res.usage?.total_thought_tokens ?? 0,
        initial_input_tokens: ai_res.usage?.initial_input_tokens ?? 0,
      },

      ...(requestInfo.mode === "free"
        ? {
            free_model: [
              await calculateFreeLimit({
                model: requestInfo.model ?? ai_res.model ?? "unknown",
                inputTokens: ai_res.usage?.total_input_tokens ?? 0,
                outputTokens: ai_res.usage?.total_output_tokens ?? 0,
                cachedTokens: ai_res.usage?.total_cached_tokens ?? 0,
              })
            ]
          }
        : {
            price_count: [
              calculateCost({
                model: requestInfo.model ?? ai_res.model ?? "unknown",
                inputTokens: ai_res.usage?.total_input_tokens ?? 0,
                outputTokens: ai_res.usage?.total_output_tokens ?? 0,
                cachedTokens: ai_res.usage?.total_cached_tokens ?? 0,
              })
            ]
          }),

      behavior: (ai_res.steps ?? []).map(step => {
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

      finalOutput: ai_res.output_text ?? null,
    };

    // Save AI log
    await saveAILog({
    log,
    name: requestInfo?.name,
    folderName: requestInfo?.name | "ailogs",
    total_token:log.tokens.total,
    total_price:price_count[0]?.totalCost,
    free_token: requestInfo.mode === "free"
    ? log.tokens.total
    : 0,
    mode: requestInfo.mode,
    model:requestInfo.model
  });


    return log;

  } catch (error) {
    console.error("FUNCTION CALL LOG ERROR:", error);
    throw error;
  }
}

async function logGoogleSearch(interaction, requestInfo = {}) {
  try {
    const steps = interaction.steps ?? [];
    const usage = interaction.usage ?? interaction.usage_metadata ?? {};
    const output = interaction.output ?? [];

    const searchQueries2 = output.filter(
      item => item.type === "google_search_call"
    ).length;

    const searchQueries = [];
    const searchSuggestions = [];
    const textResponses = [];
    const citations = [];
    const otherSteps = [];

    for (const step of steps) {
      if (step.type === "google_search_call") {
        searchQueries.push(...(step.arguments?.queries ?? []));
      }

      else if (step.type === "google_search_result") {
        for (const result of step.result ?? []) {
          if (result.search_suggestions) {
            searchSuggestions.push(result.search_suggestions);
          }
        }
      }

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

      else {
        otherSteps.push({
          type: step.type ?? "unknown",
          id: step.id ?? null,
        });
      }
    }

    const model =
      requestInfo.model ?? interaction.model ?? "unknown";

    const inputTokens = usage.total_input_tokens ?? 0;
    const outputTokens = usage.total_output_tokens ?? 0;
    const cachedTokens = usage.total_cached_input_tokens ?? 0;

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

      request: {
        user_input: requestInfo.user_input ?? null,
        model,
        systemprompt: requestInfo.systemprompt ?? null,
        evals: requestInfo.evals ?? false,
        functionall: requestInfo.functionall ?? [],
      },

      status: interaction.status ?? "unknown",

      time: {
        request: requestInfo.requestTime ?? null,
        response: getReadableTime(),
        duration: `${requestInfo.durationMs ?? 0}ms`,
      },

      responseType,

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

      tokens: {
        input: inputTokens,
        output: outputTokens,
        total:inputTokens + outputTokens,
        cached:cachedTokens,
        model,
      },

      ...(requestInfo.mode === "free"
        ? {
            free_model: [
              calculateFreeLimit({
                model,
                inputTokens,
                outputTokens,
                cachedTokens,
              })
            ],

            free_search: [
              calculateFreeSearchLimit({
                model,
                searchQueries: searchQueries2,
                groundedPrompts: searchQueries2 > 0 ? 1 : 0,
              })
            ]
          }
        : {
            price_count: [
              calculateCost({
                model,
                inputTokens,
                outputTokens,
                cachedTokens,
              })
            ],

            search_cost: [
              calculateSearchCost({
                model,
                searchQueries: searchQueries2,
                groundedPrompts: searchQueries2 > 0 ? 1 : 0,
              })
            ]
          }),

      usage: interaction.usage ?? interaction.usage_metadata ?? null,
    };

    // Save AI log
    await saveAILog({
    log,
    name: requestInfo?.name,
    folderName: requestInfo?.name | "ailogs",
    total_token:log.tokens.total,
    total_price:price_count[0]?.totalCost,
    free_token: requestInfo.mode === "free"
    ? log.tokens.total
    : 0,
    mode: requestInfo.mode,
    model:requestInfo.model
  });

    return log;

  } catch (error) {
    console.error("GOOGLE SEARCH LOG ERROR:", error);
    throw error;
  }
}

async function logBackgroundInteraction(interaction, requestInfo = {}) {
  try {
    const output = interaction.output ?? [];
    const usage = interaction.usage ?? {};

    // Extract tool calls
    const toolCalls = output
      .filter(item =>
        item.type === "function_call" ||
        item.type === "google_search_call"
      )
      .map(item => ({
        type: item.type,
        name: item.name ?? null,
        id: item.id ?? null
      }));

    // Extract response text
    const textResponses = output
      .filter(item => item.type === "message")
      .flatMap(item =>
        (item.content ?? [])
          .filter(c => c.type === "output_text")
          .map(c => c.text)
      );

    const model =
      requestInfo.model ?? interaction.model ?? "unknown";

    // Token usage
    const inputTokens = usage.input_tokens ?? 0;
    const outputTokens = usage.output_tokens ?? 0;

    const cachedTokens =
      usage.input_tokens_details?.cached_tokens ?? 0;

    const log = {
      id: interaction.id ?? null,

      request: {
        user_input: requestInfo.user_input ?? null,
        model,
        systemprompt: requestInfo.systemprompt ?? null,
        evals: requestInfo.evals ?? false,
        functionall: requestInfo.functionall ?? [],
      },

      status: interaction.status ?? "unknown",

      responseType:
        toolCalls.length && textResponses.length
          ? "tool_and_text"
          : toolCalls.length
            ? "tool_call"
            : textResponses.length
              ? "normal_text"
              : "other",

      time: {
        startedAt: requestInfo.requestTime ?? null,
        completedAt: new Date().toISOString(),
        durationMs: requestInfo.durationMs ?? null
      },

      tokens: {
        input: inputTokens,
        output: outputTokens,
        cachedTokens,
        total: usage.total_tokens ?? inputTokens + outputTokens,
        model
      },

      ...(requestInfo.mode === "free"
        ? {
            free_model: [
              calculateFreeLimit({
                model,
                inputTokens,
                outputTokens,
                cachedTokens
              })
            ]
          }
        : {
            price_count: [
              calculateCost({
                model,
                inputTokens,
                outputTokens,
                cachedTokens
              })
            ]
          }),

      tools: toolCalls,

      response: {
        text: textResponses.join("\n"),
        textLength: textResponses.join("\n").length,
        hasText: textResponses.length > 0
      },

      error: interaction.error ?? null
    };

    // Save AI log
    await saveAILog({
    log,
    name: requestInfo?.name,
    folderName: requestInfo?.name | "ailogs",
    total_token:log.tokens.total,
    total_price:price_count[0]?.totalCost,
    free_token: requestInfo.mode === "free"
    ? log.tokens.total
    : 0,
    mode: requestInfo.mode,
    model:requestInfo.model
  });

    return log;

  } catch (error) {
    console.error("AI BACKGROUND LOG ERROR:", error.message);
    return null;
  }
}

export { logAIResponse, logGenerateContent, logGoogleSearch, logBackgroundInteraction ,all_res};