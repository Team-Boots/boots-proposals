import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { parseJsonBody } from '@/lib/api-helpers';
import { buildLeadFollowUpEmail } from '@/lib/lead-email-template';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CALENDAR_LINK = 'https://calendar.app.google/PfTBMouEBSmeRJLP9';
const SIGNUP_BASE = 'https://agentboots.ai/signup';

interface LeadRequestBody {
  name?: string;
  email?: string;
  website_url?: string;
  profile?: {
    companyName?: string;
    industry?: string;
    services?: string[];
    tone?: string;
    differentiator?: string;
    location?: string;
  };
}

export async function POST(request: NextRequest) {
  // Rate limit
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const { allowed } = checkRateLimit(ip, 'leads', RATE_LIMITS.salesChat);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  // Parse body
  const body = await parseJsonBody<LeadRequestBody>(request);
  if (body instanceof Response) return body;

  // Validate required fields
  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
  }

  const orgId = process.env.BOOTS_LEAD_ORG_ID;
  if (!orgId) {
    console.error('[Leads] BOOTS_LEAD_ORG_ID not configured');
    return NextResponse.json({ error: 'Lead capture not configured' }, { status: 500 });
  }

  const profile = body.profile || {};
  const websiteUrl = body.website_url || null;
  const admin = supabaseAdmin();

  // Check for existing lead by email in this org (dedup)
  const { data: existing } = await admin
    .from('clients')
    .select('id')
    .eq('org_id', orgId)
    .eq('email', email)
    .single();

  let leadId: string;

  if (existing) {
    // Update existing lead
    await admin
      .from('clients')
      .update({
        name,
        website_url: websiteUrl,
        service_category: profile.industry || '',
        notes: `Source: landing page chat | ${profile.companyName || 'Unknown'}`,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);
    leadId = existing.id;
  } else {
    // Insert new lead
    const { data: newLead, error: insertError } = await admin
      .from('clients')
      .insert({
        org_id: orgId,
        name,
        email,
        website_url: websiteUrl,
        service_category: profile.industry || '',
        status: 'lead',
        notes: `Source: landing page chat | ${profile.companyName || 'Unknown'}`,
      })
      .select('id')
      .single();

    if (insertError || !newLead) {
      console.error('[Leads] Failed to insert client:', insertError);
      return NextResponse.json({ error: 'Failed to save lead' }, { status: 500 });
    }
    leadId = newLead.id;
  }

  // Upsert prospect intelligence
  if (profile.companyName) {
    const { error: piError } = await admin
      .from('prospect_intelligence')
      .upsert(
        {
          org_id: orgId,
          prospect_name: profile.companyName,
          website_url: websiteUrl,
          profile: { ...profile, contact: { name, email } },
        },
        { onConflict: 'org_id,prospect_name' },
      );
    if (piError) console.error('[Leads] prospect_intelligence upsert failed:', piError);
  }

  // Send follow-up email via Resend (fire-and-forget)
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const resend = new Resend(resendKey);
      const emailContent = buildLeadFollowUpEmail({
        name,
        companyName: profile.companyName || 'your business',
        industry: profile.industry,
        services: profile.services,
        calendarLink: CALENDAR_LINK,
        signupLink: `${SIGNUP_BASE}?lead_id=${leadId}`,
      });

      await resend.emails.send({
        from: 'Boots <boots@agentboots.ai>',
        to: email,
        subject: emailContent.subject,
        html: emailContent.html,
      });
    } catch (err) {
      console.error('[Leads] Resend email failed:', err);
    }
  }

  return NextResponse.json({ success: true, lead_id: leadId });
}
