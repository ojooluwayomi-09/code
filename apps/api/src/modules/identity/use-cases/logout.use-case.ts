import { Injectable } from '@nestjs/common';
import { hashToken } from '../infrastructure/secrets';
import { SessionsRepository } from '../infrastructure/sessions.repository';

@Injectable()
export class LogoutUseCase {
  constructor(private readonly sessions: SessionsRepository) {}

  async execute(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.sessions.revokeByTokenHash(hashToken(refreshToken));
  }
}
