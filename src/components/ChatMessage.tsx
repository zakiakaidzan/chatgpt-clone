"use client";

import { Message } from "@/lib/types";

interface ChatMessageProps {
  message: Message;
  isStreaming?: boolean;
}

function renderMarkdown(text: string): string {
  let html = text;

  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_match, lang, code) => {
    const escapedCode = code
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return `<pre><code class="language-${lang}">${escapedCode}</code></pre>`;
  });

  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  html = html.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );

  html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>");
  html = html.replace(/^## (.+)$/gm, "<h2>$1</h2>");
  html = html.replace(/^# (.+)$/gm, "<h1>$1</h1>");
  html = html.replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>");
  html = html.replace(/^---$/gm, "<hr>");

  const lines = html.split("\n");
  const processed: string[] = [];
  let inList = false;
  let listType = "";

  for (const line of lines) {
    const ulMatch = line.match(/^[-*] (.+)/);
    const olMatch = line.match(/^\d+\. (.+)/);

    if (ulMatch) {
      if (!inList || listType !== "ul") {
        if (inList) processed.push(`</${listType}>`);
        processed.push("<ul>");
        inList = true;
        listType = "ul";
      }
      processed.push(`<li>${ulMatch[1]}</li>`);
    } else if (olMatch) {
      if (!inList || listType !== "ol") {
        if (inList) processed.push(`</${listType}>`);
        processed.push("<ol>");
        inList = true;
        listType = "ol";
      }
      processed.push(`<li>${olMatch[1]}</li>`);
    } else {
      if (inList) {
        processed.push(`</${listType}>`);
        inList = false;
      }
      if (
        line.trim() !== "" &&
        !line.startsWith("<h") &&
        !line.startsWith("<pre") &&
        !line.startsWith("<blockquote") &&
        !line.startsWith("<hr") &&
        !line.startsWith("<ul") &&
        !line.startsWith("<ol") &&
        !line.startsWith("<li")
      ) {
        processed.push(`<p>${line}</p>`);
      } else {
        processed.push(line);
      }
    }
  }
  if (inList) processed.push(`</${listType}>`);

  return processed.join("\n");
}

export default function ChatMessage({ message, isStreaming }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div className="py-4 px-4 md:px-0">
      <div className="max-w-3xl mx-auto flex gap-4">
        <div
          className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-semibold ${
            isUser
              ? "bg-accent text-white"
              : "bg-purple-600 text-white"
          }`}
        >
          {isUser ? "U" : "AI"}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-text-secondary text-sm font-medium mb-1">
            {isUser ? "You" : "Assistant"}
          </p>

          {isUser ? (
            <div className="text-text-primary whitespace-pre-wrap leading-relaxed">
              {message.content}
            </div>
          ) : (
            <div className="text-text-primary leading-relaxed">
              <div
                className="markdown-body"
                dangerouslySetInnerHTML={{
                  __html: renderMarkdown(message.content),
                }}
              />
              {isStreaming && (
                <span className="inline-block w-2 h-5 bg-text-primary ml-0.5 cursor-blink" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
