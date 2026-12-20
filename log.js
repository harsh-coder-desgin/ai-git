function logs(Ai_res = {}) {
    return {
        token: Ai_res.usageMetadata,
        model: Ai_res.modelVersion,
        response: Ai_res.text,
        functionCalls: Ai_res.functionCalls,
        searchResults: Ai_res.groundingMetadata,
        taskId: Ai_res.id,
        status: Ai_res.status,
        output: Ai_res.output_text,
        error: Ai_res.error
    };
}

export default logs;