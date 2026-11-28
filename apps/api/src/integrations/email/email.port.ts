export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Anything that can send an email. Business code injects EMAIL_PORT, never a provider. */
export interface EmailPort {
  send(message: EmailMessage): Promise<{ providerRef: string }>;
}
export const EMAIL_PORT = Symbol('EMAIL_PORT');
