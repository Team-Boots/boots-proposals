import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

const MIN_MESSAGE_LENGTH = 1
const MAX_MESSAGE_LENGTH = 5000
const VALID_FEEDBACK_TYPES = ['bug', 'feature', 'question', 'other'] as const

type FeedbackType = typeof VALID_FEEDBACK_TYPES[number]

interface FeedbackRequestBody {
  feedback_type?: string
  message?: string
  page_url?: string
}

export async function POST(request: NextRequest) {
  try {
    // Parse and validate body
    let body: FeedbackRequestBody
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON body' },
        { status: 400 }
      )
    }

    const { feedback_type, message, page_url } = body

    // Validate feedback_type
    if (!feedback_type || !VALID_FEEDBACK_TYPES.includes(feedback_type as FeedbackType)) {
      return NextResponse.json(
        { error: `feedback_type must be one of: ${VALID_FEEDBACK_TYPES.join(', ')}` },
        { status: 400 }
      )
    }

    // Validate and trim message
    const trimmedMessage = typeof message === 'string' ? message.trim() : ''
    if (trimmedMessage.length < MIN_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: 'message is required' },
        { status: 400 }
      )
    }
    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `message must be ${MAX_MESSAGE_LENGTH} characters or fewer` },
        { status: 400 }
      )
    }

    // Server-side auth — do NOT trust any client-provided user_id
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              )
            } catch {
              // Called from a Server Component — safe to ignore
            }
          },
        },
      }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      console.error('[feedback] auth failure:', authError?.message)
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Look up org_id server-side via RPC — do NOT trust client
    const { data: orgId, error: orgError } = await supabase.rpc('active_org_id')

    if (orgError) {
      console.error('[feedback] active_org_id RPC failed:', orgError.message)
      return NextResponse.json(
        { error: 'Could not resolve organization' },
        { status: 500 }
      )
    }

    // Capture user-agent from headers
    const userAgent = request.headers.get('user-agent') ?? null

    // Insert
    const { data: inserted, error: insertError } = await supabase
      .from('user_feedback')
      .insert({
        user_id: user.id,
        org_id: orgId,
        feedback_type,
        message: trimmedMessage,
        page_url: page_url ?? null,
        user_agent: userAgent,
      })
      .select('id, created_at')
      .single()

    if (insertError) {
      console.error('[feedback] insert failed:', insertError.message)
      return NextResponse.json(
        { error: 'Failed to save feedback' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        success: true,
        id: inserted.id,
        created_at: inserted.created_at,
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('[feedback] unexpected error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}