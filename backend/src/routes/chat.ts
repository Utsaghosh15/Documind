import type { Router } from "express";
import express from "express";
import { z } from "zod";
import type { ChromaService } from "../services/chromaService";
import { buildSystemPrompt, buildUserMessage } from "../services/ragService";
import type { ChatOpenAI } from "@langchain/openai";
import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages";

const ChatBodySchema = z.object({
  question: z.string().min(1),
  documentIds: z.array(z.string().min(1)).optional().default([]),
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "system"]),
        content: z.string()
      })
    )
    .optional()
    .default([])
});

function normalizeRelevance(score: number) {
  if (!Number.isFinite(score)) return 0;
  if (score >= 0 && score <= 1) return Math.max(0, Math.min(1, 1 - score));
  const sim = 1 / (1 + Math.max(0, score));
  return Math.max(0, Math.min(1, sim));
}

export function chatRouter(args: { chroma: ChromaService; llm: ChatOpenAI }): Router {
  const router = express.Router();

  router.post("/", async (req, res, next) => {
    try {
      const parsed = ChatBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ statusCode: 400, message: parsed.error.issues[0]?.message ?? "Invalid body" });
      }

      const { question, documentIds, conversationHistory } = parsed.data;

      const filter =
        documentIds && documentIds.length
          ? {
              $or: documentIds.map((id) => ({ documentId: id }))
            }
          : undefined;

      const retrieved = await args.chroma.similaritySearch({ query: question, k: 5, filter });

      const contextChunks = retrieved.map((r) => ({
        filename: r.metadata.filename,
        chunkIndex: r.metadata.chunkIndex,
        text: r.pageContent
      }));

      const systemPrompt = buildSystemPrompt();
      const userMessage = buildUserMessage({ question, contextChunks });

      const historyMsgs = conversationHistory.map((m) => {
        if (m.role === "system") return new SystemMessage(m.content);
        if (m.role === "assistant") return new AIMessage(m.content);
        return new HumanMessage(m.content);
      });

      const response = await args.llm.invoke([
        new SystemMessage(systemPrompt),
        ...historyMsgs,
        new HumanMessage(userMessage)
      ]);

      const answer = typeof response.content === "string" ? response.content : JSON.stringify(response.content);

      const sources = retrieved.map((r) => ({
        filename: r.metadata.filename,
        chunkIndex: r.metadata.chunkIndex,
        relevanceScore: normalizeRelevance(r.score),
        preview: r.pageContent.slice(0, 150)
      }));

      const tokenUsage = (response as any)?.response_metadata?.tokenUsage ?? (response as any)?.response_metadata?.token_usage;
      const totalTokens =
        typeof tokenUsage?.totalTokens === "number"
          ? tokenUsage.totalTokens
          : typeof tokenUsage?.total_tokens === "number"
            ? tokenUsage.total_tokens
            : null;

      res.json({ answer, sources, totalTokens });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

