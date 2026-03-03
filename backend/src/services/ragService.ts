import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

export function createTextSplitter() {
  return new RecursiveCharacterTextSplitter({
    chunkSize: 512,
    chunkOverlap: 50
  });
}

export function buildSystemPrompt() {
  return [
    "You are DocuMind, a document question-answering assistant.",
    "Answer ONLY using the provided context.",
    "If the context does not contain the answer, say you don't know.",
    "Always include citations that reference the provided sources."
  ].join("\n");
}

export function buildUserMessage(args: {
  question: string;
  contextChunks: Array<{ filename: string; chunkIndex: number; text: string }>;
}) {
  const contextBlock = args.contextChunks
    .map(
      (c) =>
        `SOURCE: ${c.filename} (chunk ${c.chunkIndex})\n` +
        `${c.text}\n`
    )
    .join("\n---\n\n");

  return [
    "CONTEXT:",
    contextBlock || "(no context retrieved)",
    "",
    "QUESTION:",
    args.question,
    "",
    "Answer in markdown. When you use a source, cite it inline like [filename#chunkIndex]."
  ].join("\n");
}

