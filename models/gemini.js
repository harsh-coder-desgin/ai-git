
export const MODEL_PRICES = {
  // Gemini 3 Flash models

  "gemini-3.8-flash": {
    inputPerMillion: 0.75,
    outputPerMillion: 3.75,
    cachedInputPerMillion: 0.075
  },

  "gemini-3.7-flash": {
    inputPerMillion: 0.75,
    outputPerMillion: 3.75,
    cachedInputPerMillion: 0.075
  },

  "gemini-3.6-flash": {
    inputPerMillion: 0.75,
    outputPerMillion: 3.75,
    cachedInputPerMillion: 0.075
  },

  "gemini-3.5-flash": {
    inputPerMillion: 1.50,
    outputPerMillion: 9.00,
    cachedInputPerMillion: 0.15
  },

  "gemini-3.5-flash-lite": {
    inputPerMillion: 0.30,
    outputPerMillion: 2.50,
    cachedInputPerMillion: 0.03
  },

  "gemini-3.1-flash-lite": {
    inputPerMillion: 0.25,
    outputPerMillion: 1.50,
    cachedInputPerMillion: 0.025
  },

  // Gemini 3 Pro models

  "gemini-3.1-pro-preview": {
    inputPerMillion: 2.00,
    outputPerMillion: 12.00,
    cachedInputPerMillion: 0.20
  },

  "gemini-3-flash-preview": {
    inputPerMillion: 0.50,
    outputPerMillion: 3.00,
    cachedInputPerMillion: 0.05
  },

  // Gemini 4 models

  "gemini-4-neon": {
    inputPerMillion: 3.00,
    outputPerMillion: 15.00,
    cachedInputPerMillion: 0.15
  },

  "gemini-4-carbon": {
    inputPerMillion: 4.00,
    outputPerMillion: 20.00,
    cachedInputPerMillion: 0.20
  },

  "gemini-4-hydrogen": {
    inputPerMillion: 1.50,
    outputPerMillion: 7.50,
    cachedInputPerMillion: 0.075
  },

  "gemini-helium": {
    inputPerMillion: 1.50,
    outputPerMillion: 7.50,
    cachedInputPerMillion: 0.075
  },

  // Audio / TTS models
  // Token pricing not configured.
  // Audio billing needs separate handling.

  "gemini-3.8-flash-tts": {
    inputPerMillion: null,
    outputPerMillion: null,
    cachedInputPerMillion: null
  },

  "gemini-3.8-flash-lite-tts": {
    inputPerMillion: null,
    outputPerMillion: null,
    cachedInputPerMillion: null
  }
};
