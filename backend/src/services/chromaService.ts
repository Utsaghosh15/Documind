import { Chroma } from "@langchain/community/vectorstores/chroma";
import type { OpenAIEmbeddings } from "@langchain/openai";

export type ChromaChunkMetadata = {
  documentId: string;
  filename: string;
  fileSize: number;
  totalChunks: number;
  chunkIndex: number;
  uploadedAt: string;
};

export type RetrievedChunk = {
  pageContent: string;
  metadata: ChromaChunkMetadata;
  score: number;
};

export class ChromaService {
  private vectorStore: Chroma;

  constructor(args: { embeddings: OpenAIEmbeddings; url: string; collectionName: string }) {
    this.vectorStore = new Chroma(args.embeddings, {
      url: args.url,
      collectionName: args.collectionName
    });
  }

  async heartbeat(): Promise<boolean> {
    try {
      const client = await this.vectorStore.ensureCollection();
      const c = client as unknown as { heartbeat?: () => Promise<unknown> };
      if (c.heartbeat) await c.heartbeat();
      return true;
    } catch {
      return false;
    }
  }

  async addChunks(args: {
    texts: string[];
    metadatas: ChromaChunkMetadata[];
    ids: string[];
  }): Promise<void> {
    await this.vectorStore.addDocuments(
      args.texts.map((t, i) => ({ pageContent: t, metadata: args.metadatas[i] })),
      { ids: args.ids }
    );
  }

  async similaritySearch(args: {
    query: string;
    k: number;
    filter?: Record<string, unknown>;
  }): Promise<RetrievedChunk[]> {
    const results = await this.vectorStore.similaritySearchWithScore(args.query, args.k, args.filter);
    return results.map(([doc, score]) => ({
      pageContent: doc.pageContent,
      metadata: doc.metadata as ChromaChunkMetadata,
      score: typeof score === "number" ? score : Number(score)
    }));
  }

  async deleteByDocumentId(documentId: string): Promise<number> {
    const collection = await this.vectorStore.ensureCollection();
    const before = await collection.count();
    await collection.delete({ where: { documentId } });
    const after = await collection.count();
    return Math.max(0, before - after);
  }

  async listDocumentMetas(): Promise<ChromaChunkMetadata[]> {
    const collection = await this.vectorStore.ensureCollection();
    const getAll = await collection.get({ include: ["metadatas"] as never });
    const raw = getAll.metadatas ?? [];
    const metas = (Array.isArray(raw) ? raw.flat() : []).filter(Boolean) as ChromaChunkMetadata[];
    return metas;
  }

  async getFirstChunkPreview(documentId: string): Promise<string | null> {
    const collection = await this.vectorStore.ensureCollection();
    const res = await collection.get({
      where: { documentId, chunkIndex: 0 },
      include: ["documents"] as never
    });
    const docs = (res.documents ?? []).flat().filter(Boolean) as string[];
    if (!docs.length) return null;
    return docs[0].slice(0, 200);
  }

  /** Fetches all chunk embeddings + metadata for 3D visualization. Optional documentId filters to one document. */
  async getAllForVisualization(documentId?: string): Promise<{
    embeddings: number[][];
    metadatas: ChromaChunkMetadata[];
    documents: string[];
  }> {
    const collection = await this.vectorStore.ensureCollection();
    const getOpts = documentId
      ? { where: { documentId } as Record<string, string>, include: ["embeddings", "metadatas", "documents"] as string[] }
      : { include: ["embeddings", "metadatas", "documents"] as string[] };
    const res = await collection.get(getOpts as never);
    const rawIds = (res.ids ?? []).flat();
    const rawEmbeddings = (res.embeddings ?? []) as unknown[];
    const rawMetas = ((res.metadatas ?? []) as (ChromaChunkMetadata | null | undefined)[]);
    const rawDocs = ((res.documents ?? []).flat() as string[]);
    const embeddings: number[][] = [];
    const metadatas: ChromaChunkMetadata[] = [];
    const documents: string[] = [];
    for (let i = 0; i < rawIds.length; i++) {
      const emb = rawEmbeddings[i];
      const vec = Array.isArray(emb) ? (emb as number[]) : undefined;
      if (!vec || vec.length === 0) continue;
      embeddings.push(vec);
      const m = rawMetas[i];
      metadatas.push({
        documentId: (m && typeof m === "object" && m.documentId) ? m.documentId : "",
        filename: (m && typeof m === "object" && m.filename) ? m.filename : "",
        fileSize: (m && typeof m === "object" && typeof m.fileSize === "number") ? m.fileSize : 0,
        totalChunks: (m && typeof m === "object" && typeof m.totalChunks === "number") ? m.totalChunks : 0,
        chunkIndex: (m && typeof m === "object" && typeof m.chunkIndex === "number") ? m.chunkIndex : i,
        uploadedAt: (m && typeof m === "object" && m.uploadedAt) ? m.uploadedAt : ""
      });
      documents.push(typeof rawDocs[i] === "string" ? rawDocs[i] : "");
    }
    return { embeddings, metadatas, documents };
  }
}

