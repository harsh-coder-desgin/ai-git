import { FREE_MODEL_LIMITS } from "../models/free_gemini.js";

function calculateFreeLimit({
  model,
  inputTokens = 0,
  outputTokens = 0,
  cachedTokens = 0
}) {
  const limits = FREE_MODEL_LIMITS[model];

  if (!limits || !limits.freeTier) {
    return {
      available: false,
      message: "Free-tier limits not configured"
    };
  }

  const totalInputTokens = Math.max(0, inputTokens);
  const totalOutputTokens = Math.max(0, outputTokens);
  const totalCachedTokens = Math.max(
    0,
    Math.min(cachedTokens, totalInputTokens)
  );

  return {
    available: true,
    mode: "free",
    model,

    tokens: {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      cachedTokens: totalCachedTokens,
      totalTokens: totalInputTokens + totalOutputTokens
    },

    limits: {
      rpm: limits.rpm,
      tpm: limits.tpm,
      rpd: limits.rpd
    },

    quota: {
      inputTokensPerMinute: totalInputTokens,
      requestsPerMinute: 1,
      requestsPerDay: 1
    },

    cost: 0,
    currency: "USD"
  };
}

function calculateFreeSearchLimit({
  model,
  searchQueries = 0,
  groundedPrompts = 0
}) {
  return {
    available: true,
    model,
    searchUsage: {
      searchQueries,
      groundedPrompts
    },
    cost: 0,
    currency: "USD"
  };
}

export {
  calculateFreeLimit,
  calculateFreeSearchLimit
};