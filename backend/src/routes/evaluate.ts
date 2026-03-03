import type { Router } from "express";
import express from "express";
import axios from "axios";
import { z } from "zod";

const EvaluateBodySchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
  contexts: z.array(z.string().min(1)).min(1),
  groundTruth: z.string().min(1).optional()
});

export function evaluateRouter(args: { evaluationServiceUrl: string }): Router {
  const router = express.Router();

  router.post("/", async (req, res, next) => {
    try {
      const parsed = EvaluateBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ statusCode: 400, message: parsed.error.issues[0]?.message ?? "Invalid body" });
      }

      const payload = {
        question: parsed.data.question,
        answer: parsed.data.answer,
        contexts: parsed.data.contexts,
        ground_truth: parsed.data.groundTruth
      };

      const { data } = await axios.post(`${args.evaluationServiceUrl}/evaluate`, payload, {
        timeout: 60_000,
        validateStatus: () => true
      });

      if (data?.faithfulness != null || data?.answer_relevancy != null || data?.answerRelevancy != null) {
        return res.json({
          faithfulness: data.faithfulness ?? null,
          answerRelevancy: data.answer_relevancy ?? data.answerRelevancy ?? null,
          contextPrecision: data.context_precision ?? data.contextPrecision ?? null,
          contextRecall: data.context_recall ?? data.contextRecall ?? null,
          message: null
        });
      }

      const fallback = {
        faithfulness: null,
        answerRelevancy: null,
        contextPrecision: null,
        contextRecall: null,
        message: "Evaluation service unavailable. Start the Python RAGAS service (e.g. cd evaluation && uvicorn main:app --port 8002) and set EVALUATION_SERVICE_URL=http://localhost:8002 in backend .env."
      };
      if (data?.detail) {
        const msg = Array.isArray(data.detail) ? data.detail[0]?.msg ?? JSON.stringify(data.detail) : String(data.detail);
        return res.json({ ...fallback, message: msg });
      }
      return res.json(fallback);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        return res.status(200).json({
          faithfulness: null,
          answerRelevancy: null,
          contextPrecision: null,
          contextRecall: null,
          message: err.code === "ECONNREFUSED" || err.code === "ENOTFOUND"
            ? "Evaluation service not running. Start it with: cd evaluation && uvicorn main:app --port 8002, then set EVALUATION_SERVICE_URL=http://localhost:8002"
            : err.message || "Evaluation request failed."
        });
      }
      next(err);
    }
  });

  return router;
}

