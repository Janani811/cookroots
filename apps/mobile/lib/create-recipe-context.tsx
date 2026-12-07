import { createContext, ReactNode, useContext, useState } from "react";

export interface CreateRecipeState {
  inputMethod: "text" | "voice" | "manual";
  recipeText: string;
  language: string;
  title: string;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
  ingredients: Array<{ name: string; quantity: string }>;
  steps: Array<{ stepNumber: number; instructionText: string }>;
  cookingTimeMinutes: number | null;
}

const initialState: CreateRecipeState = {
  inputMethod: "text",
  recipeText: "",
  language: "auto",
  title: "",
  description: "",
  difficulty: "medium",
  tags: [],
  ingredients: [],
  steps: [],
  cookingTimeMinutes: null,
};

/** The subset of state that represents "the recipe itself", as opposed to
 * input-method bookkeeping (recipeText/language/inputMethod). */
const blankRecipeFields: Pick<
  CreateRecipeState,
  "title" | "description" | "difficulty" | "tags" | "ingredients" | "steps" | "cookingTimeMinutes"
> = {
  title: "",
  description: "",
  difficulty: "medium",
  tags: [],
  ingredients: [],
  steps: [],
  cookingTimeMinutes: null,
};

interface CreateRecipeContextValue {
  state: CreateRecipeState;
  update: (updates: Partial<CreateRecipeState>) => void;
  reset: () => void;
  /** Clears only the recipe content (title/ingredients/steps/etc.), leaving
   * recipeText/language/inputMethod alone — for the "Reset" button on the
   * preview screen, which stays on that screen rather than starting over. */
  resetRecipeFields: () => void;
}

const CreateRecipeContext = createContext<CreateRecipeContextValue | null>(null);

export function CreateRecipeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CreateRecipeState>(initialState);

  function update(updates: Partial<CreateRecipeState>) {
    setState((s) => ({ ...s, ...updates }));
  }

  function reset() {
    setState(initialState);
  }

  function resetRecipeFields() {
    setState((s) => ({ ...s, ...blankRecipeFields }));
  }

  return (
    <CreateRecipeContext.Provider value={{ state, update, reset, resetRecipeFields }}>
      {children}
    </CreateRecipeContext.Provider>
  );
}

export function useCreateRecipe() {
  const ctx = useContext(CreateRecipeContext);
  if (!ctx) throw new Error("useCreateRecipe must be used within CreateRecipeProvider");
  return ctx;
}
