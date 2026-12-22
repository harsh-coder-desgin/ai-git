const MODEL_PRICES = {
  // Gemini 2.5
  "gemini-2.5-flash": {
    inputPerMillion: 0.30,
    outputPerMillion: 2.50,
    cachedInputPerMillion: 0.03,
    searchPer1000: 35,
    searchBillingUnit: "grounded_prompt"
  },

  "gemini-2.5-flash-lite": {
    inputPerMillion: 0.10,
    outputPerMillion: 0.40,
    cachedInputPerMillion: 0.01,
    searchPer1000: 35,
    searchBillingUnit: "grounded_prompt"
  },

  // Gemini 3.5
  "gemini-3.5-flash-lite": {
    inputPerMillion: 0.30,
    outputPerMillion: 2.50,
    cachedInputPerMillion: 0.03,
    searchPer1000: 14,
    searchBillingUnit: "search_query"
  },

  // Gemini 3.1
  "gemini-3.1-flash-lite": {
    inputPerMillion: 0.25,
    outputPerMillion: 1.50,
    cachedInputPerMillion: 0.025,
    searchPer1000: 14,
    searchBillingUnit: "search_query"
  },

  // Gemini 3
  "gemini-3-flash-preview": {
    inputPerMillion: 0.50,
    outputPerMillion: 3.00,
    cachedInputPerMillion: 0.05,
    searchPer1000: 14,
    searchBillingUnit: "search_query"
  }
};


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
    (normalInputTokens / 1_000_000) *
    price.inputPerMillion;

  const cachedCost =
    (cachedTokens / 1_000_000) *
    price.cachedInputPerMillion;

  const outputCost =
    (outputTokens / 1_000_000) *
    price.outputPerMillion;

  return {
    available: true,
    currency: "USD",
    inputCost,
    cachedCost,
    outputCost,
    totalCost: inputCost + cachedCost + outputCost
  };
}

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
