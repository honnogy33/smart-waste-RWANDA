import { FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, Languages, MessageCircle, Send, Sparkles, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/store/useAppStore";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";
import { cn } from "@/lib/utils";

type AssistantLanguage = "auto" | "en" | "rw" | "fr" | "sw";
type ChatMessage = { role: "user" | "assistant"; content: string; mode?: "ai" | "guide" };

const suggestedQuestions: Record<AssistantLanguage, string[]> = {
  auto: ["How do I report waste?", "How do I create an account?", "What waste types can I report?", "How do I check my report status?", "How does USSD work?", "How can I recycle waste?"],
  en: ["How do I report waste?", "How do I create an account?", "What waste types can I report?", "How do I check my report status?", "How does USSD work?", "How can I recycle waste?"],
  rw: ["Natanga nte raporo y'imyanda?", "Niyandikisha nte?", "Ni iyihe myanda nemerewe gutanga?", "Ngenzura nte uko raporo yanjye ihagaze?", "USSD ikoreshwa ite?", "Nakongera nte gukoresha imyanda?"],
  fr: ["Comment signaler des déchets ?", "Comment créer un compte ?", "Quels déchets puis-je signaler ?", "Comment suivre mon rapport ?", "Comment fonctionne l'USSD ?", "Comment recycler ?"],
  sw: ["Ninaripoti taka vipi?", "Ninawezaje kufungua akaunti?", "Ni aina gani za taka naweza kuripoti?", "Ninaangaliaje hali ya ripoti?", "USSD inafanyaje kazi?", "Ninawezaje kuchakata taka?"],
};

const welcomeMessages: Record<AssistantLanguage, string> = {
  auto: "Hello. I can help with waste sorting, reports, account access and this system's features.",
  en: "Hello. I can help with waste sorting, reports, account access and this system's features.",
  rw: "Muraho. Nshobora kugufasha gutunganya imyanda, gutanga raporo no gukoresha uru rubuga.",
  fr: "Bonjour. Je peux vous aider pour le tri des déchets, les signalements et l'utilisation de la plateforme.",
  sw: "Habari. Naweza kusaidia kuhusu utenganishaji wa taka, ripoti na matumizi ya mfumo huu.",
};

export const WasteAssistant = () => {
  const navigate = useNavigate();
  const role = useAppStore((state) => state.role);
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<AssistantLanguage>("auto");
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [open, messages, typing]);

  const clearConversation = () => setMessages([]);

  const sendMessage = async (event?: FormEvent, suggested?: string) => {
    event?.preventDefault();
    const message = (suggested ?? draft).trim();
    if (!message || typing) return;
    const history = messages.slice(-8).map(({ role: messageRole, content }) => ({ role: messageRole, content }));
    setDraft("");
    setMessages((current) => [...current, { role: "user", content: message }]);
    setTyping(true);
    try {
      const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message, language, history }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Assistant request failed.");
      setMessages((current) => [...current, { role: "assistant", content: result.reply, mode: result.mode }]);
      if (result.language && result.language !== language && language === "auto") {
        setLanguage(result.language as AssistantLanguage);
      }
    } catch (error) {
      setMessages((current) => [...current, {
        role: "assistant",
        content: error instanceof Error ? error.message : "The assistant is temporarily unavailable.",
        mode: "guide",
      }]);
    } finally {
      setTyping(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-[60] sm:bottom-6 sm:right-6">
      {open && (
        <section aria-label="Waste management assistant" className="mb-3 flex h-[min(640px,calc(100dvh-6.5rem))] w-[min(410px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-white/60 bg-white/90 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-slate-950/90">
          <header className="flex items-center gap-3 border-b border-border/70 px-4 py-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl gradient-eco text-white"><Bot className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-semibold">Waste Assistant</h2>
              <p className="text-xs text-muted-foreground">Smart Waste Rwanda</p>
            </div>
            <label className="sr-only" htmlFor="assistant-language">Assistant language</label>
            <div className="flex items-center gap-1 rounded-lg border border-border/70 px-2">
              <Languages className="h-3.5 w-3.5 text-muted-foreground" />
              <select id="assistant-language" aria-label="Assistant language" value={language} onChange={(event) => setLanguage(event.target.value as AssistantLanguage)} className="h-9 max-w-[92px] bg-transparent text-xs outline-none">
                <option value="auto">Auto</option>
                <option value="en">English</option>
                <option value="rw">Kinyarwanda</option>
                <option value="fr">Français</option>
                <option value="sw">Kiswahili</option>
              </select>
            </div>
            <Button variant="ghost" size="icon" title="Clear conversation" aria-label="Clear conversation" onClick={clearConversation}><Trash2 className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" title="Close assistant" aria-label="Close assistant" onClick={() => setOpen(false)}><X className="h-4 w-4" /></Button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            <div className="flex gap-2">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Sparkles className="h-4 w-4" /></span>
              <p className="max-w-[88%] rounded-2xl rounded-tl-sm border border-border/60 bg-white/70 px-3 py-2.5 text-sm leading-relaxed dark:bg-white/5">{messages.length ? "" : welcomeMessages[language]}</p>
            </div>
            {messages.map((message, index) => (
              <div key={`${index}-${message.role}`} className={cn("flex", message.role === "user" ? "justify-end" : "justify-start gap-2")}>
                {message.role === "assistant" && <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Bot className="h-4 w-4" /></span>}
                <div className={cn("max-w-[88%] rounded-2xl px-3 py-2.5 text-sm leading-relaxed", message.role === "user" ? "rounded-tr-sm bg-primary text-primary-foreground" : "rounded-tl-sm border border-border/60 bg-white/70 dark:bg-white/5")}>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                  {message.role === "assistant" && message.mode === "guide" && <span className="mt-2 block text-[10px] text-muted-foreground">Local guidance · AI provider not configured</span>}
                  {message.role === "assistant" && role === "citizen" && /report|raporo|signaler|ripoti/i.test(message.content) && (
                    <Button size="sm" variant="outline" className="mt-3 h-8 bg-background/80" onClick={() => navigate("/report")}>Open report form</Button>
                  )}
                </div>
              </div>
            ))}
            {typing && <div className="ml-9 rounded-xl border border-border/60 bg-white/70 px-3 py-2 text-sm text-muted-foreground dark:bg-white/5">Assistant is thinking…</div>}
            {!messages.length && (
              <div className="flex flex-wrap gap-2 pt-2">
                {suggestedQuestions[language].map((question) => <button key={question} onClick={() => void sendMessage(undefined, question)} className="rounded-full border border-border/70 bg-white/60 px-3 py-1.5 text-left text-xs text-foreground transition hover:border-primary/40 hover:bg-primary/5 dark:bg-white/5">{question}</button>)}
              </div>
            )}
          </div>

          <form onSubmit={(event) => void sendMessage(event)} className="flex items-end gap-2 border-t border-border/70 p-3">
            <label className="sr-only" htmlFor="assistant-message">Ask a question</label>
            <textarea id="assistant-message" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} rows={1} maxLength={1200} placeholder="Ask about reports, recycling or USSD…" className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-border/70 bg-white/70 px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring dark:bg-slate-900/70" />
            <Button type="submit" size="icon" className="h-11 w-11 shrink-0" disabled={typing || !draft.trim()} aria-label="Send message"><Send className="h-4 w-4" /></Button>
          </form>
        </section>
      )}
      <Button onClick={() => setOpen((value) => !value)} className="ml-auto flex h-14 w-14 rounded-full shadow-elegant" size="icon" aria-label={open ? "Close waste assistant" : "Open waste assistant"} title="Waste Assistant">
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
      </Button>
    </div>
  );
};
