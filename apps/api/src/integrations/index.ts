// Modules import PORTS from here, never concrete *.adapter.ts files (checked by dependency-cruiser).
export { SMS_PORT, type SmsPort } from './sms/sms.port';
export { SmsModule } from './sms/sms.module';
export { STORAGE_PORT, type StoragePort, type StorageBucket } from './storage/storage.port';
export { StorageModule } from './storage/storage.module';
export { EMAIL_PORT, type EmailPort, type EmailMessage } from './email/email.port';
export { EmailModule } from './email/email.module';
export { GOOGLE_OAUTH, type GoogleOAuthPort, type GoogleAccount } from './google/google-oauth';
export { GoogleModule } from './google/google.module';
