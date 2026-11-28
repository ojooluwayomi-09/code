import type { Curriculum, SchoolLevel, SchoolMemberRole, SchoolVerificationStatus } from '@r2t/contracts';

export interface SchoolRecord {
  id: string;
  slug: string;
  name: string;
  stateCode: string;
  lga: string;
  addressLine: string;
  curricula: Curriculum[];
  levels: SchoolLevel[];
  phone: string | null;
  email: string | null;
  website: string | null;
  description: string | null;
  verificationStatus: SchoolVerificationStatus;
  cacNumber: string | null;
  cacDocumentAssetId: string | null;
  verificationNote: string | null;
  verificationRequestedAt: Date | null;
  createdAt: Date;
}

export interface MembershipRecord {
  school: SchoolRecord;
  role: SchoolMemberRole;
}
