import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { APP_CONFIG, type AppConfig } from '../../core/config/config.module';
import { SESSION_VERIFIER } from '../../core/security/auth-user';
import { AuthController } from './api/auth.controller';
import { IdentityHousekeepingJob } from './housekeeping.job';
import { IdentityFacade } from './identity.facade';
import { AccessTokenService } from './infrastructure/access-token.service';
import { AuthTokensRepository } from './infrastructure/auth-tokens.repository';
import { OtpRepository } from './infrastructure/otp.repository';
import { SessionsRepository } from './infrastructure/sessions.repository';
import { SuspendedUsers } from './infrastructure/suspended-users';
import { UsersRepository } from './infrastructure/users.repository';
import { AcceptTermsUseCase, ChooseRolesUseCase, GetMeUseCase } from './use-cases/account.use-cases';
import { AuthEmails } from './use-cases/auth-emails';
import { GoogleSignInUseCase } from './use-cases/google.use-case';
import { LogoutUseCase } from './use-cases/logout.use-case';
import {
  ForgotPasswordUseCase, ResendEmailVerificationUseCase, ResetPasswordUseCase, SignInUseCase, SignUpUseCase, VerifyEmailUseCase,
} from './use-cases/password-auth.use-cases';
import { ConfirmPhoneUseCase, StartPhoneVerificationUseCase } from './use-cases/phone.use-cases';
import { RefreshSessionUseCase } from './use-cases/refresh-session.use-case';
import { StartSession } from './use-cases/start-session';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({ secret: config.JWT_ACCESS_SECRET }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    UsersRepository, OtpRepository, SessionsRepository, AuthTokensRepository, AccessTokenService, SuspendedUsers, StartSession, AuthEmails,
    SignUpUseCase, SignInUseCase, ForgotPasswordUseCase, ResetPasswordUseCase, VerifyEmailUseCase, ResendEmailVerificationUseCase,
    StartPhoneVerificationUseCase, ConfirmPhoneUseCase, GoogleSignInUseCase,
    RefreshSessionUseCase, LogoutUseCase, GetMeUseCase, AcceptTermsUseCase, ChooseRolesUseCase,
    IdentityFacade, IdentityHousekeepingJob,
    { provide: SESSION_VERIFIER, useExisting: AccessTokenService },
  ],
  exports: [IdentityFacade, SESSION_VERIFIER],
})
export class IdentityModule {}
