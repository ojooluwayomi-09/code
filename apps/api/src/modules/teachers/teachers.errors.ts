import { ErrorCode, MAX_PORTFOLIO_ITEMS } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const profileNotFound = () => new AppError(ErrorCode.PROFILE_NOT_FOUND, 404, 'Teacher profile not found');
export const portfolioFull = () =>
  new AppError(ErrorCode.PORTFOLIO_FULL, 409, `You can add up to ${MAX_PORTFOLIO_ITEMS} portfolio items. Remove one to add another.`);
export const portfolioItemNotFound = () => new AppError(ErrorCode.NOT_FOUND, 404, 'Portfolio item not found');
