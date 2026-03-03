import { OpenAIEmbeddings } from "@langchain/openai";

export function createEmbeddings(openAIApiKey: string) {
  return new OpenAIEmbeddings({
    apiKey: openAIApiKey,
    model: "text-embedding-3-small"
  });
}

