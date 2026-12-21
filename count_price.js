const MODEL_PRICES = {
  "gemini-2.5-flash": {
    inputPerMillion: 0.30,
    outputPerMillion: 2.50,
    cachedInputPerMillion: 0.03
  },

  "gemini-2.5-flash-lite": {
    inputPerMillion: 0.10,
    outputPerMillion: 0.40,
    cachedInputPerMillion: 0.01
  },

  "gemini-3.5-flash-lite": {
    inputPerMillion: 0.30,
    outputPerMillion: 2.50,
    cachedInputPerMillion: 0.03
  }
};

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

  // Cached tokens are priced separately.
  const normalInputTokens = Math.max(0, inputTokens - cachedTokens);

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