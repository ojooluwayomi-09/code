import type { School, StateCode } from '@r2t/contracts';
import type { MembershipRecord } from './schools.types';

export const toSchoolView = ({ school: s, role }: MembershipRecord): School => ({
  id: s.id,
  slug: s.slug,
  name: s.name,
  location: { stateCode: s.stateCode as StateCode, lga: s.lga },
  addressLine: s.addressLine,
  curricula: s.curricula,
  levels: s.levels,
  phone: s.phone,
  email: s.email,
  website: s.website,
  description: s.description,
  verificationStatus: s.verificationStatus,
  cacNumber: s.cacNumber,
  hasCacDocument: s.cacDocumentAssetId !== null,
  verificationNote: s.verificationStatus === 'REJECTED' ? s.verificationNote : null,
  myRole: role,
  createdAt: s.createdAt.toISOString(),
});
