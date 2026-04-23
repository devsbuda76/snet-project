// Supabase Edge Function: create-staff-account
// Creates an auth user + profile for a teacher/staff member.
// Called by admins when adding employees.
//
// Deploy: supabase functions deploy create-staff-account --no-verify-jwt

// @ts-nocheck — Runs on Deno (Supabase Edge Functions)
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface StaffPayload {
  email: string;
  name: string;
  phone?: string;
  role: 'teacher' | 'admin';
  schoolId: string;
  tempPassword?: string;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Verify caller is admin or system_engineer
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const userClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user: caller }, error: authError } = await userClient.auth.getUser();
    if (authError || !caller) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check caller role
    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('role, school_id')
      .eq('id', caller.id)
      .single();

    if (!callerProfile || !['admin', 'system_engineer'].includes(callerProfile.role)) {
      return new Response(
        JSON.stringify({ error: 'Only admins and system engineers can create staff accounts' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { email, name, phone, role, schoolId, tempPassword } = (await req.json()) as StaffPayload;

    if (!email || !name || !schoolId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: email, name, schoolId' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate email format
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email.trim())) {
      return new Response(
        JSON.stringify({ error: 'Invalid email address' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Admin can only create staff in their own school
    if (callerProfile.role === 'admin' && callerProfile.school_id !== schoolId) {
      return new Response(
        JSON.stringify({ error: 'You can only create staff in your own school' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user already exists
    const { data: existingUsers } = await adminClient
      .from('profiles')
      .select('id, role')
      .eq('email', email.toLowerCase().trim());

    if (existingUsers && existingUsers.length > 0) {
      return new Response(
        JSON.stringify({ error: `An account with this email already exists (role: ${existingUsers[0].role})` }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Generate a temporary password if not provided
    const password = tempPassword || `Snet_${Math.random().toString(36).slice(2, 10)}!`;

    // Create auth user using admin API
    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email: email.toLowerCase().trim(),
      password,
      email_confirm: true,
      user_metadata: { name, phone: phone || '', role: role || 'teacher', school_id: schoolId },
    });

    if (createError) {
      return new Response(
        JSON.stringify({ error: createError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create profile
    const { error: profileError } = await adminClient.from('profiles').upsert({
      id: newUser.user.id,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      phone: phone || '',
      role: role || 'teacher',
      school_id: schoolId,
    }, { onConflict: 'id' });

    if (profileError) {
      // Cleanup: delete the auth user if profile creation fails
      await adminClient.auth.admin.deleteUser(newUser.user.id);
      return new Response(
        JSON.stringify({ error: `Profile creation failed: ${profileError.message}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        userId: newUser.user.id,
        email: email.toLowerCase().trim(),
        tempPassword: password,
        message: `Account created for ${name}. Temporary password: ${password}`,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
