import type {
  StructuredRecipe,
  RecipeImprovementResult,
  HealthClassification,
  TranslatedRecipeContent,
  RecipeSummaryContent,
} from "@repo/types";

import {
  structureRecipePrompt,
  improveRecipePrompt,
  normalizeIngredientsPrompt,
  classifyHealthPrompt,
  transcribeAudioPrompt,
  polishStepPrompt,
  translateRecipePrompt,
  summarizeRecipePrompt,
} from "./prompts";

import {
  GoogleGenerativeAI,
  GenerativeModel,
} from "@google/generative-ai";
import { withRetry, isRetryableAiError } from "./retry";

export interface AiClientConfig {
  apiKey: string;
  /** Model to fall back to if the primary model is overloaded (429/5xx). */
  fallbackModel?: string;
}

const DEFAULT_FALLBACK_MODEL = "gemini-2.0-flash";

function parseJsonFromAi<T>(text: string): T {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const jsonStr = fence?.[1]?.trim() ?? trimmed;
  return JSON.parse(jsonStr) as T;
}

export class AiClient {
  private model: GenerativeModel;
  private fallbackModel: GenerativeModel;

  constructor(config: AiClientConfig) {
    const genAI = new GoogleGenerativeAI(config.apiKey);

    this.model = genAI.getGenerativeModel({
      model: "gemini-3.5-flash",
    });
    this.fallbackModel = genAI.getGenerativeModel({
      model: config.fallbackModel ?? DEFAULT_FALLBACK_MODEL,
    });
  }

  /**
   * Runs a request against the primary model, retrying transient failures.
   * If it's still overloaded after retries, falls back to a second model —
   * a different capacity pool at Google, so a demand spike on one model
   * doesn't have to fail the whole request.
   */
  private async generate(request: Parameters<GenerativeModel["generateContent"]>[0]) {
    try {
      return await withRetry(() => this.model.generateContent(request));
    } catch (err) {
      if (!isRetryableAiError(err)) throw err;
      return withRetry(() => this.fallbackModel.generateContent(request), { retries: 1 });
    }
  }

  async structureRecipe(
    userText: string,
    language?: string
  ): Promise<StructuredRecipe> {
    const result = await this.generate(structureRecipePrompt(userText, language));

    const text = result.response.text();
    if (!text) throw new Error("Empty AI response");

    return parseJsonFromAi<StructuredRecipe>(text);
  }

  async improveRecipe(
    recipe: StructuredRecipe,
    language?: string
  ): Promise<RecipeImprovementResult> {
    const result = await this.generate(improveRecipePrompt(recipe, language));

    const text = result.response.text();
    if (!text) throw new Error("Empty AI response");

    const parsed = parseJsonFromAi<{
      improved: StructuredRecipe;
      changes: string[];
    }>(text);

    return {
      original: recipe,
      improved: parsed.improved,
      changes: parsed.changes,
    };
  }

  async normalizeIngredients(
    ingredients: string[]
  ): Promise<{ original: string; normalized: string }[]> {
    const result = await this.generate(normalizeIngredientsPrompt(ingredients));

    const text = result.response.text();
    if (!text) throw new Error("Empty AI response");

    const parsed = parseJsonFromAi<{ ingredients: { original: string; normalized: string }[] }>(text);

    return parsed.ingredients;
  }

  async transcribeAudio(
    audioBase64: string,
    mimeType: string,
    language?: string
  ): Promise<string> {
    const result = await this.generate([
      { text: transcribeAudioPrompt(language) },
      { inlineData: { mimeType, data: audioBase64 } },
    ]);

    return result.response.text().trim();
  }

  async polishStep(text: string, language?: string): Promise<string> {
    const result = await this.generate(polishStepPrompt(text, language));

    return result.response.text().trim();
  }

  async translateRecipe(
    recipe: StructuredRecipe,
    targetLanguage: string
  ): Promise<TranslatedRecipeContent> {
    const result = await this.generate(translateRecipePrompt(recipe, targetLanguage));

    const text = result.response.text();
    if (!text) throw new Error("Empty AI response");

    return parseJsonFromAi<TranslatedRecipeContent>(text);
  }

  async summarizeRecipe(recipe: StructuredRecipe): Promise<RecipeSummaryContent> {
    const result = await this.generate(summarizeRecipePrompt(recipe));

    const text = result.response.text();
    if (!text) throw new Error("Empty AI response");

    return parseJsonFromAi<RecipeSummaryContent>(text);
  }

  async classifyHealth(recipe: StructuredRecipe): Promise<HealthClassification> {
    const result = await this.generate(classifyHealthPrompt(recipe));

    const text = result.response.text();
    if (!text) throw new Error("Empty AI response");

    return parseJsonFromAi<HealthClassification>(text);
  }
}
