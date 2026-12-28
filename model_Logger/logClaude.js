import { saveAILog } from "../usage-tracking/saveAILog.js"
import { calculateCost } from "../usage-tracking/count_price.js"
import totalCost from "../usage-tracking/totalCost.js"
import { calculateSearchCost } from "../usage-tracking/count_price.js"
import { saveUsage } from "../usage-tracking/usage.js"

export async function logClaude(res, requestedModel, options = {}) {
  const u = res.usage ?? {};
  const blocks = res.content ?? [];
  const texts = blocks.filter(b => b.type === "text");

  const total = res.usage
    ? (u.input_tokens ?? 0) + (u.output_tokens ?? 0) +
      (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)
    : null;

  const links = texts.flatMap(b => b.citations ?? []).filter(c => c.url)
    .map(c => ({ title: c.title, url: c.url }));

  const log = {
    time: new Date().toISOString(),
    provider: "anthropic",
    id: res.id ?? null,
    model: res.model ?? requestedModel,
    system_prompt: options.system_prompt ?? null,
    user_query: options.user_query ?? null,
    status: res.stop_reason ?? res.status ?? null,
    error: res.error ?? null,
    tokens: {
      input: u.input_tokens ?? null,
      output: u.output_tokens ?? null,
      thinking: u.output_tokens_details?.thinking_tokens ?? null,
      cached: u.cache_read_input_tokens ?? null,
      cacheWrite: u.cache_creation_input_tokens ?? null,
      total,
    },
    price_count: calculateCost({
      model: res.model ?? requestedModel,
      inputTokens:
        (u.input_tokens ?? 0) +
        (u.cache_read_input_tokens ?? 0) +
        (u.cache_creation_input_tokens ?? 0),
      outputTokens: u.output_tokens ?? 0,
      cachedTokens: u.cache_read_input_tokens ?? 0,
      cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    }),
    outputTypes: [...new Set(texts.map(b => b.type))],
    output: texts.map(b => ({ type: "text", value: b.text })),
    searchQueries: blocks
      .filter(b => b.type === "server_tool_use" && b.name === "web_search")
      .map(b => b.input?.query),
    sources: [...new Map(links.map(l => [l.url, l])).values()],
    toolCalls: blocks.filter(b => b.type === "tool_use")
      .map(b => ({ name: b.name, args: b.input })),
    stepTypes: blocks.map(b => b.type),
  };

  const claudeSearches = u.server_tool_use?.web_search_requests ?? 0;

  log.search_count = calculateSearchCost({
    model: log.model,
    searchQueries: claudeSearches,
    groundedPrompts: claudeSearches > 0 ? 1 : 0,
  });
  log.total_cost = totalCost(log.price_count, log.search_count, claudeSearches);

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