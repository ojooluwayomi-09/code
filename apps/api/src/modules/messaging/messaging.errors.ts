import { ErrorCode } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';

export const conversationNotFound = () => new AppError(ErrorCode.CONVERSATION_NOT_FOUND, 404, 'Conversation not found');
export const conversationClosed = () => new AppError(ErrorCode.CONVERSATION_CLOSED, 409, 'This application has ended, so the chat is read-only.');
