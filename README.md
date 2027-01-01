# AI Git Project

AI Git saves all your AI logs and shows them like a Git history.

## Features

- Logs AI requests and responses
- Saves logs as JSON, so they are easy to read, search and reuse
- Shows your logs in the terminal, page by page

## Usage

Import `logAI` and call it after you get a response from your AI model.

```javascript
const { logAI } = require("./logs"); // path to your logs file

async function askAI(query) {
  const started = Date.now();

  // `ai` is your Gemini client from @google/genai
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: query,
    config: { systemInstruction: Todo_SYSTEM_PROMPT },
  });

  const duration = Date.now() - started; // milliseconds

  await logAI(response, "gemini", {
    name: "my-todo",
    system_prompt: Todo_SYSTEM_PROMPT,
    user_query: query,
    duration,
    // folderName: "new_todo_logs",
  });

  return response.text;
}
```

Logs are saved in the `ailogs` folder. You don't need to create it yourself.

## Arguments

`logAI(response, provider, options)`

| Argument | Description |
| --- | --- |
| `response` | Response returned by the AI model |
| `provider` | AI provider, such as `"gemini"` |
| `options` | Details about the request (below) |

| Option | Description |
| --- | --- |
| `name` | Name of your app or feature |
| `system_prompt` | System prompt sent to the model |
| `user_query` | The user's query |
| `duration` | Time the request took |
| `folderName` | Optional. Saves logs in a folder with this name instead |

## View Logs

```bash
node getLogs.js my-todo logs      # page 1
node getLogs.js my-todo logs 2    # page 2
```

`my-todo` is the folder name inside `ailogs`. If you set `folderName`, use that name instead.

## Important Points

Logs can contain user data and prompts. Add the folder to `.gitignore` unless you want to commit them:

```
ailogs/
```