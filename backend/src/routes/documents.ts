import type { Router } from "express";
import express from "express";
import multer from "multer";
import pdfParse from "pdf-parse";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import type { ChromaService } from "../services/chromaService";
import { createTextSplitter } from "../services/ragService";

function withTimestampedFilename(filename: string) {
  const dot = filename.lastIndexOf(".");
  const base = dot >= 0 ? filename.slice(0, dot) : filename;
  const ext = dot >= 0 ? filename.slice(dot) : "";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${base}-${stamp}${ext}`;
}

export function documentsRouter(args: { chroma: ChromaService }): Router {
  const router = express.Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 }
  });

  router.post("/upload", upload.single("file"), async (req, res, next) => {
    try {
      const UploadSchema = z.object({
        file: z
          .object({
            originalname: z.string().min(1),
            size: z.number().positive()
          })
          .passthrough()
      });

      const parsed = UploadSchema.safeParse({ file: req.file });
      if (!parsed.success) {
        return res.status(400).json({ statusCode: 400, message: "PDF file is required (field name: file)" });
      }

      const documentId = uuidv4();
      const uploadedAt = new Date().toISOString();

      const original = req.file!.originalname;
      const existing = await args.chroma.listDocumentMetas();
      const hasDuplicateName = existing.some((m) => m?.filename === original);
      const filename = hasDuplicateName ? withTimestampedFilename(original) : original;
      const fileSize = req.file!.size;

      const pdf = await pdfParse(req.file!.buffer);
      const rawText = (pdf.text ?? "").trim();
      if (!rawText) {
        return res.status(400).json({ statusCode: 400, message: "Could not extract text from PDF" });
      }

      const splitter = createTextSplitter();
      const chunks = await splitter.splitText(rawText);

      const totalChunks = chunks.length;
      const metadatas = chunks.map((_, chunkIndex) => ({
        documentId,
        filename,
        fileSize,
        totalChunks,
        chunkIndex,
        uploadedAt
      }));
      const ids = chunks.map((_, chunkIndex) => `${documentId}-${chunkIndex}`);

      await args.chroma.addChunks({ texts: chunks, metadatas, ids });

      res.json({ documentId, filename, totalChunks, uploadedAt });
    } catch (err) {
      next(err);
    }
  });

  router.get("/", async (req, res, next) => {
    try {
      let metas: Array<{ documentId?: string; filename?: string; fileSize?: number; totalChunks?: number; uploadedAt?: string }>;
      try {
        metas = await args.chroma.listDocumentMetas();
      } catch {
        return res.json([]);
      }

      const byDoc = new Map<
        string,
        { documentId: string; filename: string; fileSize: number; totalChunks: number; uploadedAt: string }
      >();

      for (const m of metas) {
        if (!m?.documentId) continue;
        if (!byDoc.has(m.documentId)) {
          byDoc.set(m.documentId, {
            documentId: m.documentId,
            filename: m.filename ?? "",
            fileSize: m.fileSize ?? 0,
            totalChunks: m.totalChunks ?? 0,
            uploadedAt: m.uploadedAt ?? ""
          });
        }
      }

      const documents = await Promise.all(
        Array.from(byDoc.values()).map(async (d) => {
          let preview = "";
          try {
            preview = (await args.chroma.getFirstChunkPreview(d.documentId)) ?? "";
          } catch {
            // ignore preview failure
          }
          return { ...d, preview: preview.slice(0, 200) };
        })
      );

      documents.sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1));
      res.json(documents);
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:documentId", async (req, res, next) => {
    try {
      const ParamsSchema = z.object({ documentId: z.string().min(1) });
      const parsed = ParamsSchema.safeParse(req.params);
      if (!parsed.success) {
        return res.status(400).json({ statusCode: 400, message: "documentId is required" });
      }

      const deletedChunks = await args.chroma.deleteByDocumentId(parsed.data.documentId);
      res.json({ message: "Document deleted", deletedChunks });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

