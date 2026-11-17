'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Props {
  client: { id: string; name: string }
}

const ORANGE = '#f97316'
const DARK = '#18181b'

function getWeekStart(): string {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(d.setDate(diff))
  return monday.toISOString().slice(0, 10)
}

const QUESTIONS = [
  { key: 'win',      label: 'What\'s a win from this week?',                                                              sub: 'Anything counts. A moment of confidence, something you did that you wouldn\'t have done before, a shift in how you thought about the pain.' },
  { key: 'proof',    label: 'What gave you more proof this week that your symptoms are mind-body?',                        sub: 'A fluctuation you noticed, a pattern that made sense, a moment where the evidence clicked a little more.' },
  { key: 'movement', label: 'Did you do any movement this week with less fear, even if symptoms were still there?',        sub: 'Not asking if it felt perfect. Just whether you moved through it differently than you used to.' },
  { key: 'doubt',    label: 'What\'s the biggest thought or doubt that keeps coming up right now?',                        sub: '' },
]

export default function WeeklyTab({ client }: Props) {
  const supabase = createClient()
  const weekStart = getWeekStart()

  const [answers, setAnswers] = useState<Record<string, string>>({ win: '', proof: '', movement: '', doubt: '' })
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [existingId, setExistingId] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('weekly_checkins')
        .select('*')
        .eq('client_id', client.id)
        .eq('week_start', weekStart)
        .limit(1)
      if (data?.[0]) {
        setAnswers({ win: data[0].win || '', proof: data[0].proof || '', movement: data[0].movement || '', doubt: data[0].doubt || '' })
        setExistingId(data[0].id)
        setSubmitted(true)
      }
    }
    load()
  }, [])

  async function submit() {
    if (!answers.win.trim() && !answers.proof.trim() && !answers.movement.trim() && !answers.doubt.trim()) return
    setSubmitting(true)
    await supabase.from('weekly_checkins').upsert({
      ...(existingId ? { id: existingId } : {}),
      client_id: client.id,
      week_start: weekStart,
      win: answers.win.trim() || null,
      proof: answers.proof.trim() || null,
      movement: answers.movement.trim() || null,
      doubt: answers.doubt.trim() || null,
    })
    setSubmitted(true)
    setSubmitting(false)
  }

  const firstName = client.name.split(' ')[0]
  const weekLabel = new Date(weekStart + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })

  return (
    <div style={{ padding: '32px 40px 80px', maxWidth: '760px', margin: '0 auto' }} className="anim-fadeup">

      {/* Header */}
      <div style={{ marginBottom: '32px' }}>
        <div style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: ORANGE, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ display: 'block', width: '20px', height: '2px', background: ORANGE, borderRadius: '1px' }} />
          Week of {weekLabel}
        </div>
        <h1 style={{ fontFamily: 'var(--font-instrument)', fontSize: 'clamp(1.8rem,4vw,2.4rem)', fontWeight: 400, color: DARK, marginBottom: '14px' }}>
          Weekly check-in
        </h1>
        <p style={{ fontSize: '0.9rem', color: '#52525b', lineHeight: 1.8, maxWidth: '560px' }}>
          Four questions, once a week. Be honest — there are no wrong answers.
        </p>
      </div>

      {submitted ? (
        <div>
          <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '14px', padding: '20px 24px', marginBottom: '28px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
            </div>
            <div>
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#15803d' }}>Submitted for this week</div>
              <div style={{ fontSize: '0.8rem', color: '#16a34a', marginTop: '2px' }}>Your answers have been sent to {firstName.includes(' ') ? 'your coach' : 'Serge'}. See you next week.</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {QUESTIONS.map((q, i) => (
              <div key={q.key} style={{ background: 'white', border: '1px solid #e4e4e7', borderRadius: '14px', padding: '20px 24px' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: ORANGE, marginBottom: '6px' }}>Question {i + 1}</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: DARK, marginBottom: '10px' }}>{q.label}</div>
                <div style={{ fontSize: '0.88rem', color: '#52525b', lineHeight: 1.7 }}>{answers[q.key] || <span style={{ color: '#a1a1aa', fontStyle: 'italic' }}>No answer given</span>}</div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {QUESTIONS.map((q, i) => (
            <div key={q.key} style={{ background: 'white', border: '1.5px solid #e4e4e7', borderRadius: '14px', padding: '22px 24px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: ORANGE, marginBottom: '6px' }}>Question {i + 1}</div>
              <div style={{ fontSize: '0.92rem', fontWeight: 600, color: DARK, marginBottom: answers[q.key as keyof typeof answers] ? '4px' : '8px', lineHeight: 1.5 }}>{q.label}</div>
              {q.sub && <div style={{ fontSize: '0.8rem', color: '#71717a', marginBottom: '12px', lineHeight: 1.6 }}>{q.sub}</div>}
              <textarea
                value={answers[q.key as keyof typeof answers]}
                onChange={e => setAnswers(prev => ({ ...prev, [q.key]: e.target.value }))}
                placeholder="Write your answer here..."
                rows={3}
                style={{ width: '100%', fontFamily: 'inherit', fontSize: '0.88rem', color: DARK, border: '1px solid #e4e4e7', borderRadius: '10px', padding: '12px 14px', outline: 'none', resize: 'vertical', lineHeight: 1.7, background: '#fafafa', boxSizing: 'border-box' }}
              />
            </div>
          ))}

          <button
            onClick={submit}
            disabled={submitting || Object.values(answers).every(v => !v.trim())}
            style={{ fontFamily: 'inherit', fontSize: '0.9rem', fontWeight: 700, padding: '16px', background: Object.values(answers).some(v => v.trim()) ? DARK : '#e4e4e7', color: Object.values(answers).some(v => v.trim()) ? 'white' : '#a1a1aa', border: 'none', borderRadius: '12px', cursor: Object.values(answers).some(v => v.trim()) ? 'pointer' : 'not-allowed', transition: 'all 0.2s' }}
          >
            {submitting ? 'Submitting...' : 'Submit this week\'s check-in'}
          </button>
        </div>
      )}
    </div>
  )
}
