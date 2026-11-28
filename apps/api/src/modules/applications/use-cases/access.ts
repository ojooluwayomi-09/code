import { Injectable } from '@nestjs/common';
import { SchoolsFacade } from '../../schools';
import { APPLICATION_PERMISSIONS } from '../applications.config';
import { applicationNotFound, notAllowedForApplications } from '../applications.errors';
import type { ApplicationRecord } from '../applications.types';
import { ApplicationsRepository } from '../infrastructure/applications.repository';

/** Resource checks shared by the school-side use cases. */
@Injectable()
export class ApplicationAccess {
  constructor(private readonly schools: SchoolsFacade, private readonly applications: ApplicationsRepository) {}

  /** Can this user manage candidates for this school? Non-members get "not found". */
  async requireSchool(userId: string, schoolId: string, notFound: () => Error = applicationNotFound): Promise<void> {
    const role = await this.schools.roleOf(userId, schoolId);
    if (!role) throw notFound();
    if (!(APPLICATION_PERMISSIONS.manage as readonly string[]).includes(role)) throw notAllowedForApplications();
  }

  async requireForSchool(userId: string, applicationId: string): Promise<ApplicationRecord> {
    const app = await this.applications.findById(applicationId);
    if (!app) throw applicationNotFound();
    await this.requireSchool(userId, app.schoolId);
    return app;
  }
}
