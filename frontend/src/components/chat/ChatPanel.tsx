import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { chatApi, briefsApi, campaignsApi } from "@/services/api";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { MessageSquare, X, Send, Bot, User, CheckCircle2, AlertCircle } from "lucide-react";
import type { ChatMessage, ChatResponse } from "@/types";

interface PendingAction {
  action: string;
  data: Record<string, unknown>;
  reply: string;
}

export function ChatPanel() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: "Hi! I'm your campaign assistant. Tell me about an event and I'll help you plan a campaign.\n\nTry: \"Plan a webinar for the Online MBA on March 15 with $5,000\"",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pendingAction]);

  const send = async () => {
    const msg = input.trim();
    if (!msg || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: msg }]);
    setLoading(true);
    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const res: ChatResponse = await chatApi.send(msg, undefined, history);
      setMessages((prev) => [...prev, { role: "assistant", content: res.reply }]);
      if (res.action && res.action_data && res.requires_confirmation) {
        setPendingAction({ action: res.action, data: res.action_data as Record<string, unknown>, reply: res.reply });
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Sorry, something went wrong. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const confirmAction = async () => {
    if (!pendingAction) return;
    setLoading(true);
    try {
      if (pendingAction.action === "prefill_brief") {
        navigate("/campaigns/new", { state: { prefill: pendingAction.data } });
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Opening the brief form with your details pre-filled. Review and submit!" },
        ]);
        setPendingAction(null);
        setOpen(false);
      } else if (pendingAction.action === "approve_recommendations") {
        const campaignId = pendingAction.data.campaign_id as string;
        await campaignsApi.approveRecommendations(campaignId);
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Recommendations approved! Generating drafts now…" },
        ]);
        setPendingAction(null);
        navigate(`/campaigns/${campaignId}/drafts`);
      } else if (pendingAction.action === "launch_campaign") {
        const campaignId = pendingAction.data.campaign_id as string;
        await campaignsApi.launch(campaignId);
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Campaign launched! Check the launch page for details." },
        ]);
        setPendingAction(null);
        navigate(`/campaigns/${campaignId}/launch`);
      }
    } catch (err: any) {
      toast({ variant: "error", title: "Action failed", description: err?.response?.data?.detail });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* FAB */}
      <button
        onClick={() => setOpen((p) => !p)}
        className="fixed bottom-6 right-6 w-14 h-14 bg-edmo-600 text-white rounded-full shadow-lg hover:bg-edmo-700 transition-all flex items-center justify-center z-50"
      >
        {open ? <X className="h-6 w-6" /> : <MessageSquare className="h-6 w-6" />}
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-24 right-6 w-96 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 flex flex-col max-h-[70vh]">
          <div className="flex items-center gap-3 p-4 border-b border-gray-100">
            <div className="w-8 h-8 bg-edmo-100 rounded-full flex items-center justify-center">
              <Bot className="h-4 w-4 text-edmo-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 text-sm">Campaign Assistant</p>
              <p className="text-xs text-gray-500">Powered by AI</p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "assistant" && (
                  <div className="w-6 h-6 bg-edmo-100 rounded-full flex items-center justify-center shrink-0 mt-1">
                    <Bot className="h-3 w-3 text-edmo-600" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-edmo-600 text-white rounded-br-sm"
                      : "bg-gray-100 text-gray-800 rounded-bl-sm"
                  }`}
                >
                  {m.content}
                </div>
                {m.role === "user" && (
                  <div className="w-6 h-6 bg-edmo-600 rounded-full flex items-center justify-center shrink-0 mt-1">
                    <User className="h-3 w-3 text-white" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-2 justify-start">
                <div className="w-6 h-6 bg-edmo-100 rounded-full flex items-center justify-center shrink-0">
                  <Bot className="h-3 w-3 text-edmo-600" />
                </div>
                <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-3">
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}

            {/* Confirmation card */}
            {pendingAction && !loading && (
              <div className="bg-edmo-50 border border-edmo-200 rounded-xl p-3">
                <div className="flex gap-2 mb-3">
                  <AlertCircle className="h-4 w-4 text-edmo-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-edmo-800 font-medium">Action requires confirmation</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={confirmAction} className="flex-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setPendingAction(null)} className="flex-1">
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-gray-100">
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
                placeholder="Plan a webinar for the Online MBA…"
                className="flex-1 text-sm bg-gray-50 rounded-xl px-3 py-2.5 border-0 focus:outline-none focus:ring-2 focus:ring-edmo-600"
                disabled={loading}
              />
              <button
                onClick={send}
                disabled={loading || !input.trim()}
                className="w-9 h-9 bg-edmo-600 text-white rounded-xl flex items-center justify-center hover:bg-edmo-700 disabled:opacity-50 transition-colors"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
