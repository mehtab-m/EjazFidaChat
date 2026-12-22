# Parley

A private AI chat for one person. Built with Next.js, ready for Vercel. Chats are saved in the visitor's browser, so there is no database.

## Put it on Vercel

1. Upload this folder to a GitHub repository (`node_modules` and `.next` are skipped automatically), then choose **Add New > Project** in Vercel and import it. Or run `npx vercel --prod` in this folder.
2. In **Settings > Environment Variables**, add:

   | Name | Value |
   | --- | --- |
   | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY` | Your key. Add only one. |
   | `ACCESS_PIN` | The PIN your user types to get in. Use 8 or more characters. |
   | `AI_MODEL` | Optional. Replaces the default model. |

3. Redeploy. New variables only take effect after a redeploy.
4. Send your user the main project link (`your-project.vercel.app`), not a preview link.

Default models: `claude-opus-5-5`, `gpt-6.2-sol`, `gemini-3.8-flash`.

Without `ACCESS_PIN`, anyone with the link can chat and use your API credit.

## How chats are saved

Chats stay in the browser they were written in. They come back on the same device, in the same browser, at the same link. They are lost if browser data is cleared or a private window is closed.

## Files

With a Claude key, you can add images (JPG, PNG, GIF, WebP), PDFs and text or code files up to 4 MB each, 5 per message. Use the paperclip, drag them in, or paste an image. Files are stored in your Anthropic account and delete themselves after 30 days. File uploads don't work with OpenAI or Gemini keys.

## Run it on your computer

Copy `.env.example` to `.env.local`, fill in a key, then:

```
npm install
npm run dev
```

## Make it yours

The name, greeting, starter prompts and AI instructions are in `lib/config.ts`. Colours are at the top of `app/globals.css`.
