"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Chat, Message } from "@/lib/types";
import Sidebar from "./Sidebar";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function loadChats(): Chat[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem("chats");
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveChats(chats: Chat[]) {
  localStorage.setItem("chats", JSON.stringify(chats));
}

async function parseSSEStream(
  response: Response,
  onContent: (content: string) => void
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let fullContent = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines = chunk.split("\n");

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6).trim();
      if (data === "[DONE]") continue;

      try {
        const parsed = JSON.parse(data);
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) {
          fullContent += delta;
          onContent(fullContent);
        }
      } catch {
        // skip malformed JSON chunks
      }
    }
  }

  return fullContent;
}

async function directApiCall(
  messages: { role: string; content: string }[],
  onContent: (content: string) => void
): Promise<string> {
  const apiKey =
    process.env.NEXT_PUBLIC_AGENTROUTER_API_KEY || "";
  const baseUrl =
    process.env.NEXT_PUBLIC_AGENTROUTER_BASE_URL || "https://agentrouter.org/v1";
  const model =
    process.env.NEXT_PUBLIC_AGENTROUTER_MODEL || "claude-opus-4-6";

  if (!apiKey) {
    throw new Error("API key not configured for direct calls");
  }

  // Try OpenAI-compatible endpoint
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, stream: true }),
  });

  if (!response.ok) {
    const text = await response.text();
    // Check if it's HTML (WAF block)
    if (text.includes("<!doctype") || text.includes("<html")) {
      throw new Error(
        "AgentRouter API is currently unavailable. Please try again later."
      );
    }
    throw new Error(`API error: ${response.status}`);
  }

  return parseSSEStream(response, onContent);
}

export default function ChatApp() {
  const [chats, setChats] = useState<Chat[]>(loadChats);
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    const loaded = loadChats();
    return loaded.length > 0 ? loaded[0].id : null;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const isInitialRender = useRef(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isInitialRender.current) {
      isInitialRender.current = false;
      return;
    }
    saveChats(chats);
  }, [chats]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [streamingContent, chats]);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;

  const handleNewChat = useCallback(() => {
    const newChat: Chat = {
      id: generateId(),
      title: "New chat",
      messages: [],
      createdAt: Date.now(),
    };
    setChats((prev) => [newChat, ...prev]);
    setActiveChatId(newChat.id);
  }, []);

  const handleSelectChat = useCallback((id: string) => {
    setActiveChatId(id);
  }, []);

  const handleDeleteChat = useCallback(
    (id: string) => {
      setChats((prev) => prev.filter((c) => c.id !== id));
      if (activeChatId === id) {
        setActiveChatId(null);
      }
    },
    [activeChatId]
  );

  const handleSend = useCallback(
    async (content: string) => {
      let chatId = activeChatId;
      const userMessage: Message = {
        id: generateId(),
        role: "user",
        content,
      };

      if (!chatId) {
        const newChat: Chat = {
          id: generateId(),
          title: content.slice(0, 40) + (content.length > 40 ? "..." : ""),
          messages: [userMessage],
          createdAt: Date.now(),
        };
        chatId = newChat.id;
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(chatId);
      } else {
        setChats((prev) =>
          prev.map((c) => {
            if (c.id !== chatId) return c;
            const updated = { ...c, messages: [...c.messages, userMessage] };
            if (c.messages.length === 0) {
              updated.title =
                content.slice(0, 40) + (content.length > 40 ? "..." : "");
            }
            return updated;
          })
        );
      }

      setIsLoading(true);
      setStreamingContent("");

      try {
        const currentChat = chats.find((c) => c.id === chatId);
        const allMessages = [
          ...(currentChat?.messages || []),
          userMessage,
        ].map((m) => ({
          role: m.role,
          content: m.content,
        }));

        let fullContent = "";

        // Try server-side proxy first
        let response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: allMessages }),
        });

        // If server proxy fails with firewall error, try direct browser call
        if (!response.ok) {
          let errorData: { error?: string } = {};
          try {
            errorData = await response.json();
          } catch {
            // ignore parse error
          }

          const isFirewallError =
            response.status === 502 ||
            (errorData.error && errorData.error.includes("firewall"));

          if (isFirewallError) {
            // Direct browser call to AgentRouter (bypasses server-side WAF)
            fullContent = await directApiCall(allMessages, setStreamingContent);
          } else {
            throw new Error(errorData.error || "Request failed");
          }
        } else {
          fullContent = await parseSSEStream(response, setStreamingContent);
        }

        const assistantMessage: Message = {
          id: generateId(),
          role: "assistant",
          content: fullContent,
        };

        const finalChatId = chatId;
        setChats((prev) =>
          prev.map((c) =>
            c.id === finalChatId
              ? { ...c, messages: [...c.messages, assistantMessage] }
              : c
          )
        );
      } catch (error) {
        const errMsg =
          error instanceof Error ? error.message : "Something went wrong";
        const errorMessage: Message = {
          id: generateId(),
          role: "assistant",
          content: `Error: ${errMsg}. Please try again.`,
        };
        const finalChatId = chatId;
        setChats((prev) =>
          prev.map((c) =>
            c.id === finalChatId
              ? { ...c, messages: [...c.messages, errorMessage] }
              : c
          )
        );
      } finally {
        setIsLoading(false);
        setStreamingContent("");
      }
    },
    [activeChatId, chats]
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        isOpen={sidebarOpen}
        onSelectChat={handleSelectChat}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <main className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center h-12 px-4 border-b border-input-border flex-shrink-0">
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="mr-3 p-1.5 rounded-lg hover:bg-input-bg text-text-secondary transition-colors"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <line x1="9" y1="3" x2="9" y2="21" />
              </svg>
            </button>
          )}
          <h1 className="text-sm font-medium text-text-primary truncate">
            {activeChat?.title || "AI Assistant"}
          </h1>
          <span className="ml-auto text-xs text-text-muted">
            claude-opus-4-6
          </span>
        </header>

        <div className="flex-1 overflow-y-auto">
          {!activeChat || activeChat.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center px-4">
              <div className="w-16 h-16 rounded-full bg-purple-600 flex items-center justify-center mb-6">
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="white"
                  strokeWidth="1.5"
                >
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </div>
              <h2 className="text-2xl font-semibold text-text-primary mb-2">
                How can I help you today?
              </h2>
              <p className="text-text-muted text-sm max-w-md text-center">
                Start a conversation with AI Assistant powered by Claude Opus
                via AgentRouter.
              </p>
            </div>
          ) : (
            <div className="pb-4">
              {activeChat.messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} />
              ))}
              {isLoading && streamingContent && (
                <ChatMessage
                  message={{
                    id: "streaming",
                    role: "assistant",
                    content: streamingContent,
                  }}
                  isStreaming
                />
              )}
              {isLoading && !streamingContent && (
                <div className="py-4 px-4 md:px-0">
                  <div className="max-w-3xl mx-auto flex gap-4">
                    <div className="w-7 h-7 rounded-full bg-purple-600 flex items-center justify-center flex-shrink-0 text-xs font-semibold text-white">
                      AI
                    </div>
                    <div className="flex items-center gap-1 pt-1">
                      <div className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:0ms]" />
                      <div className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:150ms]" />
                      <div className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <ChatInput onSend={handleSend} isLoading={isLoading} />
      </main>
    </div>
  );
}
