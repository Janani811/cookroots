import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { CollectionNameDto } from './dto/saved.dto';
import { SavedService } from './saved.service';

/** Bookmarks: GET /saved, GET|POST|DELETE /saved/:recipeId */
@Controller('saved')
@UseGuards(JwtAuthGuard)
export class SavedController {
  constructor(private readonly savedService: SavedService) {}

  @Get()
  list(@CurrentUser() userId: string) {
    return this.savedService.listSaved(userId);
  }

  /** Just the IDs, so list screens can show filled/empty bookmarks cheaply. */
  // Declared before ':recipeId' so "ids" isn't parsed as a recipe UUID.
  @Get('ids')
  ids(@CurrentUser() userId: string) {
    return this.savedService.listSavedIds(userId);
  }

  @Get(':recipeId')
  state(
    @Param('recipeId', ParseUUIDPipe) recipeId: string,
    @CurrentUser() userId: string,
  ) {
    return this.savedService.getState(recipeId, userId);
  }

  @Post(':recipeId')
  save(
    @Param('recipeId', ParseUUIDPipe) recipeId: string,
    @CurrentUser() userId: string,
  ) {
    return this.savedService.save(recipeId, userId);
  }

  @Delete(':recipeId')
  unsave(
    @Param('recipeId', ParseUUIDPipe) recipeId: string,
    @CurrentUser() userId: string,
  ) {
    return this.savedService.unsave(recipeId, userId);
  }
}

/** Collections: CRUD plus PUT|DELETE /collections/:id/recipes/:recipeId */
@Controller('collections')
@UseGuards(JwtAuthGuard)
export class CollectionsController {
  constructor(private readonly savedService: SavedService) {}

  @Get()
  list(@CurrentUser() userId: string) {
    return this.savedService.listCollections(userId);
  }

  @Post()
  create(@Body() dto: CollectionNameDto, @CurrentUser() userId: string) {
    return this.savedService.createCollection(userId, dto.name);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() userId: string) {
    return this.savedService.getCollection(id, userId);
  }

  @Patch(':id')
  rename(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CollectionNameDto,
    @CurrentUser() userId: string,
  ) {
    return this.savedService.renameCollection(id, userId, dto.name);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() userId: string,
  ) {
    return this.savedService.deleteCollection(id, userId);
  }

  @Put(':id/recipes/:recipeId')
  addRecipe(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipeId', ParseUUIDPipe) recipeId: string,
    @CurrentUser() userId: string,
  ) {
    return this.savedService.addToCollection(id, recipeId, userId);
  }

  @Delete(':id/recipes/:recipeId')
  removeRecipe(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('recipeId', ParseUUIDPipe) recipeId: string,
    @CurrentUser() userId: string,
  ) {
    return this.savedService.removeFromCollection(id, recipeId, userId);
  }
}
