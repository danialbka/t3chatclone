import { NextRequest } from "next/server";

type Role = "system" | "user" | "assistant";
type ChatMessage = { role: Role; content: string };

export const runtime = "nodejs";

function streamText(text: string, opts?: { chunkMs?: number; chunkSize?: number }) {
  const chunkMs = opts?.chunkMs ?? 15;
  const chunkSize = opts?.chunkSize ?? 8;
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    start(controller) {
      let i = 0;
      const timer = setInterval(() => {
        if (i >= text.length) {
          clearInterval(timer);
          controller.close();
          return;
        }
        const next = text.slice(i, i + chunkSize);
        i += chunkSize;
        controller.enqueue(encoder.encode(next));
      }, chunkMs);
    },
  });
}

function openAIStreamToTextStream(upstream: ReadableStream<Uint8Array>) {
  const reader = upstream.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (!data) continue;
            if (data === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const json = JSON.parse(data) as any;
              const delta = json?.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length) {
                controller.enqueue(encoder.encode(delta));
              }
            } catch {
              // ignore malformed lines
            }
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as
    | { messages?: ChatMessage[]; model?: string }
    | null;

  const messages = Array.isArray(body?.messages) ? body!.messages : [];
  const requestedModel = typeof body?.model === "string" ? body.model : undefined;

  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com").replace(/\/$/, "");
  const model = requestedModel ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini";

  if (!messages.length) {
    return new Response("Missing messages.", { status: 400 });
  }

  if (!apiKey) {
    const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const demo = `You didn't set OPENAI_API_KEY, so this is a local demo response.\n\nYou said: ${lastUser}\n`;
    return new Response(streamText(demo), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  const upstream = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      stream: true,
      messages,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "Upstream error.");
    return new Response(errText, { status: 502 });
  }

  return new Response(openAIStreamToTextStream(upstream.body), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

