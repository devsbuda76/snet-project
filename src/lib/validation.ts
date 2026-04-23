import { z } from 'zod';

/**
 * Shared validation schemas for form inputs.
 * Used on the client before submitting to Supabase.
 */

// ── Primitives ──
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .max(254, 'Email too long')
  .email('Invalid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(200, 'Name too long')
  .regex(/^[^<>{}]*$/, 'Name contains invalid characters');

export const phoneSchema = z
  .string()
  .trim()
  .max(20, 'Phone number too long')
  .regex(/^[+\d\s()-]*$/, 'Invalid phone number format')
  .optional()
  .or(z.literal(''));

export const saIdNumberSchema = z
  .string()
  .trim()
  .regex(/^\d{13}$/, 'SA ID number must be exactly 13 digits')
  .optional()
  .or(z.literal(''));

export const amountSchema = z
  .number()
  .min(0, 'Amount cannot be negative')
  .max(10_000_000, 'Amount too large');

// ── Enums ──
export const roleSchema = z.enum(['admin', 'parent', 'learner', 'teacher', 'system_engineer']);
export const paymentStatusSchema = z.enum(['paid', 'pending', 'overdue']);
export const studentStatusSchema = z.enum(['active', 'suspended', 'inactive']);
export const genderSchema = z.enum(['', 'male', 'female', 'other']);
export const prioritySchema = z.enum(['high', 'medium', 'low']);

// ── Composite Schemas ──
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(72),
});

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  phone: phoneSchema,
  role: z.enum(['parent', 'learner']),
  schoolId: z.string().uuid('Invalid school').optional().or(z.literal('')),
});

export const paymentSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(500),
  amount: amountSchema,
  date: z.string().min(1, 'Date is required'),
  status: paymentStatusSchema,
});

export const announcementSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  content: z.string().trim().min(1, 'Content is required').max(5000),
  priority: prioritySchema,
});

/** Sanitize a plain-text string: strip HTML tags, trim, limit length. */
export function sanitize(input: string, maxLength = 1000): string {
  return input.replace(/<[^>]*>/g, '').trim().slice(0, maxLength);
}
