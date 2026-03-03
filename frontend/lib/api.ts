export type DocumentItem = {
  documentId: string;
  filename: string;
  fileSize: number;
  totalChunks: number;
  uploadedAt: string;
  preview: string;
};

export type ChatSource = {
  filename: string;
  chunkIndex: number;
  relevanceScore: number;
  preview: string;
};

export type ChatResponse = {
  answer: string;
  sources: ChatSource[];
  totalTokens: number | null;
};

export type EvaluateResponse = {
  faithfulness: number | null;
  answerRelevancy: number | null;
  contextPrecision: number | null;
  contextRecall: number | null;
  message?: string | null;
};

export type VisualizationPoint = {
  x: number;
  y: number;
  z: number;
  documentId: string;
  filename: string;
  chunkIndex: number;
  preview: string;
};

export function getVisualizationData(documentId?: string) {
  const q = documentId ? `?documentId=${encodeURIComponent(documentId)}` : "";
  return http<{ points: VisualizationPoint[] }>(`/api/visualization${q}`);
}

const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
if (!baseUrl) {
  // This throws only during build/runtime on the server; client uses injected env.
  // In dev, it helps fail fast if env isn't wired.
  // eslint-disable-next-line no-console
  console.warn("NEXT_PUBLIC_BACKEND_URL is not set");
}

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {})
    }
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Request failed: ${res.status}`);
  }

  return (await res.json()) as T;
}

export async function uploadPdf(file: File, onProgress?: (pct: number) => void) {
  if (!baseUrl) throw new Error("NEXT_PUBLIC_BACKEND_URL is not set");

  const form = new FormData();
  form.append("file", file);

  // Use XHR for upload progress.
  const xhr = new XMLHttpRequest();
  const promise = new Promise<{ documentId: string; filename: string; totalChunks: number; uploadedAt: string }>(
    (resolve, reject) => {
      xhr.upload.addEventListener("progress", (evt) => {
        if (!evt.lengthComputable) return;
        const pct = Math.round((evt.loaded / evt.total) * 100);
        onProgress?.(pct);
      });

      xhr.addEventListener("load", () => {
        try {
          if (xhr.status < 200 || xhr.status >= 300) {
            reject(new Error(xhr.responseText || `Upload failed: ${xhr.status}`));
            return;
          }
          resolve(JSON.parse(xhr.responseText));
        } catch (e) {
          reject(e);
        }
      });

      xhr.addEventListener("error", () => reject(new Error("Upload failed")));
    }
  );

  xhr.open("POST", `${baseUrl}/api/documents/upload`);
  xhr.send(form);
  return promise;
}

export function listDocuments() {
  return http<DocumentItem[]>("/api/documents");
}

export function deleteDocument(documentId: string) {
  return http<{ message: string; deletedChunks: number }>(`/api/documents/${documentId}`, { method: "DELETE" });
}

export function chat(body: { question: string; documentIds?: string[]; conversationHistory?: Array<{ role: string; content: string }> }) {
  return http<ChatResponse>("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

export function evaluate(body: { question: string; answer: string; contexts: string[]; groundTruth?: string }) {
  return http<EvaluateResponse>("/api/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

