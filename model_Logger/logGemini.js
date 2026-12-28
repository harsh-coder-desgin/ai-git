import { saveAILog } from "../usage-tracking/saveAILog.js"
import { calculateCost } from "../usage-tracking/count_price.js"
import { calculateSearchCost } from "../usage-tracking/count_price.js"
import totalCost from "../usage-tracking/totalCost.js"
import { saveUsage } from "../usage-tracking/usage.js"

export async function logGemini(res, requestedModel, options = {}) {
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

  const model = res.model ?? res.modelVersion ?? requestedModel;

  const tokens = {
    input: u.total_input_tokens ?? u.promptTokenCount ?? null,
    output: u.total_output_tokens ?? u.candidatesTokenCount ?? null,
    thinking: u.total_thought_tokens ?? u.thoughtsTokenCount ?? null,
    cached: u.total_cached_tokens ?? u.cachedContentTokenCount ?? null,
    toolUse: u.total_tool_use_tokens ?? u.toolUsePromptTokenCount ?? null,
    total: u.total_tokens ?? u.totalTokenCount ?? null,
  };

  const log = {
    time: new Date().toISOString(),
    id: res.id ?? res.responseId ?? null,
    model,
    system_prompt: options.system_prompt ?? null,
    user_query: options.user_query ?? null,
    status: res.status ?? cands[0]?.finishReason ?? null,
    error: res.error ?? res.promptFeedback?.blockReason ?? null,
    tokens,
    price_count: calculateCost({
      model,
      inputTokens: (tokens.input ?? 0) + (tokens.toolUse ?? 0),
      outputTokens: (tokens.output ?? 0) + (tokens.thinking ?? 0),
      cachedTokens: tokens.cached ?? 0,
    }),
    outputTypes: [...new Set(output.map(o => o.type))],
    output,
    searchQueries,
    sources: [...new Map(links.map(l => [l.url, l])).values()],
    toolCalls,
    stepTypes: steps.map(s => s.type),
  };

  const geminiSearches = searchQueries.filter(Boolean).length;

  log.search_count = calculateSearchCost({
    model: log.model,
    searchQueries: geminiSearches,
    groundedPrompts: geminiSearches > 0 ? 1 : 0,
  });
  log.total_cost = totalCost(log.price_count, log.search_count, geminiSearches);

  try {
    await saveAILog({
      log,
      name: options.name,
      folderName: options.folderName,
      total_token: log.tokens.total ?? 0,
      total_price: typeof log.total_cost === "number" ? log.total_cost : 0,
      model: log.model ?? "unknown",
    });

    await saveUsage(log.tokens, log, options.name);
  } catch (error) {
    console.error("Failed to save AI log:", error);
  }

  return log;
}
