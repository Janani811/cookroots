import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { transformTag, transformTags } from '../tags';

export class IngredientDto {
  @IsString()
  name!: string;

  @IsString()
  quantity!: string;
}

export class StepDto {
  @IsInt()
  @Min(1)
  stepNumber!: number;

  @IsString()
  instructionText!: string;

  @IsOptional()
  @IsString()
  audioUrl?: string;
}

export class CreateRecipeDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  rawInput?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngredientDto)
  ingredients!: IngredientDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StepDto)
  steps!: StepDto[];

  @IsOptional()
  @IsInt()
  cookingTimeMinutes?: number;

  @IsOptional()
  @IsEnum(['easy', 'medium', 'hard'])
  difficulty?: 'easy' | 'medium' | 'hard';

  @IsOptional()
  @Transform(transformTags)
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsEnum(['draft', 'published'])
  status?: 'draft' | 'published';

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsEnum(['private', 'public'])
  visibility?: 'private' | 'public';
}

export class UpdateRecipeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngredientDto)
  ingredients?: IngredientDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StepDto)
  steps?: StepDto[];

  @IsOptional()
  @IsInt()
  cookingTimeMinutes?: number;

  @IsOptional()
  @IsEnum(['easy', 'medium', 'hard'])
  difficulty?: 'easy' | 'medium' | 'hard';

  @IsOptional()
  @Transform(transformTags)
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsEnum(['draft', 'published'])
  status?: 'draft' | 'published';

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsEnum(['private', 'public'])
  visibility?: 'private' | 'public';
}

export class SearchRecipesDto {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  search?: string;

  /** Exact (normalised) tag match, so "Vegan" and "vegan" are the same filter. */
  @IsOptional()
  @Transform(transformTag)
  @IsString()
  tag?: string;

  @IsOptional()
  @IsEnum(['easy', 'medium', 'hard'])
  difficulty?: 'easy' | 'medium' | 'hard';

  @IsOptional()
  @IsUUID()
  createdBy?: string;

  /** Only recipes carrying this health badge (e.g. "vegan"). */
  @IsOptional()
  @IsEnum(['healthy', 'high_protein', 'low_calorie', 'vegan', 'vegetarian'])
  badge?: 'healthy' | 'high_protein' | 'low_calorie' | 'vegan' | 'vegetarian';

  /** Only recipes that take at most this many minutes (recipes without a time are excluded). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440)
  maxMinutes?: number;

  /** Optional paging for "Load more"; defaults to page 1 of 60 (see findAll). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class RecipeIdParamDto {
  @IsUUID()
  id!: string;
}

export class TranslateRecipeDto {
  @IsString()
  language!: string;
}

export class MatchIngredientsDto {
  @IsArray()
  @IsString({ each: true })
  ingredients!: string[];
}

export class TagStatsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}
