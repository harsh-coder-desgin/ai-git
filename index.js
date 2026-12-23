import fs from "fs"
import path from "path"

const BASE_DIR = path.join(process.cwd(), ".ai-git");

const defaultFiles = {
  "ai-res.json": {
    success: true,
    type: "commit",
    data: {
      title: "feat: add initial project setup",
      description: "Create the .ai-git folder with default config and demo response.",
      changes: [
        { file: "index.js", status: "added" },
      ],
      suggestions: ["Add your API key to an environment variable, not to this folder."],
    },
    createdAt: new Date().toISOString(),
  },
};

function init() {
  fs.mkdirSync(BASE_DIR, { recursive: true });

  const filePath = path.join(BASE_DIR, "ai-res.json");
  const content = JSON.stringify(defaultFiles["ai-res.json"], null, 2) + "\n";

  try {
    fs.writeFileSync(filePath, content, { flag: "wx" });
    console.log(`Created: ${path.relative(process.cwd(), filePath)}`);
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    console.log(`Skipped (already exists): ${path.relative(process.cwd(), filePath)}`);
  }
}

try {
  init();
} catch (err) {
  console.error("Setup failed:", err.message);
  process.exit(1);
}