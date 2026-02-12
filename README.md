# t3chat (t3.chat clone)

This is a **local UI clone** inspired by `t3.chat`.

It includes:
- A chat UI with a sidebar + threads stored in **localStorage**
- A `/api/chat` route that streams plain text
- An optional OpenAI-compatible backend (set env vars)
- A captured reference snapshot at `/t3chat-static`

## Run

```bash
cd /root/projects/t3chat
npm run dev
```

Open:
- `http://localhost:3000` (the clone)
- `http://localhost:3000/t3chat-static` (the captured snapshot reference)

## Environment variables (optional)

Create `.env.local`:

```bash
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com
```

- **OPENAI_API_KEY**: if unset, the app streams a local demo response instead
- **OPENAI_MODEL**: defaults to `gpt-4o-mini`
- **OPENAI_BASE_URL**: defaults to `https://api.openai.com`

## Notes

- The snapshot under `public/t3chat-static/` was generated via the `websitescraper` tool.
