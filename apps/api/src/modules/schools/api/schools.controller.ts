import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { schoolRoutes as routes, type RequestSchoolVerification, type SaveSchool, type School } from '@r2t/contracts';
import { ZodBody } from '../../../core/http/zod-body.pipe';
import { CurrentUser, Roles, type AuthUser } from '../../../core/security';
import {
  CreateSchoolUseCase, ListMySchoolsUseCase, RequestSchoolVerificationUseCase, UpdateSchoolUseCase,
} from '../use-cases/school.use-cases';

@Roles('SCHOOL_MEMBER')
@Controller()
export class SchoolsController {
  constructor(
    private readonly listMine: ListMySchoolsUseCase,
    private readonly createSchool: CreateSchoolUseCase,
    private readonly updateSchool: UpdateSchoolUseCase,
    private readonly requestVerification: RequestSchoolVerificationUseCase,
  ) {}

  @Get(routes.listMine.path)
  mine(@CurrentUser() user: AuthUser): Promise<School[]> {
    return this.listMine.execute(user.id);
  }

  @Post(routes.create.path)
  create(@CurrentUser() user: AuthUser, @Body(new ZodBody(routes.create.body)) body: SaveSchool): Promise<School> {
    return this.createSchool.execute(user.id, body);
  }

  @Put(routes.update.path)
  update(
    @CurrentUser() user: AuthUser,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Body(new ZodBody(routes.update.body)) body: SaveSchool,
  ): Promise<School> {
    return this.updateSchool.execute(user.id, schoolId, body);
  }

  @Post(routes.requestVerification.path)
  verify(
    @CurrentUser() user: AuthUser,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Body(new ZodBody(routes.requestVerification.body)) body: RequestSchoolVerification,
  ): Promise<School> {
    return this.requestVerification.execute(user.id, schoolId, body);
  }
}
