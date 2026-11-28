import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import {
  teacherRoutes as routes, type AddPortfolioItem, type PublicTeacherProfile, type SaveTeacherProfile, type SetAsset, type TeacherProfile,
} from '@r2t/contracts';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, Public, Roles, type AuthUser } from '../../../core/security';
import { AddPortfolioItemUseCase, RemovePortfolioItemUseCase, SetProfileMediaUseCase } from '../use-cases/files.use-cases';
import { GetMyProfileUseCase, GetPublicProfileUseCase, SaveMyProfileUseCase } from '../use-cases/profile.use-cases';

@Controller()
export class TeachersController {
  constructor(
    private readonly getMine: GetMyProfileUseCase,
    private readonly saveMine: SaveMyProfileUseCase,
    private readonly getPublic: GetPublicProfileUseCase,
    private readonly setMedia: SetProfileMediaUseCase,
    private readonly addItem: AddPortfolioItemUseCase,
    private readonly removeItem: RemovePortfolioItemUseCase,
  ) {}

  @Roles('TEACHER')
  @Get(routes.getMine.path)
  async mine(@CurrentUser() user: AuthUser): Promise<{ profile: TeacherProfile | null }> {
    return { profile: await this.getMine.execute(user.id) };
  }

  @Roles('TEACHER')
  @Put(routes.saveMine.path)
  save(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.saveMine.body)) body: SaveTeacherProfile): Promise<TeacherProfile> {
    return this.saveMine.execute(user.id, body);
  }

  @Roles('TEACHER')
  @Put(routes.setPhoto.path)
  setPhoto(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.setPhoto.body)) body: SetAsset): Promise<TeacherProfile> {
    return this.setMedia.execute(user.id, 'photo', body.assetId);
  }

  @Roles('TEACHER')
  @Put(routes.setVideo.path)
  setVideo(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.setVideo.body)) body: SetAsset): Promise<TeacherProfile> {
    return this.setMedia.execute(user.id, 'video', body.assetId);
  }

  @Roles('TEACHER')
  @Post(routes.addPortfolioItem.path)
  addPortfolioItem(
    @CurrentUser() user: AuthUser,
    @Body(new ZodBody(routes.addPortfolioItem.body)) body: AddPortfolioItem,
  ): Promise<TeacherProfile> {
    return this.addItem.execute(user.id, body);
  }

  @Roles('TEACHER')
  @Delete(routes.removePortfolioItem.path)
  removePortfolioItem(@CurrentUser() user: AuthUser, @Param('itemId', ParseUUIDPipe) itemId: string): Promise<TeacherProfile> {
    return this.removeItem.execute(user.id, itemId);
  }

  @Public()
  @Get(routes.publicProfile.path)
  publicProfile(@Param('slug') slug: string): Promise<PublicTeacherProfile> {
    return this.getPublic.execute(slug);
  }
}
