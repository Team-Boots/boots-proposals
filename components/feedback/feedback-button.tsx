'use client'

import { useEffect, useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { MessageSquare, X, Check, Loader2 } from 'lucide-react'

const FEEDBACK_TYPES = [
  { value: 'bug', label: 'Bug' },
  { value: 'feature', label: 'Feature' },
  { value: 'question', label: 'Question' },
  { value: 'other', label: 'Other' },
] as const

type FeedbackType = typeof FEEDBACK_TYPES[number]['value']
type SubmitState = 'idle' | 'submitting' | 'success' | 'error'

export function FeedbackButton() {
  const [authed, setAuthed] = useState(false)
  const [open, setOpen] = useState(false)
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('bug')
  const [message, setMessage] = useState('')
  const [state, setState] = useState<SubmitState>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  // Only render FAB if user is authenticated
  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    supabase.auth.getUser().then(({ data: { user } }) => {
      setAuthed(!!user)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthed(!!session?.user)
    })

    return () => {
      listener.subscription.unsubscribe()
    }
  }, [])

  // Auto-close on success
  useEffect(() => {
    if (state === 'success') {
      const timer = setTimeout(() => {
        setOpen(false)
        setState('idle')
        setMessage('')
        setFeedbackType('bug')
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [state])

  // Escape key closes modal
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open])

  async function handleSubmit() {
    const trimmed = message.trim()
    if (!trimmed) {
      setErrorMsg('Please enter a message')
      setState('error')
      return
    }
    if (trimmed.length > 5000) {
      setErrorMsg('Message must be 5000 characters or fewer')
      setState('error')
      return
    }

    setState('submitting')
    setErrorMsg('')

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feedback_type: feedbackType,
          message: trimmed,
          page_url: typeof window !== 'undefined' ? window.location.href : null,
        }),
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Something went wrong')
        setState('error')
        return
      }

      setState('success')
    } catch (err) {
      console.error('[feedback-button] submit failed:', err)
      setErrorMsg('Network error. Please try again.')
      setState('error')
    }
  }

  if (!authed) return null

  return (
    <>
      {/* FAB — bottom-left, dark pill, gold accents */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 left-6 z-40 flex items-center gap-2 px-4 py-3 rounded-full shadow-lg transition-transform hover:scale-105"
        style={{
          backgroundColor: '#0D1521',
          border: '1px solid #F7B844',
          color: '#F7B844',
        }}
        aria-label="Send feedback"
      >
        <MessageSquare size={20} />
        <span className="hidden sm:inline text-sm font-medium">Feedback</span>
      </button>

      {/* Modal — white bg, navy text, gold accents */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(13, 21, 33, 0.6)' }}
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-[500px] rounded-lg shadow-2xl"
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #F7B844',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-6 py-4 border-b"
              style={{ borderColor: '#E5E7EB' }}
            >
              <h2 className="text-lg font-semibold" style={{ color: '#0D1521' }}>
                Share feedback
              </h2>
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded hover:bg-gray-100 transition"
                style={{ color: '#6B7280' }}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-4">
              {state === 'success' ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
                    style={{ backgroundColor: '#F7B844' }}
                  >
                    <Check size={32} style={{ color: '#0D1521' }} strokeWidth={3} />
                  </div>
                  <p className="text-lg font-semibold" style={{ color: '#0D1521' }}>
                    Thanks for the feedback!
                  </p>
                  <p className="text-sm mt-1" style={{ color: '#6B7280' }}>
                    Damara will see this personally.
                  </p>
                </div>
              ) : (
                <>
                  {/* Type selector */}
                  <div>
                    <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
                      Type
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {FEEDBACK_TYPES.map((type) => (
                        <button
                          key={type.value}
                          onClick={() => setFeedbackType(type.value)}
                          disabled={state === 'submitting'}
                          className="px-4 py-2 rounded-full text-sm font-medium transition"
                          style={{
                            backgroundColor: feedbackType === type.value ? '#F7B844' : '#FFFFFF',
                            color: feedbackType === type.value ? '#0D1521' : '#374151',
                            border: `1px solid ${feedbackType === type.value ? '#F7B844' : '#E5E7EB'}`,
                          }}
                        >
                          {type.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Message textarea */}
                  <div>
                    <label className="block text-sm font-medium mb-2" style={{ color: '#374151' }}>
                      Message
                    </label>
                    <textarea
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value)
                        if (state === 'error') setState('idle')
                      }}
                      disabled={state === 'submitting'}
                      rows={6}
                      maxLength={5000}
                      placeholder="What's on your mind?"
                      className="w-full px-3 py-2 rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-offset-0"
                      style={{
                        backgroundColor: '#FFFFFF',
                        color: '#0D1521',
                        border: '1px solid #E5E7EB',
                      }}
                    />
                    <div className="flex justify-between items-center mt-1">
                      <span
                        className="text-xs"
                        style={{ color: state === 'error' ? '#DC2626' : '#6B7280' }}
                      >
                        {state === 'error' ? errorMsg : ''}
                      </span>
                      <span className="text-xs" style={{ color: '#6B7280' }}>
                        {message.length} / 5000
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            {state !== 'success' && (
              <div
                className="px-6 py-4 border-t flex justify-end gap-2"
                style={{ borderColor: '#E5E7EB' }}
              >
                <button
                  onClick={() => setOpen(false)}
                  disabled={state === 'submitting'}
                  className="px-4 py-2 rounded-md text-sm font-medium transition hover:bg-gray-100"
                  style={{ color: '#374151' }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={state === 'submitting' || !message.trim()}
                  className="px-4 py-2 rounded-md text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: '#F7B844',
                    color: '#0D1521',
                  }}
                >
                  {state === 'submitting' ? (
                    <span className="flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin" />
                      Sending...
                    </span>
                  ) : (
                    'Send feedback'
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}