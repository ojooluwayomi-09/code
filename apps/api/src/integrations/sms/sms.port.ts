/** Anything that can send a text message to a Nigerian phone number. */
export interface SmsPort {
  send(to: string, message: string): Promise<{ providerRef: string }>;
}
export const SMS_PORT = Symbol('SMS_PORT');
