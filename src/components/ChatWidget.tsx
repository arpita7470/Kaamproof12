import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const STARTER_PROMPTS = [
  'KaamProof kaise kaam karta hai?',
  'Before & After proof upload kaise karein?',
  'How do escrow payouts work?',
  'Explain solar panels simply in Hinglish',
];

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    const isBullet = /^[-*•]\s+/.test(trimmed);
    const content = isBullet ? trimmed.replace(/^[-*•]\s+/, '') : line;

    // Safely render **bold** spans without raw HTML injection
    const parts = content.split(/(\*\*[^*]+\*\*)/g).map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={pIdx} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={pIdx}>{part}</React.Fragment>;
    });

    if (trimmed === '') {
      return <div key={lineIdx} className="h-2" />;
    }

    if (isBullet) {
      return (
        <div key={lineIdx} className="flex items-start gap-2 pl-1">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#eb6a48]" aria-hidden="true" />
          <span className="leading-relaxed">{parts}</span>
        </div>
      );
    }

    return (
      <p key={lineIdx} className="leading-relaxed">
        {parts}
      </p>
    );
  });
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! Main KaamProof Assistant hoon. Aap koi bhi sawaal pooch sakte hain — KaamProof booking/proof/payment ke baare mein ya koi bhi general question. Bataiye, main kaise madad karoon?',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(timer);
    }
  }, [open, messages, loading]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages.filter((m) => !m.isError), userMsg];
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => m.id !== 'welcome')
            .slice(-14)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const isJson = (res.headers.get('content-type') || '').includes('application/json');
      if (!isJson && (res.status === 404 || res.status === 405 || res.status === 200)) {
        throw new Error(
          'AI Chatbot route (/api/chat) abhi live nahi hai. Latest code GitHub par push karke Vercel mein Redeploy karein aur Settings > Environment Variables mein GEMINI_API_KEY add karein.',
        );
      }
      if (!isJson && res.status === 504) {
        throw new Error('Server response timed out. Kripya chhota sawaal poochkar phir se try karein.');
      }

      const data = (isJson ? await res.json().catch(() => ({})) : {}) as {
        reply?: string;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || `Could not get a response (${res.status}). Please try again.`);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
        },
      ]);
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const errText = isAbort
        ? 'Response took too long. Kripya ek baar phir try karein.'
        : err instanceof Error
          ? err.message
          : 'Network error. Please try asking again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: errText,
          isError: true,
        },
      ]);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleClear = () => {
    if (loading) return;
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: 'Chat cleared! Koi bhi naya sawaal poochiye.',
      },
    ]);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 no-print">
      {open ? (
        <div
          role="dialog"
          aria-label="KaamProof AI Chatbot"
          className="w-[calc(100vw-2.5rem)] sm:w-[390px] h-[520px] max-h-[calc(100vh-4rem)] bg-[#fdfbf7] border border-[#14261e] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#14261e] text-white px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 bg-[#eb6a48] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="font-serif-display text-base font-bold leading-tight truncate">
                  KaamProof Assistant
                </div>
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#b4d6cd] truncate">
                  Ask anything · Hindi / Hinglish / English
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleClear}
                title="Clear chat"
                aria-label="Clear chat"
                className="p-1.5 text-[#b4d6cd] hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
                className="p-1.5 text-[#b4d6cd] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#f7f4ee]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 text-[13px] space-y-1 ${
                      isUser
                        ? 'bg-[#14261e] text-white'
                        : msg.isError
                          ? 'bg-red-50 border border-red-200 text-red-900'
                          : 'bg-[#fdfbf7] border border-[#e5e0d5] text-[#14261e]'
                    }`}
                  >
                    {msg.isError && (
                      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-red-700 font-semibold">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Could not reply</span>
                      </div>
                    )}
                    <div className="space-y-1 break-words">
                      {isUser ? msg.text : renderFormattedText(msg.text)}
                    </div>
                  </div>
                </div>
              );
            })}

            {messages.length === 1 && !loading && (
              <div className="pt-2 space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5c665f]">
                  Quick questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-left text-xs px-2.5 py-1.5 bg-[#fdfbf7] border border-[#ddd7ca] hover:border-[#eb6a48] hover:text-[#14261e] text-[#49554d] transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 bg-[#fdfbf7] border border-[#e5e0d5] text-xs text-[#5c665f] flex items-center gap-2">
                  <span className="inline-flex gap-1" aria-hidden="true">
                    <span className="w-1.5 h-1.5 bg-[#eb6a48] animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-1.5 h-1.5 bg-[#115e4d] animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-1.5 h-1.5 bg-[#14261e] animate-bounce" />
                  </span>
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#fdfbf7] border-t border-[#e5e0d5] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Koi bhi question poochiye..."
              disabled={loading}
              className="flex-1 min-w-0 px-3 py-2.5 text-sm bg-white border border-[#ddd7ca] focus:border-[#14261e] focus:outline-none text-[#14261e] placeholder:text-[#8b877d]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="px-3.5 py-2.5 bg-[#eb6a48] hover:bg-[#d95836] disabled:opacity-50 text-white font-mono text-xs uppercase tracking-wider font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open KaamProof AI Assistant"
          className="group flex items-center gap-2.5 px-4 py-3 bg-[#14261e] hover:bg-[#1f3b2e] text-white border border-[#14261e] shadow-xl transition-all cursor-pointer"
        >
          <span className="w-7 h-7 bg-[#eb6a48] flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4 text-white" />
          </span>
          <span className="text-left leading-tight">
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#b4d6cd]">
              AI Chatbot
            </span>
            <span className="block text-xs font-semibold text-white">Ask Anything</span>
          </span>
        </button>
      )}
    </div>
  );
}
