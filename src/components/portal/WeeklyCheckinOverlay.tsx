'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const ORANGE = '#f97316'
const DARK = '#18181b'

interface Props {
  client: { id: string; name: string }
  periodDay: number
  onDismiss: () => void
}

const QUESTIONS = [
  { key: 'win',      label: "Explain a win from this week", sub: "Anything counts — a moment of confidence, something you did differently, a shift in how you thought about the pain." },
  { key: 'proof',   label: "What gave you more proof this week that your symptoms are mind-body?", sub: "A fluctuation you noticed, a pattern that made sense, a moment where the evidence clicked." },
  { key: 'movement', label: "Did you do any movement this week with less fear, even if symptoms were still there?", sub: "Not asking if it felt perfect — just whether you moved through it differently than you used to." },
  { key: 'doubt',   label: "What's the biggest thought or doubt that keeps coming up right now?", sub: "" },
  { key: 'question_for_serge', label: "What is a question you want Serge to answer?", sub: "" },
]

export default function WeeklyCheckinOverlay({ client, periodDay, onDismiss }: Props) {
  const supabase = createClient()
  const [answers, setAnswers] = useState<Record<string, string>>({ win: '', proof: '', movement: '', doubt: '', question_for_serge: '' })
  const [submitting, setSubmitting] = useState(false)
  const [step, setStep] = useState(0)

  const firstName = client.name.split(' ')[0]

  async function submit() {
    const hasAny = Object.values(answers).some(v => v.trim())
    if (!hasAny) return
    setSubmitting(true)
    const { error } = await supabase.from('weekly_checkins').insert({
      client_id: client.id,
      period_day: periodDay,
      win: answers.win.trim() || null,
      proof: answers.proof.trim() || null,
      movement: answers.movement.trim() || null,
      doubt: answers.doubt.trim() || null,
      question_for_serge: answers.question_for_serge.trim() || null,
    })
    setSubmitting(false)
    if (error) { alert('Error saving: ' + error.message); return }
    onDismiss()
  }

  const q = QUESTIONS[step]
  const isLast = step === QUESTIONS.length - 1
  const canProceed = answers[q.key]?.trim().length > 0

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: DARK, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      {/* Progress dots */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '48px' }}>
        {QUESTIONS.map((_, i) => (
          <div key={i} style={{ width: '8px', height: '8px', borderRadius: '50%', background: i <= step ? ORANGE : 'rgba(255,255,255,0.15)', transition: 'background 0.3s' }} />
        ))}
      </div>

      <div style={{ maxWidth: '600px', width: '100%' }}>
        {/* Header — only on first step */}
        {step === 0 && (
          <div style={{ marginBottom: '32px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: ORANGE, marginBottom: '12px' }}>
              Bi-weekly check-in
            </div>
            <h1 style={{ fontSize: 'clamp(1.6rem,4vw,2.2rem)', fontWeight: 700, color: 'white', marginBottom: '10px' }}>
              Hey {firstName}, time to check in
            </h1>
            <p style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.45)', lineHeight: 1.7 }}>
              Five questions before you get into the platform. Be honest — these go straight to Serge.
            </p>
          </div>
        )}

        {/* Question card */}
        <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '20px', padding: '32px', marginBottom: '20px' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: ORANGE, marginBottom: '12px' }}>
            Question {step + 1} of {QUESTIONS.length}
          </div>
          <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'white', marginBottom: q.sub ? '8px' : '20px', lineHeight: 1.5 }}>
            {q.label}
          </div>
          {q.sub && (
            <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.4)', marginBottom: '20px', lineHeight: 1.6 }}>
              {q.sub}
            </div>
          )}
          <textarea
            key={q.key}
            value={answers[q.key]}
            onChange={e => setAnswers(prev => ({ ...prev, [q.key]: e.target.value }))}
            autoFocus
            placeholder="Write your answer here..."
            rows={4}
            style={{ width: '100%', fontFamily: 'inherit', fontSize: '0.92rem', color: 'white', background: 'rgba(255,255,255,0.06)', border: '1.5px solid rgba(255,255,255,0.1)', borderRadius: '12px', padding: '14px 16px', outline: 'none', resize: 'vertical', lineHeight: 1.7, boxSizing: 'border-box', transition: 'border-color 0.15s' }}
            onFocus={e => { e.currentTarget.style.borderColor = 'rgba(249,115,22,0.6)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)' }}
          />
        </div>

        {/* Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={() => setStep(s => s - 1)}
            disabled={step === 0}
            style={{ fontFamily: 'inherit', fontSize: '0.85rem', fontWeight: 600, padding: '12px 20px', background: 'transparent', color: step === 0 ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.45)', border: `1px solid ${step === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.15)'}`, borderRadius: '10px', cursor: step === 0 ? 'not-allowed' : 'pointer' }}
          >
            Back
          </button>

          {!isLast ? (
            <button
              onClick={() => { if (canProceed) setStep(s => s + 1) }}
              style={{ fontFamily: 'inherit', fontSize: '0.92rem', fontWeight: 700, padding: '14px 28px', background: canProceed ? ORANGE : 'rgba(249,115,22,0.3)', color: 'white', border: 'none', borderRadius: '10px', cursor: canProceed ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', gap: '8px', transition: 'background 0.2s' }}
            >
              Next
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={submitting || !canProceed}
              style={{ fontFamily: 'inherit', fontSize: '0.92rem', fontWeight: 700, padding: '14px 28px', background: canProceed && !submitting ? ORANGE : 'rgba(249,115,22,0.3)', color: 'white', border: 'none', borderRadius: '10px', cursor: canProceed && !submitting ? 'pointer' : 'not-allowed' }}
            >
              {submitting ? 'Submitting...' : 'Submit check-in'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
