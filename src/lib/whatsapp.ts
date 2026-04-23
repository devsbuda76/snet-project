import { supabase } from '@/lib/supabase';

/**
 * Normalize a phone number to international format (digits only).
 * Handles South African formats by default (country code 27).
 */
export function normalizePhone(phone: string, countryCode = '27'): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith(countryCode) && digits.length >= 11) return digits;
  if (digits.startsWith('0') && digits.length >= 10) return countryCode + digits.slice(1);
  if (digits.length === 9) return countryCode + digits;
  return null;
}

/**
 * Format a phone number for display: +27 83 123 4567
 */
export function formatPhone(phone: string): string {
  const n = normalizePhone(phone);
  if (!n) return phone;
  return `+${n.slice(0, 2)} ${n.slice(2, 4)} ${n.slice(4, 7)} ${n.slice(7)}`;
}

/**
 * Build a wa.me link for the given phone and message.
 * Opens WhatsApp with the message pre-filled — completely free, no API needed.
 */
export function buildWhatsAppLink(phone: string, message: string): string | null {
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface ParentContact {
  name: string;
  phone: string;
  normalizedPhone: string;
  grade: string;
  studentName: string;
}

/**
 * Fetch parent contacts (name, phone, grade, student name) for a school.
 * Deduplicates by normalized phone number.
 */
export async function getParentContacts(schoolId: string): Promise<ParentContact[]> {
  const { data, error } = await supabase
    .from('students')
    .select('name, parent_name, parent_phone, grade')
    .eq('school_id', schoolId)
    .neq('parent_phone', '');

  if (error) throw new Error(error.message);

  const seen = new Set<string>();
  const contacts: ParentContact[] = [];
  for (const r of data || []) {
    const normalized = normalizePhone(r.parent_phone || '');
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    contacts.push({
      name: r.parent_name || 'Parent',
      phone: r.parent_phone,
      normalizedPhone: normalized,
      grade: r.grade || '',
      studentName: r.name || '',
    });
  }
  return contacts;
}

/**
 * Fetch parent contacts filtered by grade(s).
 */
export async function getParentContactsByGrade(schoolId: string, grades: string[]): Promise<ParentContact[]> {
  const { data, error } = await supabase
    .from('students')
    .select('name, parent_name, parent_phone, grade')
    .eq('school_id', schoolId)
    .neq('parent_phone', '')
    .in('grade', grades);

  if (error) throw new Error(error.message);

  const seen = new Set<string>();
  const contacts: ParentContact[] = [];
  for (const r of data || []) {
    const normalized = normalizePhone(r.parent_phone || '');
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    contacts.push({
      name: r.parent_name || 'Parent',
      phone: r.parent_phone,
      normalizedPhone: normalized,
      grade: r.grade || '',
      studentName: r.name || '',
    });
  }
  return contacts;
}

/**
 * Build WhatsApp-formatted message templates.
 * Uses WhatsApp text formatting: *bold*, _italic_
 */
export function buildWhatsAppMessage(
  template: 'general' | 'announcement' | 'fee_reminder' | 'report',
  params: {
    message?: string;
    subject?: string;
    author?: string;
    schoolName: string;
    amount?: string;
    dueDate?: string;
    term?: string;
  }
): string {
  const { message, subject, author, schoolName, amount, dueDate, term } = params;

  switch (template) {
    case 'announcement':
      return [
        `📢 *${subject || 'Announcement'}*`,
        '',
        message || '',
        '',
        `— _${author || 'School Admin'}, ${schoolName}_`,
      ].join('\n');

    case 'fee_reminder':
      return [
        `💰 *Fee Payment Reminder*`,
        '',
        `Dear Parent / Guardian,`,
        '',
        `This is a reminder that school fees${amount ? ` of *${amount}*` : ''} are due${dueDate ? ` by *${dueDate}*` : ''}. Please ensure timely payment.`,
        '',
        `For queries, contact the school office.`,
        '',
        `— _${schoolName}_`,
      ].join('\n');

    case 'report':
      return [
        `📊 *Report Cards Available*`,
        '',
        `Dear Parent / Guardian,`,
        '',
        `Your child's *${term || 'this term'}* report card is now available. Please log in to your Snet parent portal to view the full report.`,
        '',
        `Should you have any concerns, please contact the school.`,
        '',
        `— _${schoolName}_`,
      ].join('\n');

    default:
      return message || '';
  }
}
