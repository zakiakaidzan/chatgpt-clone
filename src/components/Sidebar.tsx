"use client";

import { Chat } from "@/lib/types";

interface SidebarProps {
  chats: Chat[];
  activeChatId: string | null;
  isOpen: boolean;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
  onToggle: () => void;
}

export default function Sidebar({
  chats,
  activeChatId,
  isOpen,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onToggle,
}: SidebarProps) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={onToggle}
        />
      )}
      <aside
        className={`fixed md:relative z-30 h-full bg-sidebar flex flex-col transition-all duration-300 ${
          isOpen ? "w-64 translate-x-0" : "w-0 -translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex items-center justify-between p-3 border-b border-input-border min-w-64">
          <button
            onClick={onNewChat}
            className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg border border-input-border text-text-primary hover:bg-sidebar-hover transition-colors text-sm"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            New chat
          </button>
          <button
            onClick={onToggle}
            className="ml-2 p-2 rounded-lg hover:bg-sidebar-hover text-text-secondary transition-colors"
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
        </div>

        <nav className="flex-1 overflow-y-auto p-2 min-w-64">
          {chats.length === 0 && (
            <p className="text-text-muted text-sm px-3 py-4 text-center">
              No conversations yet
            </p>
          )}
          {chats.map((chat) => (
            <div
              key={chat.id}
              className={`group flex items-center rounded-lg mb-0.5 cursor-pointer transition-colors ${
                activeChatId === chat.id
                  ? "bg-sidebar-hover"
                  : "hover:bg-sidebar-hover"
              }`}
            >
              <button
                onClick={() => onSelectChat(chat.id)}
                className="flex-1 text-left px-3 py-2 text-sm text-text-primary truncate"
              >
                {chat.title}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteChat(chat.id);
                }}
                className="hidden group-hover:flex items-center justify-center w-7 h-7 mr-1 rounded text-text-muted hover:text-red-400 transition-colors"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-input-border min-w-64">
          <p className="text-text-muted text-xs text-center">
            Powered by AgentRouter
          </p>
        </div>
      </aside>
    </>
  );
}
