"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listDocuments } from "@/lib/api";
import { DocumentPanel } from "@/components/DocumentPanel";
import { ChatInterface, type Message } from "@/components/ChatInterface";
import { EvaluationPanel, type LastAnswerPayload } from "@/components/EvaluationPanel";

export default function Home() {
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [lastAnswerForEval, setLastAnswerForEval] = useState<LastAnswerPayload | null>(null);

  const { data: documents = [] } = useQuery({
    queryKey: ["documents"],
    queryFn: listDocuments
  });

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white">
      <DocumentPanel
        selectedIds={selectedDocumentIds}
        onSelectionChange={setSelectedDocumentIds}
      />
      <ChatInterface
        selectedDocumentIds={selectedDocumentIds}
        documents={documents}
        messages={messages}
        onMessagesChange={setMessages}
        onLastAnswerForEval={setLastAnswerForEval}
      />
      <EvaluationPanel lastAnswer={lastAnswerForEval} />
    </div>
  );
}
