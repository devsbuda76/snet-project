// Supabase Edge Function: send-email
// Sends emails via Resend API (3,000 free emails/month)
//
// Deploy: supabase functions deploy send-email --no-verify-jwt
// Set secret: supabase secrets set RESEND_API_KEY=re_your_key_here

// @ts-nocheck — This file runs on Deno (Supabase Edge Functions), not Node.
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface EmailPayload {
  to: string[];
  subject: string;
  html: string;
  schoolId?: string;
  type?: string;
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (!RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY is not configured. Set it with: supabase secrets set RESEND_API_KEY=re_your_key');
    }

    const { to, subject, html, schoolId, type } = (await req.json()) as EmailPayload;

    if (!to || to.length === 0 || !subject || !html) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: to, subject, html' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Resend supports max 50 recipients per call — batch if needed
    const batches: string[][] = [];
    for (let i = 0; i < to.length; i += 50) {
      batches.push(to.slice(i, i + 50));
    }

    let totalSent = 0;
    const errors: string[] = [];

    for (const batch of batches) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Snet <onboarding@resend.dev>',
          to: batch,
          subject,
          html,
        }),
      });

      if (res.ok) {
        totalSent += batch.length;
      } else {
        const errBody = await res.text();
        errors.push(errBody);
      }
    }

    // Log the email send in the database
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    await supabase.from('email_logs').insert({
      school_id: schoolId || null,
      recipients_count: totalSent,
      subject,
      type: type || 'announcement',
      status: errors.length === 0 ? 'sent' : 'partial',
      error_message: errors.length > 0 ? errors.join('; ') : null,
    });

    return new Response(
      JSON.stringify({ success: true, sent: totalSent, errors }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
