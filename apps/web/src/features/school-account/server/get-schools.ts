import 'server-only';
import { schoolRoutes, type School } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

export async function getMySchools(): Promise<School[]> {
  return serverApi.call(schoolRoutes.listMine);
}

/** MVP: one school per account. Multi-school switching comes later. */
export async function getMyPrimarySchool(): Promise<School | null> {
  return (await getMySchools())[0] ?? null;
}
