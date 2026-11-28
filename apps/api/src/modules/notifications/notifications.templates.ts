import type { NotificationKind } from '@r2t/contracts';

/** Facts an alert can mention. Each kind uses some of them. */
export interface AlertData {
  jobTitle?: string;
  schoolName?: string;
  teacherName?: string;
  documentLabel?: string;
  reason?: string | null;
  jobClosed?: boolean;
  /** Interview time, already formatted for Lagos (e.g. "Tue 12 Jan, 10:00"). */
  when?: string;
  reminderKind?: '24H' | '1H';
  /** Moderation: what it was about ("your profile", "your job ...", "your message"). */
  itemKind?: 'profile' | 'job' | 'message';
  itemLabel?: string;
  /** Hidden by the system after several reports (not yet reviewed). */
  automatic?: boolean;
}

export interface RenderedAlert {
  title: string;
  body: string;
  /** Kept short (one SMS = 160 characters). */
  sms: string;
}

const job = (d: AlertData) => d.jobTitle ?? 'a job';
const item = (d: AlertData) => d.itemKind ?? 'post';
const label = (d: AlertData) => (d.itemLabel && d.itemKind !== 'profile' ? ` ("${d.itemLabel}")` : '');
const at = (d: AlertData) => (d.schoolName ? ` at ${d.schoolName}` : '');

