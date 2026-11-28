import { z } from 'zod';
import { Curriculum } from './curricula';
import { EducationLevel, SchoolLevel } from './levels';
import { LGAS, STATES, type StateCode } from './locations';
import { SUBJECTS } from './subjects';

export const CurriculumSchema = z.enum(Object.values(Curriculum) as [Curriculum, ...Curriculum[]]);
export const SchoolLevelSchema = z.enum(Object.values(SchoolLevel) as [SchoolLevel, ...SchoolLevel[]]);
export const EducationLevelSchema = z.enum(Object.values(EducationLevel) as [EducationLevel, ...EducationLevel[]]);
export const SubjectCodeSchema = z.enum(SUBJECTS.map((s) => s.code) as [string, ...string[]]);
export const StateCodeSchema = z.enum(STATES.map((s) => s.code) as [StateCode, ...StateCode[]]);

/** State + LGA, where the LGA must belong to the state (only states with LGA data can be chosen). */
export const LocationSchema = z
  .object({ stateCode: StateCodeSchema, lga: z.string().min(1) })
  .refine((l) => LGAS[l.stateCode]?.includes(l.lga) ?? false, { message: 'Choose an LGA in this state', path: ['lga'] });
export type Location = z.infer<typeof LocationSchema>;
