import logAI from "./log.js"

async function main() {
  const query = "Make my todo list for today";

  // Dummy response
  const response = {
    candidates: [{ content: { role: "model", parts: [{ text: "1. Buy milk\n2. Finish report" }] } }],
  };

  await logAI(response, {
    type: "generate_content",
    model: "gemini-3.5-flash",
    name: "aitodo",
    user_input: query,
    mode: "paid",
  });

  console.log("File was created in the ailogs folder and in ther folder 'aitodo' name there file was created");
}

main().catch((err) => console.error("Logging failed:", err.message));