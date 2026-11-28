import { ErrorCode } from '@r2t/contracts';
import type { SlotProblem } from '@r2t/domain';
import { AppError } from '../../core/http/app-error';

export const interviewNotFound = () => new AppError(ErrorCode.INTERVIEW_NOT_FOUND, 404, 'Interview not found');
export const notAllowed = (why: string) => new AppError(ErrorCode.INTERVIEW_NOT_ALLOWED, 409, why);

const SLOT_TEXT: Record<Exclude<SlotProblem, 'NONE'>, string> = {
  TOO_MANY: 'Offer between 1 and 5 times.',
  TOO_SOON: 'Times must be at least an hour from now.',
  TOO_FAR: 'Times must be within the next 60 days.',
  DUPLICATE: 'The same time is listed twice.',
  OVERLAP: 'Two times overlap. Space them at least the interview length apart.',
};
export const invalidSlots = (p: Exclude<SlotProblem, 'NONE'>) =>
  new AppError(ErrorCode.INVALID_SLOTS, 422, SLOT_TEXT[p], [{ path: 'slots', message: SLOT_TEXT[p] }]);
