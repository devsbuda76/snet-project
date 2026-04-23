// Supabase Edge Function: validate-mutation
// Server-side validation for sensitive operations:
// - Role changes (only system_engineer/admin can change roles)
// - Payment modifications (only admin/system_engineer)
// - Profile role escalation prevention
//
// Deploy: supabase functions deploy validate-mutation --no-verify-jwt

// @ts-nocheck — Runs on Deno (Supabase Edge Functions)
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Allowed roles for validation
const VALID_ROLES = ['admin', 'parent', 'learner', 'teacher', 'system_engineer'] as const;
type ValidRole = typeof VALID_ROLES[number];

// Roles that can assign other roles
const ROLE_ASSIGNMENT_PERMISSIONS: Record<string, ValidRole[]> = {
  system_engineer: ['admin', 'parent', 'learner', 'teacher', 'system_engineer'],
  admin: ['teacher', 'learner', 'parent'], // Admin cannot create other admins or system engineers
};

interface MutationPayload {
  action: 'update_role' | 'update_payment' | 'delete_student' | 'create_user';
  targetId?: string;
  data?: Record<string, unknown>;
}

function sanitizeString(input: unknown): string {
  if (typeof input !== 'string') return '';
  // Strip HTML tags, trim, limit length
  return input.replace(/<[^>]*>/g, '').trim().slice(0, 1000);
}

function sanitizeEmail(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const email = input.trim().toLowerCase().slice(0, 254);
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email) ? email : null;
}

function sanitizeUuid(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(input.trim()) ? input.trim() : null;
}

function sanitizeAmount(input: unknown): number | null {
  const num = typeof input === 'string' ? parseFloat(input) : typeof input === 'number' ? input : NaN;
  if (isNaN(num) || num < 0 || num > 10_000_000) return null;
  return Math.round(num * 100) / 100; // 2 decimal places
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Extract the user's JWT from the Authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');

    // Create a client with the user's JWT to verify identity
    const userClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get the caller's role from the profiles table using service role
    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('role, school_id')
      .eq('id', user.id)
      .single();

    if (!callerProfile) {
      return new Response(
        JSON.stringify({ error: 'Profile not found' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const callerRole = callerProfile.role as ValidRole;
    const callerSchoolId = callerProfile.school_id;

    const body = (await req.json()) as MutationPayload;
    const { action, targetId, data } = body;

    // ── ACTION: Update a user's role ──
    if (action === 'update_role') {
      const newRole = sanitizeString(data?.role);
      const id = sanitizeUuid(targetId);

      if (!id) {
        return new Response(
          JSON.stringify({ error: 'Invalid target user ID' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!VALID_ROLES.includes(newRole as ValidRole)) {
        return new Response(
          JSON.stringify({ error: `Invalid role: ${newRole}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check if caller can assign this role
      const allowedRoles = ROLE_ASSIGNMENT_PERMISSIONS[callerRole];
      if (!allowedRoles || !allowedRoles.includes(newRole as ValidRole)) {
        return new Response(
          JSON.stringify({ error: `Your role (${callerRole}) cannot assign the role: ${newRole}` }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // If admin, ensure target is in the same school
      if (callerRole === 'admin') {
        const { data: targetProfile } = await adminClient
          .from('profiles')
          .select('school_id')
          .eq('id', id)
          .single();

        if (!targetProfile || targetProfile.school_id !== callerSchoolId) {
          return new Response(
            JSON.stringify({ error: 'You can only manage users in your own school' }),
            { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      // Perform the role update using service role
      const { error: updateError } = await adminClient
        .from('profiles')
        .update({ role: newRole })
        .eq('id', id);

      if (updateError) {
        return new Response(
          JSON.stringify({ error: updateError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, message: `Role updated to ${newRole}` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ── ACTION: Update a payment ──
    if (action === 'update_payment') {
      if (!['admin', 'system_engineer'].includes(callerRole)) {
        return new Response(
          JSON.stringify({ error: 'Only admins and system engineers can modify payments' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const id = sanitizeUuid(targetId);
      if (!id) {
        return new Response(
          JSON.stringify({ error: 'Invalid payment ID' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const amount = sanitizeAmount(data?.amount);
      const status = sanitizeString(data?.status);
      const description = sanitizeString(data?.description);

      if (status && !['paid', 'pending', 'overdue'].includes(status)) {
        return new Response(
          JSON.stringify({ error: `Invalid payment status: ${status}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Build update payload with only valid fields
      const updatePayload: Record<string, unknown> = {};
      if (amount !== null) updatePayload.amount = amount;
      if (status) updatePayload.status = status;
      if (description) updatePayload.description = description;

      if (Object.keys(updatePayload).length === 0) {
        return new Response(
          JSON.stringify({ error: 'No valid fields to update' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // If admin, verify payment belongs to their school
      if (callerRole === 'admin') {
        const { data: payment } = await adminClient
          .from('payments')
          .select('school_id')
          .eq('id', id)
          .single();

        if (!payment || payment.school_id !== callerSchoolId) {
          return new Response(
            JSON.stringify({ error: 'Payment not found in your school' }),
            { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      const { error: updateError } = await adminClient
        .from('payments')
        .update(updatePayload)
        .eq('id', id);

      if (updateError) {
        return new Response(
          JSON.stringify({ error: updateError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, message: 'Payment updated' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: `Unknown action: ${action}` }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
