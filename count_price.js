import { MODEL_PRICES } from "./MODEL_PRICES.js";

// Calculate token cost
function calculateCost({
  model,
  inputTokens = 0,
  outputTokens = 0,
  cachedTokens = 0
}) {
  const price = MODEL_PRICES[model];

  if (!price) {
    return {
      available: false,
      message: "Model pricing not configured"
    };
  }

  const normalInputTokens = Math.max(
    0,
    inputTokens - cachedTokens
  );

  const inputCost =
    (normalInputTokens / 1_000_000) * price.inputPerMillion;

  const cachedCost =
    (cachedTokens / 1_000_000) * price.cachedInputPerMillion;

  const outputCost =
    (outputTokens / 1_000_000) * price.outputPerMillion;

  return {
    available: true,
    currency: "USD",
    inputCost,
    cachedCost,
    outputCost,
    totalCost: inputCost + cachedCost + outputCost
  };
}

export { calculateCost };

// Calculate Google Search cost
function calculateSearchCost({
  model,
  searchQueries = 0,
  groundedPrompts = 0
}) {
  const price = MODEL_PRICES[model];

  if (!price) {
    return {
      available: false,
      message: "Search pricing not configured"
    };
  }

  const count =
    price.searchBillingUnit === "search_query"
      ? searchQueries
      : groundedPrompts;

  const searchCost =
    (count / 1000) * price.searchPer1000;

  return {
    available: true,
    currency: "USD",
    billingUnit: price.searchBillingUnit,
    searchQueries,
    groundedPrompts,
    billableCount: count,
    searchCost
  };
}


export {
  calculateCost,
  calculateSearchCost
};
