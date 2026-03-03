import "dotenv/config";
import express from "express";
import cors from "cors";
import { loadEnv } from "./config";
import { createLogger } from "./logger";
import { requestLogger } from "./middleware/requestLogger";
import { errorHandler } from "./middleware/errorHandler";
import { createEmbeddings } from "./services/embeddingService";
import { createLLM } from "./services/llmService";
import { ChromaService } from "./services/chromaService";
import { documentsRouter } from "./routes/documents";
import { chatRouter } from "./routes/chat";
import { evaluateRouter } from "./routes/evaluate";
import { visualizationRouter } from "./routes/visualization";

const env = loadEnv(process.env);
const logger = createLogger(env.NODE_ENV);

const app = express();

if (env.NODE_ENV !== "production") {
  app.use(cors({ origin: true }));
}

app.use(express.json({ limit: "10mb" }));
app.use(requestLogger(logger));

const chromaUrl = `http://${env.CHROMA_HOST}:${env.CHROMA_PORT}`;
const embeddings = createEmbeddings(env.OPENAI_API_KEY);
const llm = createLLM(env.OPENAI_API_KEY);
const chroma = new ChromaService({ embeddings, url: chromaUrl, collectionName: "documind" });

app.get("/api/health", async (req, res) => {
  const chromaOk = await chroma.heartbeat();
  res.json({
    service: "documind-backend",
    status: "ok",
    timestamp: new Date().toISOString(),
    chroma: { connected: chromaOk }
  });
});

app.use("/api/documents", documentsRouter({ chroma }));
app.use("/api/chat", chatRouter({ chroma, llm }));
app.use("/api/evaluate", evaluateRouter({ evaluationServiceUrl: env.EVALUATION_SERVICE_URL }));
app.use("/api/visualization", visualizationRouter({ chroma }));

app.use(errorHandler);

const port = 3001;
app.listen(port, () => {
  logger.info(`Backend listening on port ${port}`);
});

