import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DbModule } from '../db';
import { RecipesModule } from '../recipes/recipes.module';
import { CollectionsController, SavedController } from './saved.controller';
import { SavedService } from './saved.service';

@Module({
  imports: [DbModule, AuthModule, RecipesModule],
  controllers: [SavedController, CollectionsController],
  providers: [SavedService],
})
export class SavedModule {}
