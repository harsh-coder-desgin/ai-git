# AI Git Project

AI Git saves all your AI logs and shows them like a Git history.

## Features

- Logs AI requests and responses
- Saves logs as JSON, so they are easy to read, search and reuse

## Usage

Import `logAI` and call it after you get a response from your AI model.

```javascript
const { logAI } = require("./logs"); // path to your logs file

async function askAI(query) {
  // `ai` is your Gemini client from @google/genai
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: query,
  });

  await logAI(response, {
    type: "generate_content",
    model: "gemini-3.5-flash",
    name: "aitodo",
    user_input: query,
    mode: "paid",
  });

  return response.text;
}
```

Logs are saved in the `ai-logs` folder. You don't need to create it yourself.

## Options

| Field | Required | Description |
| --- | --- | --- |
| `type` | Yes | Kind of request, such as `generate_content` |
| `model` | Yes | Model you called |
| `name` | Yes | Name of your app or feature |
| `user_input` | Yes | The user's query |
| `mode` | Yes | Your plan, such as `paid` |
| `systemprompt` | No | System prompt sent to the model |
| `input` | No | Full input sent to the model |

## Important Points

Logs can contain user data and prompts. Add the folder to `.gitignore` unless you want to commit them:

```
ailogs/
```