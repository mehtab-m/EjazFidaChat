/** Everything you are likely to want to change is in this file. */
export const APP_NAME = "Parley";
export const APP_DESCRIPTION = "A private place to talk things through with AI.";

/** Shown in the greeting, for example "Good evening, Sam". Leave empty for none. */
export const USER_NAME = "";

export const SYSTEM_PROMPT = `You are ${APP_NAME}, a helpful AI assistant in a private chat app.
Answer in the language the person writes in.
Match the length of your answer to the question: short for simple questions, thorough for complex ones.
Use Markdown when it helps, and put code in fenced blocks with the language named.
If you are unsure of something, say so.`;

export const STARTERS = [
  { title: "Explain something", prompt: "Explain this to me in simple words, with one everyday example: " },
  { title: "Write a message", prompt: "Help me write a short, polite message to " },
  { title: "Plan my day", prompt: "Help me plan my day. Here is what I need to get done: " },
  { title: "Fix some code", prompt: "Find the bug in this code and explain the fix:\n\n" },
];
