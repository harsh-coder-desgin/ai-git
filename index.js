import { logAI } from "./logAI.js"

async function main() {
  const query = "Hi how are you today";

  // Dummy response
  const response = {
    candidates: [{ content: { role: "model", parts: [{ text: "I am fine" }] } }],
  };

  await logAI(response, {
    type: "generate_content",
    model: "gemini-3.5-flash",
    name: "test-log",
    user_input: query,
    mode: "paid",
  });

  console.log("File was created in the ailogs folder and in ther folder 'test-log' name there file was created");
}

main().catch((err) => console.error("Logging failed:", err.message));