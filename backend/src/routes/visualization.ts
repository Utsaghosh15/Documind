import type { Router, Request } from "express";
import express from "express";
import { PCA } from "ml-pca";
import type { ChromaService } from "../services/chromaService";

export type VisualizationPoint = {
  x: number;
  y: number;
  z: number;
  documentId: string;
  filename: string;
  chunkIndex: number;
  preview: string;
};

export function visualizationRouter(args: { chroma: ChromaService }): Router {
  const router = express.Router();

  router.get("/", async (req: Request<object, object, object, { documentId?: string }>, res, next) => {
    try {
      const documentId = typeof req.query.documentId === "string" ? req.query.documentId : undefined;
      const { embeddings, metadatas, documents } = await args.chroma.getAllForVisualization(documentId);
      if (embeddings.length === 0) {
        return res.json({ points: [] });
      }

      let reducedRows: number[][];
      if (embeddings.length === 1) {
        const e = embeddings[0];
        reducedRows = [[e[0] ?? 0, e[1] ?? 0, e[2] ?? 0]];
      } else {
        try {
          const pca = new PCA(embeddings);
          const reduced = pca.predict(embeddings, { nComponents: 3 });
          const raw = (reduced as { data?: number[][] | Float64Array[] }).data;
          if (Array.isArray(raw) && raw.length > 0) {
            reducedRows = raw.map((row) =>
              Array.isArray(row) || row instanceof Float64Array
                ? Array.from(row).slice(0, 3).map(Number)
                : [0, 0, 0]
            );
          } else {
            reducedRows = embeddings.map((e) => [e[0] ?? 0, e[1] ?? 0, e[2] ?? 0]);
          }
        } catch {
          reducedRows = embeddings.map((e) => [e[0] ?? 0, e[1] ?? 0, e[2] ?? 0]);
        }
      }

      const points: VisualizationPoint[] = [];
      for (let i = 0; i < reducedRows.length; i++) {
        const [x = 0, y = 0, z = 0] = reducedRows[i];
        const meta = metadatas[i];
        const doc = documents[i] ?? "";
        points.push({
          x: Number(x),
          y: Number(y),
          z: Number(z),
          documentId: meta?.documentId ?? "",
          filename: meta?.filename ?? "",
          chunkIndex: meta?.chunkIndex ?? i,
          preview: doc.slice(0, 120).replace(/\s+/g, " ").trim()
        });
      }
      res.json({ points });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
