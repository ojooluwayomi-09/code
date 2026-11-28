export type Side = 'TEACHER' | 'SCHOOL';

export interface ConversationRecord {
  id: string;
  applicationId: string;
  jobId: string;
  schoolId: string;
  teacherId: string;
  lastMessageAt: Date | null;
  lastTeacherMessageAt: Date | null;
  lastSchoolMessageAt: Date | null;
  teacherLastReadAt: Date | null;
  schoolLastReadAt: Date | null;
  teacherRemindedAt: Date | null;
  schoolRemindedAt: Date | null;
}

export interface MessageRecord {
  id: string;
  senderUserId: string;
  side: Side;
  body: string;
  masked: boolean;
  /** Removed by the review team (the text is kept for the record, never shown). */
  removedAt: Date | null;
  createdAt: Date;
}
