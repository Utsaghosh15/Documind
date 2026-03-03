# DocuMind

**Ask anything about any document. Grounded answers with source citations.**

DocuMind is a document intelligence platform that lets you upload PDFs, ask questions in natural language, and get answers that are grounded in your documents with clear source citations. It uses a RAG (Retrieval Augmented Generation) pipeline: your PDFs are chunked and embedded into a vector store (ChromaDB), and when you ask a question the system retrieves the most relevant chunks and asks an LLM (GPT-4o-mini) to answer using only that context. An optional RAGAS-based evaluation service scores answer quality (faithfulness, relevancy, context precision, and context recall). The stack is TypeScript on the backend and frontend (Next.js, Express), with a Python FastAPI microservice for evaluation.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                                    USER (Browser)                                  │
└──────────────────────────────────────────────────────────────────────────────────┘
                                            │
                                            ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  FRONTEND (Next.js 14 · port 3000)                                                 │
│  · Document list & upload · Chat UI · Evaluation panel                             │
│  · All API calls go to Backend only (NEXT_PUBLIC_BACKEND_URL)                      │
└──────────────────────────────────────────────────────────────────────────────────┘
                                            │
                            HTTP (e.g. http://localhost:3001)
                                            │
                                            ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  BACKEND (Node.js + Express · port 3001)                                           │
│  · REST API: /api/documents, /api/chat, /api/evaluate, /api/health                 │
│  · Orchestrates ChromaDB, OpenAI, and Evaluation service                           │
└──────────────────────────────────────────────────────────────────────────────────┘
         │                        │                              │
         │                        │                              │
         ▼                        ▼                              ▼
┌─────────────────┐    ┌─────────────────────┐    ┌─────────────────────────────────┐
│  ChromaDB       │    │  OpenAI API        │    │  EVALUATION (Python FastAPI     │
│  (port 8000)    │    │  · Embeddings      │    │  · port 8002)                   │
│  · Vector store │    │    text-embedding- │    │  · RAGAS metrics                 │
│  · Chunk index  │    │    3-small         │    │  · Faithfulness, relevancy,     │
│  · Metadata     │    │  · Chat GPT-4o-mini│    │    context precision/recall      │
└─────────────────┘    └─────────────────────┘    └─────────────────────────────────┘
```

- **Frontend** is the only UI; it never talks to ChromaDB, OpenAI, or the evaluation service directly.
- **Backend** is the single entry point for the app: it handles documents (upload/list/delete), RAG (retrieve + LLM), and proxies evaluation requests to the Python service.
- **ChromaDB** stores document chunk embeddings and metadata; only the backend uses it.
- **Evaluation** is a separate microservice: it receives question, answer, and contexts from the backend and returns RAGAS scores.

---

## Use Case & How It Works

**Use case:** Upload one or more PDFs, then ask questions in plain English. You get an answer that is tied to the retrieved passages, with citations (filename, chunk index, relevance). You can restrict questions to selected documents or search across all. Optionally, you can run RAGAS evaluation on the last answer to see quality metrics.

**End-to-end flow:**

1. **Upload** — You drop or select a PDF. The frontend sends it to the backend. The backend extracts text, splits it into chunks (e.g. 512 tokens, 50 overlap), generates embeddings with OpenAI, and stores each chunk in ChromaDB with metadata (documentId, filename, chunk index, etc.). The UI refreshes the document list.

2. **Ask** — You type a question and (optionally) choose which documents to search. The frontend sends the question (and selected document IDs) to the backend. The backend runs a similarity search in ChromaDB (top 5 chunks, optionally filtered by documentId), builds a prompt that includes only that context and instructs the model to cite sources, then calls GPT-4o-mini. The backend returns the answer plus a list of sources (filename, chunk index, relevance score, short preview).

3. **View answer & sources** — The frontend shows the model reply (rendered as markdown) and a collapsible “Sources” section with one card per citation (filename, relevance badge, preview).

4. **Evaluate (optional)** — You click “Evaluate last answer.” The frontend sends the last question, answer, and context strings to the backend. The backend forwards them to the evaluation service. The Python service runs RAGAS (faithfulness, answer relevancy, and optionally context precision/recall when ground truth is provided) and returns scores. The backend normalizes the response and sends it back; the frontend displays the metrics in the evaluation panel.

5. **Health & operations** — The backend exposes `/api/health` (e.g. backend status and ChromaDB connectivity). The evaluation service exposes `/health`. No API keys or direct external calls are made from the frontend.

---

## Project Structure

```
documind/
├── frontend/                 # Next.js 14 app (port 3000)
│   ├── app/
│   │   ├── page.tsx         # Main 3-column layout
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── DocumentPanel.tsx
│   │   ├── ChatInterface.tsx
│   │   ├── EvaluationPanel.tsx
│   │   ├── SourceCitation.tsx
│   │   ├── UploadZone.tsx
│   │   └── ui/              # shadcn-style primitives
│   ├── lib/
│   │   ├── api.ts           # All backend API calls
│   │   └── utils.ts
│   ├── package.json
│   └── tsconfig.json
├── backend/                  # Express API (port 3001)
│   ├── src/
│   │   ├── index.ts
│   │   ├── config.ts        # Env validation
│   │   ├── routes/
│   │   │   ├── documents.ts # Upload, list, delete
│   │   │   ├── chat.ts      # RAG: retrieve + LLM
│   │   │   └── evaluate.ts  # Proxy to evaluation service
│   │   ├── services/
│   │   │   ├── chromaService.ts
│   │   │   ├── embeddingService.ts
│   │   │   ├── llmService.ts
│   │   │   └── ragService.ts
│   │   └── middleware/
│   ├── package.json
│   └── tsconfig.json
├── evaluation/               # Python RAGAS service (port 8002)
│   ├── main.py               # FastAPI: POST /evaluate, GET /health
│   ├── requirements.txt
│   ├── .env.example
│   └── run.sh                # Run with venv + asyncio loop
├── docker-compose.chroma.yml # ChromaDB only (port 8000)
└── README.md
```

---

## Tech Stack

| Layer        | Technology |
|-------------|------------|
| Frontend    | Next.js 14, TypeScript, Tailwind CSS, shadcn/ui, React Query, react-dropzone, react-markdown, sonner |
| Backend     | Node.js, Express, TypeScript, Zod, Winston, Multer, pdf-parse, LangChain.js, ChromaDB client, OpenAI |
| Vector DB   | ChromaDB |
| LLM         | OpenAI GPT-4o-mini |
| Embeddings  | OpenAI text-embedding-3-small |
| Evaluation  | Python 3.x, FastAPI, RAGAS, pandas, datasets, uvicorn |

---

## Prerequisites

- **Node.js** 20+
- **Python** 3.9+ (for the evaluation service; recommend a venv)
- **Docker** (optional, for ChromaDB via `docker-compose.chroma.yml`)
- **OpenAI API key** (used by backend and by the evaluation service)

---

## Quick Start

### 1. ChromaDB (vector store)

Using Docker:

```bash
docker compose -f docker-compose.chroma.yml up -d
```

ChromaDB will be available at `http://localhost:8000`. Ensure nothing else uses port 8000 (e.g. run the evaluation service on 8002).

### 2. Backend

```bash
cd backend
cp .env.example .env   # or create .env with the variables below
# Edit .env: OPENAI_API_KEY, CHROMA_HOST=localhost, CHROMA_PORT=8000,
#            EVALUATION_SERVICE_URL=http://localhost:8002
npm install
npm run dev
```

Backend runs at **http://localhost:3001**.

### 3. Frontend

```bash
cd frontend
cp .env.example .env   # or create .env with NEXT_PUBLIC_BACKEND_URL=http://localhost:3001
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

### 4. Evaluation service (optional, for RAGAS scores)

```bash
cd evaluation
python -m venv .venv
.venv/bin/pip install -r requirements.txt
# Create .env with OPENAI_API_KEY=your_key (see evaluation/.env.example)
.venv/bin/python -m uvicorn main:app --host 0.0.0.0 --port 8002 --loop asyncio
```

Or use the helper script (uses venv and asyncio loop):

```bash
cd evaluation
./run.sh
```

Backend must have `EVALUATION_SERVICE_URL=http://localhost:8002` so “Evaluate last answer” works.

---

## Environment Variables

| Where       | Variable                    | Description |
|------------|-----------------------------|-------------|
| Backend    | `OPENAI_API_KEY`            | Required. Used for embeddings and GPT-4o-mini. |
| Backend    | `CHROMA_HOST`               | ChromaDB host (e.g. `localhost`). |
| Backend    | `CHROMA_PORT`               | ChromaDB port (e.g. `8000`). |
| Backend    | `EVALUATION_SERVICE_URL`     | Full URL of evaluation service (e.g. `http://localhost:8002`). |
| Backend    | `NODE_ENV`                  | Optional; default `development`. |
| Frontend   | `NEXT_PUBLIC_BACKEND_URL`   | Backend API base URL (e.g. `http://localhost:3001`). |
| Evaluation | `OPENAI_API_KEY`            | Required for RAGAS LLM-based metrics. Set in `evaluation/.env`. |

---

## RAGAS Metrics (Evaluation Panel)

When you run “Evaluate last answer,” the evaluation service returns up to four scores (0–1):

- **Faithfulness** — Is the answer supported by the retrieved context (no hallucination)?
- **Answer Relevancy** — Does the answer address the question?
- **Context Precision** — Among retrieved chunks, how many were actually relevant? (Requires ground truth; otherwise not computed.)
- **Context Recall** — Did we retrieve the relevant information? (Requires ground truth; otherwise not computed.)

Without ground truth, only faithfulness and answer relevancy are returned; the others appear as null in the UI.

---

## API Overview

All endpoints are on the **backend** (e.g. `http://localhost:3001`).

| Method | Path | Description |
|--------|------|-------------|
| GET    | `/api/health` | Service status and ChromaDB connection. |
| POST   | `/api/documents/upload` | Upload a PDF (multipart); returns documentId, filename, totalChunks, uploadedAt. |
| GET    | `/api/documents` | List documents with metadata and short preview. |
| DELETE | `/api/documents/:documentId` | Delete all chunks for that document. |
| POST   | `/api/chat` | Body: `question`, optional `documentIds`, optional `conversationHistory`. Returns `answer`, `sources`, `totalTokens`. |
| POST   | `/api/evaluate` | Body: `question`, `answer`, `contexts`, optional `groundTruth`. Proxies to evaluation service; returns RAGAS scores or nulls + message if service unavailable. |

---

## Future Improvements

- Support more file types (e.g. DOCX, TXT) in addition to PDF.
- Add authentication and per-user document isolation.
- Option to swap OpenAI for a self-hosted model (e.g. via vLLM) for cost or privacy.
- Persist conversation history (e.g. in a DB) for multi-session use.

---

## License

Use and modify as needed for your project.
