import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { AiClient, isRetryableAiError } from '@repo/ai';
import type { StructuredRecipe } from '@repo/types';

@Injectable()
export class AiService {
  constructor(private readonly aiClient: AiClient) {}

  /**
   * The client already retries transient Gemini errors (429/5xx) a couple
   * times with backoff — see `withRetry` in `@repo/ai`. If it's still
   * failing after that, it's a real, possibly extended outage (this is
   * exactly what surfaced as a raw 500 with no useful message the first
   * time Gemini had a capacity spike). Map it to a 503 with guidance
   * instead of letting Nest's default handler return a bare "Internal
   * server error" — and point at manual entry, which doesn't depend on AI
   * at all, as the immediate workaround.
   */
  private async wrap<T>(promise: Promise<T>): Promise<T> {
    try {
      return await promise;
    } catch (err) {
      if (isRetryableAiError(err)) {
        throw new ServiceUnavailableException(
          'The AI service is temporarily overloaded. Please try again in a minute, or use "Write It Yourself" to skip AI and enter the recipe manually.',
        );
      }
      throw err;
    }
  }

  structureRecipe(text: string, language?: string) {
    return this.wrap(this.aiClient.structureRecipe(text, language));
  }

  improveRecipe(recipe: StructuredRecipe, language?: string) {
    return this.wrap(this.aiClient.improveRecipe(recipe, language));
  }

  normalizeIngredients(ingredients: string[]) {
    return this.wrap(this.aiClient.normalizeIngredients(ingredients));
  }

  classifyHealth(recipe: StructuredRecipe) {
    return this.wrap(this.aiClient.classifyHealth(recipe));
  }

  transcribeAudio(audioBase64: string, mimeType: string, language?: string) {
    return this.wrap(
      this.aiClient.transcribeAudio(audioBase64, mimeType, language),
    );
  }

  polishStep(text: string, language?: string) {
    return this.wrap(this.aiClient.polishStep(text, language));
  }

  translateRecipe(recipe: StructuredRecipe, targetLanguage: string) {
    return this.wrap(this.aiClient.translateRecipe(recipe, targetLanguage));
  }

  summarizeRecipe(recipe: StructuredRecipe) {
    return this.wrap(this.aiClient.summarizeRecipe(recipe));
  }
}
