import { MODEL_PRICES } from "../models/gemini.js";

// Calculate token cost
function calculateCost({
  model,
  inputTokens = 0, // total input, including cache reads and writes
  outputTokens = 0,
  cachedTokens = 0,
  cacheWriteTokens = 0,
}) {
  const price = MODEL_PRICES[model];

  if (!price) {
    return { available: false, message: "Model pricing not configured" };
  }

  const normalInput = Math.max(0, inputTokens - cachedTokens - cacheWriteTokens);
  const inputCost = (normalInput / 1_000_000) * price.inputPerMillion;
  const cachedCost = (cachedTokens / 1_000_000) * price.cachedInputPerMillion;
  const cacheWriteCost =
    (cacheWriteTokens / 1_000_000) *
    (price.cacheWritePerMillion ?? price.inputPerMillion);
  const outputCost = (outputTokens / 1_000_000) * price.outputPerMillion;
  const totalCost = inputCost + cachedCost + cacheWriteCost + outputCost;

  return {
    available: true,
    currency: "USD",
    inputCost: `$${inputCost.toFixed(8)}`,
    cachedCost: `$${cachedCost.toFixed(8)}`,
    cacheWriteCost: `$${cacheWriteCost.toFixed(8)}`,
    outputCost: `$${outputCost.toFixed(8)}`,
    totalCost: `$${totalCost.toFixed(8)}`,
    totalCostValue: totalCost,
  };
}

// Calculate Google Search cost
function calculateSearchCost({
  model,
  searchQueries = 0,
  groundedPrompts = 0
}) {
  const price = MODEL_PRICES[model];

  if (!price || price.searchPer1000 == null) {
    return {
      available: false,
      message: "Search pricing not configured"
    };
  }

  const count =
    price.searchBillingUnit === "search_query"
      ? searchQueries
      : groundedPrompts;

  const searchCost = (count / 1000) * price.searchPer1000;

  return {
    available: true,
    currency: "USD",
    billingUnit: price.searchBillingUnit,
    searchQueries,
    groundedPrompts,
    billableCount: count,
    searchCost: `$${searchCost.toFixed(8)}`
  };
}


export {
  calculateCost,
  calculateSearchCost
};
