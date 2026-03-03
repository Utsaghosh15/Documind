"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { toast } from "sonner";
import { evaluate } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  TooltipProvider,
  Tooltip,
  TooltipTrigger,
  TooltipContent
} from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export interface LastAnswerPayload {
  question: string;
  answer: string;
  contexts: string[];
}

const METRIC_LABELS: Record<string, { label: string; description: string }> = {
  faithfulness: {
    label: "Faithfulness",
    description: "Measures whether the answer is grounded in the retrieved context."
  },
  answerRelevancy: {
    label: "Answer Relevancy",
    description: "Measures how relevant the answer is to the question asked."
  },
  contextPrecision: {
    label: "Context Precision",
    description: "Measures how much of the retrieved context was actually useful."
  },
  contextRecall: {
    label: "Context Recall",
    description: "Measures whether all relevant context was retrieved (requires ground truth)."
  }
};

interface EvaluationPanelProps {
  lastAnswer: LastAnswerPayload | null;
}

export function EvaluationPanel({ lastAnswer }: EvaluationPanelProps) {
  const [scores, setScores] = useState<{
    faithfulness: number | null;
    answerRelevancy: number | null;
    contextPrecision: number | null;
    contextRecall: number | null;
  } | null>(null);
  const [expandOpen, setExpandOpen] = useState(false);

  const evaluateMutation = useMutation({
    mutationFn: () => {
      if (!lastAnswer) throw new Error("No answer to evaluate");
      return evaluate({
        question: lastAnswer.question,
        answer: lastAnswer.answer,
        contexts: lastAnswer.contexts
      });
    },
    onSuccess: (data) => {
      setScores({
        faithfulness: data.faithfulness ?? null,
        answerRelevancy: data.answerRelevancy ?? null,
        contextPrecision: data.contextPrecision ?? null,
        contextRecall: data.contextRecall ?? null
      });
      if (data.message) toast.warning(data.message);
    },
    onError: (err: Error) => toast.error(err.message || "Evaluation failed")
  });

  const hasScores = scores && (
    scores.faithfulness != null ||
    scores.answerRelevancy != null ||
    scores.contextPrecision != null ||
    scores.contextRecall != null
  );

  return (
    <TooltipProvider>
      <div className="flex h-full w-[300px] shrink-0 flex-col border-l border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-4">
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-semibold text-black">Answer Quality</h2>
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" className="text-gray-400 hover:text-gray-600">
                  <Info className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-[240px]">
                RAGAS (Retrieval Augmented Generation Assessment) scores measure how well the answer uses the retrieved context and matches the question.
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-4">
          {!hasScores ? (
            <div className="space-y-3">
              {["Faithfulness", "Answer Relevancy", "Context Precision", "Context Recall"].map((name) => (
                <Card key={name} className="border-gray-200">
                  <CardHeader className="py-3">
                    <CardContent className="p-0 text-sm font-medium text-gray-700">{name}</CardContent>
                  </CardHeader>
                  <CardContent className="py-2 text-xs text-gray-500">
                    Run evaluation to see scores.
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {(["faithfulness", "answerRelevancy", "contextPrecision", "contextRecall"] as const).map((key) => {
                const value = scores[key];
                const { label, description } = METRIC_LABELS[key];
                const pct = value != null ? Math.round(value * 100) : null;
                return (
                  <Card key={key} className="border-gray-200">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium text-gray-900">{label}</p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="relative h-10 w-10 shrink-0">
                          {pct != null ? (
                            <>
                              <div
                                className="h-10 w-10 rounded-full"
                                style={{
                                  background: `conic-gradient(#000 ${pct}%, #e5e7eb ${pct}%)`
                                }}
                              />
                              <div className="absolute inset-1 flex items-center justify-center rounded-full bg-white text-xs font-medium text-gray-900">
                                {pct}%
                              </div>
                            </>
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-gray-200 text-xs text-gray-400">
                              —
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 flex-1">{description}</p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          <Button
            className="w-full"
            variant="secondary"
            disabled={!lastAnswer || evaluateMutation.isPending}
            onClick={() => evaluateMutation.mutate()}
          >
            {evaluateMutation.isPending ? "Evaluating…" : "Evaluate last answer"}
          </Button>

          <Collapsible open={expandOpen} onOpenChange={setExpandOpen}>
            <CollapsibleTrigger className="text-xs font-medium text-gray-600 hover:text-gray-900">
              What do these scores mean?
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 text-xs text-gray-500 space-y-1">
              <p><strong>Faithfulness</strong>: Is the answer supported by the retrieved text?</p>
              <p><strong>Answer Relevancy</strong>: Does the answer address the question?</p>
              <p><strong>Context Precision</strong>: Was the retrieved context on-target?</p>
              <p><strong>Context Recall</strong>: Did we retrieve all needed context? (Requires ground truth.)</p>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </div>
    </TooltipProvider>
  );
}
