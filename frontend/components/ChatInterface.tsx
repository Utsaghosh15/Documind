"use client";

import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { Send, ChevronRight } from "lucide-react";
import { chat, type ChatSource } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SourceCitation } from "./SourceCitation";
import { cn } from "@/lib/utils";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: ChatSource[];
}

interface ChatInterfaceProps {
  selectedDocumentIds: string[];
  documents: { documentId: string; filename: string }[];
  messages: Message[];
  onMessagesChange: (updater: (prev: Message[]) => Message[]) => void;
  onLastAnswerForEval: (payload: { question: string; answer: string; contexts: string[] }) => void;
}

export function ChatInterface({
  selectedDocumentIds,
  documents,
  messages,
  onMessagesChange,
  onLastAnswerForEval
}: ChatInterfaceProps) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const chatMutation = useMutation({
    mutationFn: (question: string) =>
      chat({
        question,
        documentIds: selectedDocumentIds.length > 0 ? selectedDocumentIds : undefined,
        conversationHistory: messages.slice(-10).map((m) => ({ role: m.role, content: m.content }))
      }),
    onSuccess: (data, question) => {
      const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: question };
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.answer,
        sources: data.sources
      };
      onMessagesChange((prev) => [...prev, userMsg, assistantMsg]);
      const contexts = data.sources?.map((s) => s.preview) ?? [];
      onLastAnswerForEval({ question, answer: data.answer, contexts });
    }
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = () => {
    const text = input.trim();
    if (!text || chatMutation.isPending) return;
    setInput("");
    chatMutation.mutate(text);
  };

  const searchScope =
    selectedDocumentIds.length > 0
      ? documents
          .filter((d) => selectedDocumentIds.includes(d.documentId))
          .map((d) => d.filename)
          .join(", ") || "Selected documents"
      : "All documents";

  return (
    <div className="flex h-full flex-1 flex-col min-w-0 bg-white">
      <header className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3">
        <h2 className="text-base font-semibold text-black">DocuMind</h2>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onMessagesChange(() => [])}
        >
          New conversation
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        {messages.length === 0 && (
          <p className="text-center text-sm text-gray-500 py-8">
            Ask a question about your documents. Select documents in the left panel or search across all.
          </p>
        )}
        <div className="space-y-6 max-w-3xl mx-auto">
          {messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="flex justify-end">
                <div className="rounded-lg bg-gray-100 px-4 py-2 text-sm text-gray-900 max-w-[85%]">
                  {m.content}
                </div>
              </div>
            ) : (
              <div key={m.id} className="flex justify-start">
                <div className="w-full rounded-lg border border-gray-200 bg-white pl-4 py-2 border-l-4 border-l-blue-200">
                  <div className="prose prose-sm max-w-none text-gray-900">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                  {m.sources && m.sources.length > 0 && (
                    <Collapsible defaultOpen className="mt-3">
                      <CollapsibleTrigger className="group flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900">
                        <ChevronRight className="h-3 w-3 transition-transform group-data-[state=open]:rotate-90" />
                        Sources
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-2 grid gap-2 sm:grid-cols-2">
                        {m.sources.map((src, i) => (
                          <SourceCitation key={i} source={src} />
                        ))}
                      </CollapsibleContent>
                    </Collapsible>
                  )}
                </div>
              </div>
            )
          )}
          {chatMutation.isPending && (
            <div className="flex justify-start">
              <div className="flex gap-1 rounded-lg border border-gray-200 bg-gray-50 px-4 py-2">
                <span className="animate-pulse">·</span>
                <span className="animate-pulse animation-delay-150">·</span>
                <span className="animate-pulse animation-delay-300">·</span>
              </div>
            </div>
          )}
        </div>
        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 border-t border-gray-200 p-4">
        <div className="max-w-3xl mx-auto flex flex-col gap-2">
          <div className="flex gap-2">
            <Textarea
              placeholder="Ask anything about your documents..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              rows={1}
              className="min-h-[44px] max-h-[120px] resize-y"
            />
            <Button
              size="default"
              onClick={handleSubmit}
              disabled={!input.trim() || chatMutation.isPending}
              className="shrink-0"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-gray-500">Searching: {searchScope}</p>
        </div>
      </div>
    </div>
  );
}
