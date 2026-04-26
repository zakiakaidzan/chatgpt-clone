"use client";

import dynamic from "next/dynamic";

const ChatApp = dynamic(() => import("@/components/ChatApp"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen items-center justify-center">
      <div className="animate-pulse text-gray-500">Loading...</div>
    </div>
  ),
});

export default function Home() {
  return <ChatApp />;
}