/** The wording of every alert, in one place. Change words here; nothing else needs to change. */
export function renderAlert(kind: NotificationKind, d: AlertData): RenderedAlert {
  switch (kind) {
    case 'APPLICATION_RECEIVED':
      return { title: `New application: ${job(d)}`, body: `${d.teacherName ?? 'A teacher'} applied for ${job(d)}. Open the candidate to review their profile.`, sms: `Ready 2 Teach: new application for ${job(d)}.` };
    case 'APPLICATION_VIEWED':
      return { title: 'A school viewed your application', body: `Your application for ${job(d)}${at(d)} has been viewed.`, sms: '' };
    case 'SHORTLISTED':
      return { title: "You've been shortlisted", body: `Good news: you're on the shortlist for ${job(d)}${at(d)}.`, sms: `Ready 2 Teach: you're shortlisted for ${job(d)}${at(d)}.` };
    case 'INTERVIEW_INVITE':
      return { title: 'Interview invitation', body: `${d.schoolName ?? 'The school'} wants to interview you for ${job(d)}. They can now see your phone number and may call you to arrange it.`, sms: `Ready 2 Teach: ${d.schoolName ?? 'A school'} invites you to interview for ${job(d)}. Expect their call.` };
    case 'OFFER':
      return { title: 'You have a job offer!', body: `${d.schoolName ?? 'The school'} has offered you ${job(d)}. Accept it in My applications once you've agreed the details.`, sms: `Ready 2 Teach: job offer for ${job(d)}${at(d)}! Open the app to accept.` };
    case 'HIRED':
      return d.teacherName
        ? { title: `${d.teacherName} accepted your offer`, body: `${d.teacherName} accepted the offer for ${job(d)}. Mark the job as filled when you're done hiring.`, sms: `Ready 2 Teach: ${d.teacherName} accepted your offer for ${job(d)}.` }
        : { title: "You're hired!", body: `Congratulations, you're hired for ${job(d)}${at(d)}.`, sms: `Ready 2 Teach: congratulations, you're hired for ${job(d)}${at(d)}!` };
    case 'NOT_SELECTED':
      return {
        title: 'Application update',
        body: d.jobClosed
          ? `${d.schoolName ?? 'The school'} has closed ${job(d)}, so your application wasn't taken forward. Keep going: there are new jobs every week.`
          : `${d.schoolName ?? 'The school'} decided not to take your application for ${job(d)} forward. Keep going: there are new jobs every week.`,
        sms: '',
      };
    case 'WITHDRAWN':
      return { title: 'Application withdrawn', body: `${d.teacherName ?? 'A teacher'} withdrew their application for ${job(d)}.`, sms: '' };
    case 'NEW_MATCHING_JOB':
      return { title: `New job for you: ${job(d)}`, body: `${d.schoolName ?? 'A school'} posted ${job(d)}, and it fits your profile. Have a look and apply.`, sms: '' };
    case 'CHECK_APPROVED':
      return { title: `${d.documentLabel ?? 'Document'} approved`, body: `Your ${(d.documentLabel ?? 'document').toLowerCase()} has been verified.`, sms: '' };
    case 'CHECK_REJECTED':
      return { title: `${d.documentLabel ?? 'Document'} not approved`, body: `We couldn't approve your ${(d.documentLabel ?? 'document').toLowerCase()}: ${d.reason ?? 'please upload a clearer copy'}. You can upload a new copy any time.`, sms: '' };
    case 'BADGE_EARNED':
      return { title: "You're verified ✓", body: 'Your ID, degree and TRCN are all approved. The Verified badge now shows on your profile and applications.', sms: '' };
    case 'SCHOOL_VERIFIED':
      return { title: `${d.schoolName ?? 'Your school'} is verified ✓`, body: 'Teachers now see a verified badge on your jobs.', sms: '' };
    case 'REPORT_REVIEWED':
      return {
        title: 'We reviewed your report',
        body: `Thanks for reporting ${d.itemLabel ? `"${d.itemLabel}"` : 'this'}. Our team has looked into it and taken any action needed. To protect everyone's privacy, we don't share the outcome.`,
        sms: '',
      };
    case 'CONTENT_HIDDEN':
      return d.automatic
        ? { title: `Your ${item(d)} is hidden while we review it`, body: `Several people reported your ${item(d)}${label(d)}, so it's hidden until our team reviews it. We'll let you know when we've decided.`, sms: '' }
        : { title: `Your ${item(d)} has been hidden`, body: `Our team hid your ${item(d)}${label(d)} because it breaks the Ready 2 Teach rules. If you think this is a mistake, contact support.`, sms: '' };
    case 'CONTENT_RESTORED':
      return { title: `Your ${item(d)} is visible again`, body: `Our team reviewed your ${item(d)}${label(d)} and it's visible again. Thanks for your patience.`, sms: '' };
    case 'INTERVIEW_TIMES':
      return { title: 'Pick your interview time', body: `${d.schoolName ?? 'The school'} has offered interview times for ${job(d)}. Choose one in My applications.`, sms: '' };
    case 'INTERVIEW_BOOKED':
      return { title: `Interview booked: ${d.when ?? ''}`.trim(), body: `${d.teacherName ?? 'The teacher'} booked the interview for ${job(d)} on ${d.when ?? 'the chosen time'}.`, sms: '' };
    case 'INTERVIEW_CANCELLED':
      return { title: 'Interview cancelled', body: `The interview for ${job(d)}${d.when ? ` on ${d.when}` : ''} was cancelled${d.reason ? `: ${d.reason}` : ''}.`, sms: '' };
    case 'INTERVIEW_REMINDER':
      return {
        title: d.reminderKind === '1H' ? 'Interview in 1 hour' : 'Interview tomorrow',
        body: `Reminder: interview for ${job(d)}${d.teacherName ? ` with ${d.teacherName}` : d.schoolName ? ` at ${d.schoolName}` : ''} on ${d.when ?? 'the booked time'}.`,
        sms: '',
      };
    case 'NEW_MESSAGE':
      return {
        title: `New message about ${job(d)}`,
        body: `${d.teacherName ?? d.schoolName ?? 'Someone'} sent you a message about ${job(d)}. Reply in Ready 2 Teach.`,
        sms: '',
      };
    case 'SCHOOL_NOT_VERIFIED':
      return { title: 'School verification not approved', body: `We couldn't verify ${d.schoolName ?? 'your school'}: ${d.reason ?? 'please check the CAC details'}. You can request again from your dashboard.`, sms: '' };
  }
}
