export const FREE_MODEL_LIMITS = {
    "gemini-3.8-flash": {
        freeTier: true,
        rpm: 5,
        tpm: 250000,
        rpd: 20,
        type: "text",
        notes: "Free tier"
    },

    "gemini-3.6-flash": {
        freeTier: true,
        rpm: 5,
        tpm: 250000,
        rpd: 20,
        type: "text",
        notes: "Free tier"
    },

    "gemini-3.5-flash-lite": {
        freeTier: true,
        rpm: 15,
        tpm: 250000,
        rpd: 500,
        type: "text",
        notes: "Free tier"
    },

    "gemini-3.5-flash": {
        freeTier: true,
        rpm: null,
        tpm: null,
        rpd: null,
        type: "text",
        notes: "Free tier availability and limits need confirmation"
    },
    "gemini-3.1-flash-lite": {
        freeTier: true,
        rpm: 15,
        tpm: 250000,
        rpd: 500,
        type: "text",
        notes: "Free tier"
    },

    "gemini-4-live": {
        freeTier: true,
        rpm: null,
        tpm: 65000,
        rpd: null,
        type: "audio",
        notes: "RPM and RPD not set in published limits"
    }
};