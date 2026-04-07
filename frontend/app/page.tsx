"use client";

import { useEffect, useState, useRef } from "react";

interface Message {
  id: string;
  type: "chat" | "private" | "system" | "users";
  from: string;
  to: string;
  content: string;
  time: string;
}

export default function Home() {
  const [nickname, setNickname] = useState<string>("");
  const [hasAlias, setHasAlias] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<string>("all");
  const [inputValue, setInputValue] = useState("");
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [status, setStatus] = useState<"connected" | "disconnected" | "connecting">("disconnected");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (hasAlias && nickname) {
      const socket = new WebSocket(`ws://localhost:8080/ws?nickname=${encodeURIComponent(nickname)}`);

      socket.onopen = () => {
        setWs(socket);
        setStatus("connected");
      };

      socket.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (msg.type === "users") {
          setOnlineUsers(msg.users || []);
          return;
        }

        const msgObj: Message = {
          id: Math.random().toString(36).substr(2, 9),
          type: msg.type,
          from: msg.from,
          to: msg.to,
          content: msg.content,
          time: now,
        };

        setMessages((prev) => [...prev, msgObj]);
      };

      socket.onclose = () => {
        setStatus("disconnected");
        setMessages((prev) => [
          ...prev,
          {
            id: "dc-" + Date.now(),
            type: "system",
            from: "system",
            to: "all",
            content: "Disconnected. 😞",
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      };

      return () => {
        socket.close();
      };
    }
  }, [hasAlias, nickname]);

  const sendMessage = () => {
    if (ws && inputValue.trim()) {
      const payload = {
        type: selectedRecipient === "all" ? "chat" : "private",
        to: selectedRecipient,
        content: inputValue,
      };
      ws.send(JSON.stringify(payload));
      setInputValue("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      sendMessage();
    }
  };

  if (!hasAlias) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-zinc-50 font-sans p-6">
        <div className="w-full max-w-md p-8 bg-white border border-zinc-200 rounded-3xl shadow-2xl flex flex-col items-center gap-8 transition-all hover:scale-[1.01]">
          <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center text-4xl shadow-lg shadow-blue-200">
            💬
          </div>
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Welcome to Chatroom</h1>
            <p className="text-zinc-500">Pick a nickname to start chatting with the world</p>
          </div>
          <div className="w-full space-y-4">
            <input
              autoFocus
              type="text"
              placeholder="e.g. PixelPioneer"
              className="w-full h-14 px-6 rounded-2xl border-2 border-zinc-100 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-lg font-medium"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && nickname && setHasAlias(true)}
            />
            <button
              disabled={!nickname}
              onClick={() => setHasAlias(true)}
              className="w-full h-14 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-200 text-white font-bold rounded-2xl shadow-lg shadow-blue-600/30 transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              Start Chatting
              <span className="text-xl">→</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-zinc-50 font-sans overflow-hidden p-0 sm:p-4 gap-4">
      {/* Sidebar - Online Users */}
      <aside className="hidden md:flex flex-col w-72 bg-white border border-zinc-100 rounded-[2rem] shadow-xl overflow-hidden">
        <div className="p-8 border-b border-zinc-50">
          <h2 className="text-xl font-bold text-zinc-900">Messages</h2>
          <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mt-1">Online Now — {onlineUsers.length}</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <button
            onClick={() => setSelectedRecipient("all")}
            className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all ${selectedRecipient === "all" ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100" : "hover:bg-zinc-50 text-zinc-600"
              }`}
          >
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white text-lg shadow-lg shadow-blue-100 font-bold">
              #
            </div>
            <div className="text-left">
              <p className="font-bold">Public Room</p>
              <p className="text-[10px] uppercase tracking-tighter opacity-70">Broadcast to all</p>
            </div>
          </button>

          <div className="pt-4 pb-2 px-4">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em]">Direct Messages</span>
          </div>

          {onlineUsers.filter(u => u !== nickname).map((user) => (
            <button
              key={user}
              onClick={() => setSelectedRecipient(user)}
              className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all ${selectedRecipient === user ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100" : "hover:bg-zinc-50 text-zinc-600"
                }`}
            >
              <div className="w-10 h-10 bg-zinc-100 rounded-xl flex items-center justify-center text-zinc-500 font-bold text-sm">
                {user.charAt(0).toUpperCase()}
              </div>
              <div className="text-left">
                <p className="font-bold">{user}</p>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                  <span className="text-[10px] font-medium opacity-70">Available</span>
                </div>
              </div>
            </button>
          ))}
          {onlineUsers.filter(u => u !== nickname).length === 0 && (
            <div className="p-8 text-center bg-zinc-50 rounded-3xl border border-dashed border-zinc-200">
              <p className="text-sm text-zinc-400 font-medium italic">No other users online</p>
            </div>
          )}
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex flex-col flex-1 bg-white shadow-2xl sm:rounded-[2rem] border border-zinc-100 overflow-hidden relative">
        {/* Header */}
        <header className="px-8 py-6 border-b border-zinc-100 flex items-center justify-between bg-white/80 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-2xl shadow-lg shadow-blue-100">
              {selectedRecipient === "all" ? "😄" : "👤"}
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-900">
                {selectedRecipient === "all" ? "Global Chat" : `Chat with ${selectedRecipient}`}
              </h2>
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${status === "connected" ? "bg-green-500" : "bg-red-500"}`}></span>
                <span className="text-sm font-medium text-zinc-500">{status === "connected" ? "Online" : "Disconnected"}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-3 bg-zinc-50 px-4 py-2 rounded-full border border-zinc-100 shadow-sm">
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shadow-sm">
                {nickname.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm font-bold text-zinc-700">{nickname}</span>
            </div>
          </div>
        </header>

        {/* Message Recipient Selector (Mobile) */}
        <div className="md:hidden flex overflow-x-auto p-4 gap-2 bg-zinc-50/50 border-b border-zinc-100 no-scrollbar">
          <button
            onClick={() => setSelectedRecipient("all")}
            className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold transition-all ${selectedRecipient === "all" ? "bg-blue-600 text-white shadow-lg shadow-blue-200" : "bg-white text-zinc-500 border border-zinc-200"
              }`}
          >
            Public Room
          </button>
          {onlineUsers.filter(u => u !== nickname).map(user => (
            <button
              key={user}
              onClick={() => setSelectedRecipient(user)}
              className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold transition-all ${selectedRecipient === user ? "bg-blue-600 text-white shadow-lg shadow-blue-200" : "bg-white text-zinc-500 border border-zinc-200"
                }`}
            >
              {user}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-8 space-y-6 scroll-smooth custom-scrollbar bg-[radial-gradient(#f1f1f1_1px,transparent_1px)] [background-size:20px_20px]">
          {messages
            .filter((msg) => {
              if (selectedRecipient === "all") {
                return msg.type === "system" || msg.type === "chat";
              } else {
                return msg.type === "private" && (
                  (msg.from === selectedRecipient && msg.to === nickname) ||
                  (msg.from === nickname && msg.to === selectedRecipient)
                );
              }
            })
            .map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.type === "system" ? "items-center" : msg.from === nickname ? "items-end" : "items-start"}`}
              >
                {msg.type === "system" ? (
                  <span className="bg-zinc-100/80 backdrop-blur-sm text-zinc-400 text-[9px] font-black py-1.5 px-4 rounded-full uppercase tracking-[0.2em] border border-zinc-100 shadow-sm">
                    {msg.content}
                  </span>
                ) : (
                  <div className={`flex flex-col group max-w-[85%] sm:max-w-[70%]`}>
                    <div className={`flex items-center gap-2 mb-1.5 ${msg.from === nickname ? "justify-end mr-3" : "ml-3"}`}>
                      {msg.from !== nickname && (
                        <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest leading-none">
                          {msg.from}
                        </span>
                      )}
                      {msg.type === "private" && (
                        <span className="text-[8px] font-black text-white bg-indigo-500 px-1.5 py-0.5 rounded-sm uppercase tracking-tighter leading-none shadow-sm ring-1 ring-indigo-200">
                          Private
                        </span>
                      )}
                    </div>

                    <div
                      className={`px-6 py-3.5 rounded-[1.75rem] transition-all relative ${msg.from === nickname
                        ? "bg-blue-600 rounded-tr-none text-white shadow-xl shadow-blue-600/20"
                        : msg.type === "private"
                          ? "bg-indigo-50 rounded-tl-none text-indigo-900 border border-indigo-100 shadow-lg shadow-indigo-100/30 ring-1 ring-white"
                          : "bg-white rounded-tl-none text-zinc-800 shadow-md border border-zinc-100 ring-1 ring-white"
                        }`}
                    >
                      <p className="text-[1.05rem] leading-relaxed font-semibold whitespace-pre-wrap">{msg.content}</p>
                      {msg.type === "private" && msg.from === nickname && (
                        <div className="absolute -left-12 top-1/2 -translate-y-1/2 text-[10px] font-black text-indigo-400 uppercase vertical-text tracking-widest opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                          to {msg.to}
                        </div>
                      )}
                    </div>
                    <span className={`text-[9px] font-black text-zinc-300 mt-1.5 tracking-tighter ${msg.from === nickname ? "text-right mr-4" : "ml-4"}`}>
                      {msg.time}
                    </span>
                  </div>
                )}
              </div>
            ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-6 bg-zinc-50/50 border-t border-zinc-100 backdrop-blur-md">
          <div className={`relative flex items-center gap-3 bg-white p-2.5 rounded-2xl shadow-xl transition-all border-2 ${selectedRecipient !== "all" ? "border-indigo-100 ring-4 ring-indigo-50" : "border-zinc-50"}`}>
            {selectedRecipient !== "all" && (
              <div className="flex items-center gap-2 pl-3 border-r border-zinc-100 pr-3">
                <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest whitespace-nowrap">To {selectedRecipient}</span>
                <button onClick={() => setSelectedRecipient("all")} className="text-zinc-300 hover:text-red-400">×</button>
              </div>
            )}
            <input
              autoFocus
              type="text"
              placeholder={selectedRecipient === "all" ? "Shout into the public room..." : `Send a secret message to ${selectedRecipient}...`}
              className="flex-1 h-12 px-4 outline-none text-zinc-800 placeholder:text-zinc-300 font-bold"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyPress}
            />
            <button
              onClick={sendMessage}
              className={`h-12 px-6 flex items-center justify-center gap-2 font-black uppercase text-[10px] tracking-[0.2em] rounded-xl shadow-lg transition-all active:scale-95 ${selectedRecipient === "all"
                ? "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20"
                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20"
                }`}
            >
              <span>Send</span>
              <SendIcon />
            </button>
          </div>
          <p className="text-center text-[9px] text-zinc-400 mt-4 font-black uppercase tracking-[0.3em] opacity-60">
            {selectedRecipient === "all" ? "Your message will be public" : `Only ${selectedRecipient} will see this`}
          </p>
        </div>
      </div>
    </div>
  );
}

function SendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2.01 21L23 12L2.01 3L2 10L17 12L2 14L2.01 21Z" fill="currentColor" />
    </svg>
  );
}
