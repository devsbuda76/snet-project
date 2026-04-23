import { supabase } from '@/lib/supabase';

/**
 * Send emails via the Supabase Edge Function (Resend-powered).
 *
 * Setup:
 *  1. Deploy:  supabase functions deploy send-email --no-verify-jwt
 *  2. Secret:  supabase secrets set RESEND_API_KEY=re_your_key_here
 *  3. Add verified domain in Resend dashboard (sakaratechsolutions.co.za)
 */
export async function sendEmail(payload: {
  to: string[];
  subject: string;
  html: string;
  schoolId?: string;
  type?: string;
}) {
  const { data, error } = await supabase.functions.invoke('send-email', {
    body: payload,
  });

  if (error) throw new Error(error.message);
  return data as { success: boolean; sent: number; errors: string[] };
}

/**
 * Fetch all unique parent emails for a given school.
 * Pulls from `students.parent_email` (the enrolment form field).
 */
export async function getParentEmails(schoolId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('students')
    .select('parent_email')
    .eq('school_id', schoolId)
    .neq('parent_email', '');

  if (error) throw new Error(error.message);

  // Deduplicate
  const unique = [...new Set((data || []).map(r => r.parent_email).filter(Boolean))];
  return unique;
}

/**
 * Build a styled HTML email for a school announcement.
 */
export function buildAnnouncementEmail(title: string, content: string, author: string, schoolName: string) {
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 0;">
      <div style="background: #2563eb; padding: 24px 28px; border-radius: 12px 12px 0 0;">
        <h2 style="color: #fff; margin: 0; font-size: 18px; font-weight: 700;">
          📢 ${escapeHtml(title)}
        </h2>
        <p style="color: rgba(255,255,255,0.7); margin: 6px 0 0; font-size: 12px;">
          ${escapeHtml(schoolName)} &middot; School Announcement
        </p>
      </div>
      <div style="background: #f8fafc; padding: 28px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0 0 20px; white-space: pre-line;">
          ${escapeHtml(content)}
        </p>
        <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 16px;">
          <p style="color: #94a3b8; font-size: 12px; margin: 0;">
            Posted by <strong style="color: #475569;">${escapeHtml(author)}</strong>
          </p>
        </div>
      </div>
      <p style="color: #94a3b8; font-size: 10px; text-align: center; margin: 16px 0 0;">
        Sent via <strong>Snet</strong> &middot; School Management Platform
      </p>
    </div>
  `;
}

/**
 * Fetch parent emails filtered by grade(s).
 */
export async function getParentEmailsByGrade(schoolId: string, grades: string[]): Promise<string[]> {
  const { data, error } = await supabase
    .from('students')
    .select('parent_email, grade')
    .eq('school_id', schoolId)
    .neq('parent_email', '')
    .in('grade', grades);

  if (error) throw new Error(error.message);
  const unique = [...new Set((data || []).map(r => r.parent_email).filter(Boolean))];
  return unique;
}

/**
 * Fetch distinct grades for a school.
 */
export async function getSchoolGrades(schoolId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('students')
    .select('grade')
    .eq('school_id', schoolId)
    .neq('grade', '');

  if (error) throw new Error(error.message);
  const unique = [...new Set((data || []).map(r => r.grade).filter(Boolean))].sort();
  return unique;
}

/**
 * Fetch email logs for a school.
 */
export async function getEmailLogs(schoolId: string) {
  const { data, error } = await supabase
    .from('email_logs')
    .select('*')
    .eq('school_id', schoolId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw new Error(error.message);
  return data || [];
}

/**
 * Build a general-purpose styled HTML email.
 */
export function buildGeneralEmail(body: string, schoolName: string) {
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 0;">
      <div style="background: #2563eb; padding: 24px 28px; border-radius: 12px 12px 0 0;">
        <h2 style="color: #fff; margin: 0; font-size: 18px; font-weight: 700;">
          ✉️ ${escapeHtml(schoolName)}
        </h2>
      </div>
      <div style="background: #f8fafc; padding: 28px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <div style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0; white-space: pre-line;">
          ${escapeHtml(body)}
        </div>
      </div>
      <p style="color: #94a3b8; font-size: 10px; text-align: center; margin: 16px 0 0;">
        Sent via <strong>Snet</strong> &middot; School Management Platform
      </p>
    </div>
  `;
}

/**
 * Build an HTML email for fee reminders.
 */
export function buildFeeReminderEmail(schoolName: string, amount?: string, dueDate?: string) {
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 0;">
      <div style="background: #dc2626; padding: 24px 28px; border-radius: 12px 12px 0 0;">
        <h2 style="color: #fff; margin: 0; font-size: 18px; font-weight: 700;">
          💰 Fee Payment Reminder
        </h2>
        <p style="color: rgba(255,255,255,0.7); margin: 6px 0 0; font-size: 12px;">
          ${escapeHtml(schoolName)}
        </p>
      </div>
      <div style="background: #f8fafc; padding: 28px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0 0 16px;">
          Dear Parent / Guardian,
        </p>
        <p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0 0 16px;">
          This is a friendly reminder that school fees are due. Please ensure timely payment to avoid any inconvenience.
        </p>
        ${amount ? `<p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0 0 8px;"><strong>Amount:</strong> ${escapeHtml(amount)}</p>` : ''}
        ${dueDate ? `<p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0 0 16px;"><strong>Due Date:</strong> ${escapeHtml(dueDate)}</p>` : ''}
        <p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0;">
          If you have already made the payment, please disregard this notice. For queries, contact the school office.
        </p>
        <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 20px;">
          <p style="color: #94a3b8; font-size: 12px; margin: 0;">Kind regards,<br/><strong style="color: #475569;">${escapeHtml(schoolName)}</strong></p>
        </div>
      </div>
      <p style="color: #94a3b8; font-size: 10px; text-align: center; margin: 16px 0 0;">
        Sent via <strong>Snet</strong> &middot; School Management Platform
      </p>
    </div>
  `;
}

/**
 * Build an HTML email for report card notifications.
 */
export function buildReportEmail(schoolName: string, term: string) {
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 0;">
      <div style="background: #059669; padding: 24px 28px; border-radius: 12px 12px 0 0;">
        <h2 style="color: #fff; margin: 0; font-size: 18px; font-weight: 700;">
          📊 Report Cards Available
        </h2>
        <p style="color: rgba(255,255,255,0.7); margin: 6px 0 0; font-size: 12px;">
          ${escapeHtml(schoolName)} &middot; ${escapeHtml(term)}
        </p>
      </div>
      <div style="background: #f8fafc; padding: 28px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0 0 16px;">
          Dear Parent / Guardian,
        </p>
        <p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0 0 16px;">
          Your child's ${escapeHtml(term)} report card is now available. Please log in to your Snet parent portal to view the full report and academic progress.
        </p>
        <p style="color: #334155; font-size: 14px; line-height: 1.7; margin: 0;">
          Should you have any concerns about your child's performance, please do not hesitate to contact the school.
        </p>
        <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 20px;">
          <p style="color: #94a3b8; font-size: 12px; margin: 0;">Kind regards,<br/><strong style="color: #475569;">${escapeHtml(schoolName)}</strong></p>
        </div>
      </div>
      <p style="color: #94a3b8; font-size: 10px; text-align: center; margin: 16px 0 0;">
        Sent via <strong>Snet</strong> &middot; School Management Platform
      </p>
    </div>
  `;
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
