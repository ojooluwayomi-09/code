import { Inject, Injectable } from '@nestjs/common';
import type { SessionUser, StartPhoneVerificationResponse } from '@r2t/contracts';
import { InjectConfig, type AppConfig } from '../../../core/config/config.module';
import { Clock } from '../../../core/time/clock';
import { SMS_PORT, type SmsPort } from '../../../integrations';
import { otpExpired, otpInvalid, otpRateLimited, otpTooManyAttempts, phoneInUse } from '../identity.errors';
import { IDENTITY_CONFIG } from '../identity.config';
import { toSessionUser } from '../identity.mapper';
import { OtpRepository } from '../infrastructure/otp.repository';
import { generateOtp, hashOtp, safeEqualHex } from '../infrastructure/secrets';
import { UsersRepository } from '../infrastructure/users.repository';

/** Text a code to the number to prove it's yours. Limits: one per minute, five per hour, per number. */
@Injectable()
export class StartPhoneVerificationUseCase {
  constructor(
    private readonly otps: OtpRepository,
    private readonly users: UsersRepository,
    @Inject(SMS_PORT) private readonly sms: SmsPort,
    private readonly clock: Clock,
    @InjectConfig() private readonly config: AppConfig,
  ) {}

  async execute(userId: string, phone: string): Promise<StartPhoneVerificationResponse> {
    const owner = await this.users.findByPhone(phone);
    if (owner && owner.id !== userId) throw phoneInUse();
    const now = this.clock.now();
    const latest = await this.otps.latest(phone);
    if (latest) {
      const sinceLastSec = Math.floor((now.getTime() - latest.createdAt.getTime()) / 1000);
      if (sinceLastSec < IDENTITY_CONFIG.otpResendSeconds) throw otpRateLimited(IDENTITY_CONFIG.otpResendSeconds - sinceLastSec);
    }
    if ((await this.otps.countSince(phone, new Date(now.getTime() - 3_600_000))) >= IDENTITY_CONFIG.otpMaxPerHour) throw otpRateLimited(3600);

    const code = generateOtp();
    await this.otps.create(phone, userId, hashOtp(phone, code, this.config.OTP_HASH_SECRET), new Date(now.getTime() + IDENTITY_CONFIG.otpTtlSeconds * 1000));
    await this.sms.send(phone, `Your Ready 2 Teach code is ${code}. It expires in ${IDENTITY_CONFIG.otpTtlSeconds / 60} minutes. Never share it.`);
    return { expiresInSeconds: IDENTITY_CONFIG.otpTtlSeconds, resendInSeconds: IDENTITY_CONFIG.otpResendSeconds };
  }
}

@Injectable()
export class ConfirmPhoneUseCase {
  constructor(private readonly otps: OtpRepository, private readonly users: UsersRepository, private readonly clock: Clock, @InjectConfig() private readonly config: AppConfig) {}

  async execute(userId: string, phone: string, code: string): Promise<SessionUser> {
    const now = this.clock.now();
    const challenge = await this.otps.latestActive(phone, userId, now);
    if (!challenge) throw otpExpired();
    if (challenge.attempts >= IDENTITY_CONFIG.otpMaxAttempts) throw otpTooManyAttempts();
    if (!safeEqualHex(challenge.codeHash, hashOtp(phone, code, this.config.OTP_HASH_SECRET))) {
      await this.otps.incrementAttempts(challenge.id);
      throw otpInvalid();
    }
    await this.otps.consume(challenge.id);
    const user = await this.users.setVerifiedPhone(userId, phone, now);
    if (!user) throw phoneInUse();
    return toSessionUser(user);
  }
}
