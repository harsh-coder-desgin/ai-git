import { saveAILog } from "../usage-tracking/saveAILog.js"
import { calculateCost } from "../usage-tracking/count_price.js"
import totalCost from "../usage-tracking/totalCost.js"
import { calculateSearchCost } from "../usage-tracking/count_price.js"
import { saveUsage } from "../usage-tracking/usage.js"

export async function logGPT(res, requestedModel, options = {}) {
  const u = res.usage ?? {};
  const items = res.output ?? [];
  const parts = items.filter(i => i.type === "message").flatMap(i => i.content ?? []);
  const searches = items.filter(i => i.type === "web_search_call");

  const output = [
    ...parts.map(p => ({ type: p.type, value: p.text ?? p.refusal ?? null })),
    ...items.filter(i => i.type === "image_generation_call")
      .map(() => ({ type: "image", file: null })),
  ];

  const links = parts.flatMap(p => p.annotations ?? []).filter(a => a.url)
    .map(a => ({ title: a.title, url: a.url }));

  const log = {
    time: new Date().toISOString(),
    provider: "openai",
    id: res.id ?? null,
    model: res.model ?? requestedModel,
    system_prompt: options.system_prompt ?? res.instructions ?? null,
    user_query: options.user_query ?? null,
    status: res.status ?? null,
    error: res.error ?? res.incomplete_details?.reason ?? null,
    tokens: {
      input: u.input_tokens ?? null,
      output: u.output_tokens ?? null,
      thinking: u.output_tokens_details?.reasoning_tokens ?? null,
      cached: u.input_tokens_details?.cached_tokens ?? null,
      cacheWrite: u.input_tokens_details?.cache_write_tokens ?? null,
      total: u.total_tokens ?? null,
    },
    price_count: calculateCost({
      model: res.model ?? requestedModel,
      inputTokens: u.input_tokens ?? 0,
      outputTokens: u.output_tokens ?? 0,
      cachedTokens: u.input_tokens_details?.cached_tokens ?? 0,
      cacheWriteTokens: u.input_tokens_details?.cache_write_tokens ?? 0,
    }),
    outputTypes: [...new Set(output.map(o => o.type))],
    output,
    searchQueries: searches.flatMap(s => s.action?.queries ?? s.action?.query ?? []),
    sources: [...new Map(links.map(l => [l.url, l])).values()],
    toolCalls: items.filter(i => i.type === "function_call")
      .map(i => ({ name: i.name, args: i.arguments })),
    stepTypes: items.map(i => i.type),
  };

  const openaiSearches = searches.filter(s => s.action?.type === "search").length;

  log.search_count = calculateSearchCost({
    model: log.model,
    searchQueries: openaiSearches,
    groundedPrompts: openaiSearches > 0 ? 1 : 0,
  });
  log.total_cost = totalCost(log.price_count, log.search_count, openaiSearches);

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