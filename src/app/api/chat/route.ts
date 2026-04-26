export async function POST(request: Request) {
  const { messages } = await request.json();

  const apiKey = process.env.AGENTROUTER_API_KEY;
  const baseUrl =
    process.env.AGENTROUTER_BASE_URL || "https://agentrouter.org/v1";
  const model = process.env.AGENTROUTER_MODEL || "claude-opus-4-6";

  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "API key not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // Try OpenAI-compatible chat completions endpoint first
  let response = await fetchWithHeaders(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, stream: true }),
  });

  // Check if response is HTML (WAF/firewall block) instead of SSE
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("text/html") || (!response.ok && !contentType.includes("json"))) {
    // Try Anthropic Messages API format as fallback
    const anthropicBaseUrl = baseUrl.replace(/\/v1$/, "");
    response = await fetchWithHeaders(`${anthropicBaseUrl}/v1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        messages,
        stream: true,
      }),
    });

    const fallbackContentType = response.headers.get("content-type") || "";
    if (fallbackContentType.includes("text/html")) {
      return new Response(
        JSON.stringify({
          error: "AgentRouter API is blocked by firewall. The API may be temporarily unavailable or blocking server-side requests.",
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!response.ok) {
      const errorText = await response.text();
      return new Response(
        JSON.stringify({ error: `API error: ${response.status}`, details: errorText }),
        { status: response.status, headers: { "Content-Type": "application/json" } }
      );
    }

    // Anthropic streaming format - convert to OpenAI-compatible SSE
    return convertAnthropicStream(response);
  }

  if (!response.ok) {
    const errorText = await response.text();
    return new Response(
      JSON.stringify({
        error: `API error: ${response.status}`,
        details: errorText,
      }),
      { status: response.status, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(response.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

async function fetchWithHeaders(url: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("User-Agent", "ChatGPT-Clone/1.0");
  headers.set("Accept", "text/event-stream, application/json");
  return fetch(url, { ...init, headers });
}

function convertAnthropicStream(response: Response): Response {
  const reader = response.body?.getReader();
  if (!reader) {
    return new Response(
      JSON.stringify({ error: "No response body" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
        return;
      }

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split("\n");

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6).trim();
        if (!data) continue;

        try {
          const parsed = JSON.parse(data);
          if (parsed.type === "content_block_delta" && parsed.delta?.text) {
            const openAIChunk = {
              choices: [{ delta: { content: parsed.delta.text } }],
            };
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(openAIChunk)}\n\n`)
            );
          }
        } catch {
          // skip malformed chunks
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
