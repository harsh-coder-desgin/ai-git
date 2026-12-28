import fs from "node:fs/promises";
import path from "node:path";

export async function saveAILog({
  log,
  name = "generate_content",
  folderName,
}) {
  const folder = folderName
    ? path.join(process.cwd(), folderName)
    : path.join(process.cwd(), "ailogs", name);

  await fs.mkdir(folder, { recursive: true });

  const logPath = path.join(folder, "logs.json");
  let logs = [];

  try {
    const data = await fs.readFile(logPath, "utf8");
    if (data.trim()) logs = JSON.parse(data);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  logs.push(log);
  await fs.writeFile(logPath, JSON.stringify(logs, null, 2), "utf8");

  return { logPath };
}