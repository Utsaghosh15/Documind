import { ChatOpenAI } from "@langchain/openai";

export function createLLM(openAIApiKey: string) {
  return new ChatOpenAI({
    apiKey: openAIApiKey,
    model: "gpt-4o-mini",
    temperature: 0.2
  });
}

