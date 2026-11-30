'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const ORANGE = '#f97316'
const DARK = '#18181b'

interface FormData {
  name: string
  email: string
  // Step 1
  main_symptoms: string
  pain_movements: string
  pain_moves_around: string
  pain_free_periods: string
  // Step 2
  treatments_tried: string
  previous_diagnoses: string
  pain_origin: string
  current_medication: string
  // Step 3
  skepticism_level: number
  skepticism_explain: string
  belief_level: number
  belief_explain: string
  biggest_doubt: string
  biggest_fear: string
  excited_to_get_back: string
  why_moved_forward: string
  activity_goal: string
  stress_level: number
  stress_explain: string
  mindbody_prior: string
  // Step 4
  personality_traits: string
  recent_life_events: string
  childhood_events: string
}

const INITIAL: FormData = {
  name: '', email: '',
  main_symptoms: '', pain_movements: '', pain_moves_around: '', pain_free_periods: '',
  treatments_tried: '', previous_diagnoses: '', pain_origin: '', current_medication: '',
  skepticism_level: 5, skepticism_explain: '', belief_level: 5, belief_explain: '',
  biggest_doubt: '', biggest_fear: '', excited_to_get_back: '', why_moved_forward: '',
  activity_goal: '', stress_level: 5, stress_explain: '', mindbody_prior: '',
  personality_traits: '', recent_life_events: '', childhood_events: '',
}

function Textarea({ label, sub, field, value, onChange }: { label: string; sub?: string; field: string; value: string; onChange: (f: string, v: string) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <label style={{ fontSize: '0.92rem', fontWeight: 700, color: DARK, lineHeight: 1.5 }}>{label}</label>
      {sub && <p style={{ fontSize: '0.8rem', color: '#71717a', margin: 0, lineHeight: 1.6 }}>{sub}</p>}
      <textarea
        value={value}
        onChange={e => onChange(field, e.target.value)}
        rows={3}
        placeholder="Write your answer here..."
        style={{ fontFamily: 'inherit', fontSize: '0.88rem', color: DARK, border: '1.5px solid #e4e4e7', borderRadius: '10px', padding: '12px 14px', outline: 'none', resize: 'vertical', lineHeight: 1.7, background: '#fafafa', boxSizing: 'border-box', width: '100%', transition: 'border-color 0.15s' }}
        onFocus={e => { e.currentTarget.style.borderColor = ORANGE }}
        onBlur={e => { e.currentTarget.style.borderColor = '#e4e4e7' }}
      />
    </div>
  )
}

function Slider({ label, sub, field, value, onChange }: { label: string; sub?: string; field: string; value: number; onChange: (f: string, v: number) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <label style={{ fontSize: '0.92rem', fontWeight: 700, color: DARK, lineHeight: 1.5 }}>{label}</label>
      {sub && <p style={{ fontSize: '0.8rem', color: '#71717a', margin: 0, lineHeight: 1.6 }}>{sub}</p>}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <input
          type="range" min={1} max={10} value={value}
          onChange={e => onChange(field, Number(e.target.value))}
          style={{ flex: 1, accentColor: ORANGE }}
        />
        <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: ORANGE, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', fontWeight: 800, color: 'white', flexShrink: 0 }}>
          {value}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.72rem', color: '#a1a1aa' }}>1 — Not at all</span>
        <span style={{ fontSize: '0.72rem', color: '#a1a1aa' }}>10 — Completely</span>
      </div>
    </div>
  )
}

export default function OnboardingPage() {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<FormData>(INITIAL)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const supabase = createClient()

  function set(field: string, value: string | number) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  const totalSteps = 4

  async function submit() {
    if (!form.name.trim() || !form.email.trim()) { setError('Please enter your name and email.'); return }
    setSubmitting(true); setError('')
    const { error: err } = await supabase.from('onboarding_submissions').insert({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      main_symptoms: form.main_symptoms || null,
      pain_movements: form.pain_movements || null,
      pain_moves_around: form.pain_moves_around || null,
      pain_free_periods: form.pain_free_periods || null,
      treatments_tried: form.treatments_tried || null,
      previous_diagnoses: form.previous_diagnoses || null,
      pain_origin: form.pain_origin || null,
      current_medication: form.current_medication || null,
      skepticism_level: form.skepticism_level,
      skepticism_explain: form.skepticism_explain || null,
      belief_level: form.belief_level,
      belief_explain: form.belief_explain || null,
      biggest_doubt: form.biggest_doubt || null,
      biggest_fear: form.biggest_fear || null,
      excited_to_get_back: form.excited_to_get_back || null,
      why_moved_forward: form.why_moved_forward || null,
      activity_goal: form.activity_goal || null,
      stress_level: form.stress_level,
      stress_explain: form.stress_explain || null,
      mindbody_prior: form.mindbody_prior || null,
      personality_traits: form.personality_traits || null,
      recent_life_events: form.recent_life_events || null,
      childhood_events: form.childhood_events || null,
    })
    setSubmitting(false)
    if (err) { setError('Something went wrong. Please try again.'); return }
    setSubmitted(true)
  }

  if (submitted) {
    return (
      <div style={{ minHeight: '100vh', background: DARK, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div style={{ maxWidth: '560px', width: '100%', textAlign: 'center' }}>
          <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'rgba(249,115,22,0.15)', border: '2px solid rgba(249,115,22,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={ORANGE} strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 700, color: 'white', marginBottom: '16px' }}>You&apos;re all set</h1>
          <p style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.55)', lineHeight: 1.8 }}>
            Your answers have been submitted. See you on the call.
          </p>
        </div>
      </div>
    )
  }

  const steps = [
    {
      title: 'About your symptoms',
      subtitle: 'Tell us what you\'re dealing with.',
      content: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.92rem', fontWeight: 700, color: DARK }}>Your name</label>
              <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Full name" style={{ fontFamily: 'inherit', fontSize: '0.88rem', color: DARK, border: '1.5px solid #e4e4e7', borderRadius: '10px', padding: '12px 14px', outline: 'none', background: '#fafafa', transition: 'border-color 0.15s' }} onFocus={e => { e.currentTarget.style.borderColor = ORANGE }} onBlur={e => { e.currentTarget.style.borderColor = '#e4e4e7' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.92rem', fontWeight: 700, color: DARK }}>Your email</label>
              <input value={form.email} onChange={e => set('email', e.target.value)} placeholder="email@example.com" type="email" style={{ fontFamily: 'inherit', fontSize: '0.88rem', color: DARK, border: '1.5px solid #e4e4e7', borderRadius: '10px', padding: '12px 14px', outline: 'none', background: '#fafafa', transition: 'border-color 0.15s' }} onFocus={e => { e.currentTarget.style.borderColor = ORANGE }} onBlur={e => { e.currentTarget.style.borderColor = '#e4e4e7' }} />
            </div>
          </div>
          <Textarea label="What are your main symptoms, and how long have you had them?" sub="Be as specific as possible — location, type of sensation, when it started." field="main_symptoms" value={form.main_symptoms} onChange={set} />
          <Textarea label="What positions or movements cause you the most pain?" field="pain_movements" value={form.pain_movements} onChange={set} />
          <Textarea label="Does the pain move around, or does it stay in the same exact spot?" field="pain_moves_around" value={form.pain_moves_around} onChange={set} />
          <Textarea label="Have there ever been periods where your symptoms were significantly better or completely gone?" sub="Even briefly — a holiday, a good week, a distraction. If yes, explain when and what was different." field="pain_free_periods" value={form.pain_free_periods} onChange={set} />
        </div>
      )
    },
    {
      title: 'Your history',
      subtitle: 'What you\'ve been through before getting here.',
      content: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <Textarea label="Everything you've already tried — and did anything give you short-term relief?" sub="Physio, surgery, injections, medication, chiro, acupuncture, massage, rest — anything." field="treatments_tried" value={form.treatments_tried} onChange={set} />
          <Textarea label="What diagnoses have doctors given you?" sub="List them all, even ones you're not sure about." field="previous_diagnoses" value={form.previous_diagnoses} onChange={set} />
          <Textarea label="What do you think started the pain? Or did it come out of nowhere?" sub="What's your own theory about where this came from." field="pain_origin" value={form.pain_origin} onChange={set} />
          <Textarea label="Are you currently on any medication or undergoing any treatment for this?" field="current_medication" value={form.current_medication} onChange={set} />
        </div>
      )
    },
    {
      title: 'Your mindset',
      subtitle: 'Be honest — there are no wrong answers here.',
      content: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Slider label="How skeptical are you about this process right now?" sub="1 = you're fully on board, 10 = you think this is probably nonsense" field="skepticism_level" value={form.skepticism_level} onChange={set} />
            <Textarea label="Explain your skepticism" sub="What's the doubt behind the number?" field="skepticism_explain" value={form.skepticism_explain} onChange={set} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Slider label="How much do you believe your symptoms are nervous system generated?" sub="1 = not at all, 10 = completely convinced" field="belief_level" value={form.belief_level} onChange={set} />
            <Textarea label="Explain your level of belief" sub="What made sense to you? What still doesn't?" field="belief_explain" value={form.belief_explain} onChange={set} />
          </div>
          <Textarea label="What is your biggest doubt about this process?" field="biggest_doubt" value={form.biggest_doubt} onChange={set} />
          <Textarea label="What is your biggest fear around your condition?" sub="Not being able to play sports, work, be there for your kids — be specific." field="biggest_fear" value={form.biggest_fear} onChange={set} />
          <Textarea label="What are you most excited to get back when you are fully healed?" sub="Be specific — which sport, activity, moment, version of yourself." field="excited_to_get_back" value={form.excited_to_get_back} onChange={set} />
          <Textarea label="Why did you decide to move forward with this? What was it about Serge specifically?" field="why_moved_forward" value={form.why_moved_forward} onChange={set} />
          <Textarea label="Describe exactly what your activity level would look like if you were completely pain free." sub="Specific sports, workouts, things you'd do — not just 'I'd feel better'." field="activity_goal" value={form.activity_goal} onChange={set} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Slider label="What is your current stress level in life right now?" sub="1 = very calm, 10 = extremely overwhelmed" field="stress_level" value={form.stress_level} onChange={set} />
            <Textarea label="Explain what's causing that stress" sub="Work, relationships, finances, family — whatever is taking up space." field="stress_explain" value={form.stress_explain} onChange={set} />
          </div>
          <Textarea label="Have you read or watched anything about mind-body or TMS before coming to Serge?" sub="Books, YouTube, podcasts — what have you already been exposed to?" field="mindbody_prior" value={form.mindbody_prior} onChange={set} />
        </div>
      )
    },
    {
      title: 'About you as a person',
      subtitle: 'The last few questions — these matter more than they might seem.',
      content: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <Textarea label="Do you consider yourself a worrier, a people-pleaser, or someone who puts a lot of pressure on themselves?" sub="Be honest — describe how you operate, not how you wish you did." field="personality_traits" value={form.personality_traits} onChange={set} />
          <Textarea label="Have you been through any significant stressful life events in the past few years?" sub="Loss, divorce, job, health scare, major change — anything that shook your world." field="recent_life_events" value={form.recent_life_events} onChange={set} />
          <Textarea label="Were there any significant stressful events in your childhood?" sub="You don't need to go deep — just what comes to mind." field="childhood_events" value={form.childhood_events} onChange={set} />
        </div>
      )
    },
  ]

  const currentStep = steps[step]

  return (
    <div style={{ minHeight: '100vh', background: '#f4f4f5' }}>
      {/* Header */}
      <div style={{ background: DARK, padding: '20px 40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'white' }}>The Way Back</div>
        <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.4)' }}>Step {step + 1} of {totalSteps}</div>
      </div>

      {/* Progress bar */}
      <div style={{ height: '3px', background: '#e4e4e7' }}>
        <div style={{ height: '100%', background: ORANGE, width: `${((step + 1) / totalSteps) * 100}%`, transition: 'width 0.4s ease' }} />
      </div>

      <div style={{ maxWidth: '720px', margin: '0 auto', padding: '48px 24px 80px' }}>
        {/* Step header */}
        <div style={{ marginBottom: '36px' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: ORANGE, marginBottom: '10px' }}>
            Step {step + 1} of {totalSteps}
          </div>
          <h1 style={{ fontSize: 'clamp(1.6rem,4vw,2.2rem)', fontWeight: 700, color: DARK, marginBottom: '8px' }}>
            {currentStep.title}
          </h1>
          <p style={{ fontSize: '0.95rem', color: '#71717a', margin: 0 }}>{currentStep.subtitle}</p>
        </div>

        {/* Step content */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '32px', border: '1px solid #e4e4e7', marginBottom: '28px' }}>
          {currentStep.content}
        </div>

        {error && (
          <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '10px', padding: '12px 16px', marginBottom: '20px', fontSize: '0.85rem', color: '#dc2626' }}>
            {error}
          </div>
        )}

        {/* Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={() => setStep(s => s - 1)}
            disabled={step === 0}
            style={{ fontFamily: 'inherit', fontSize: '0.88rem', fontWeight: 600, padding: '12px 24px', background: 'transparent', color: step === 0 ? '#d4d4d8' : '#52525b', border: `1.5px solid ${step === 0 ? '#e4e4e7' : '#d4d4d8'}`, borderRadius: '10px', cursor: step === 0 ? 'not-allowed' : 'pointer', transition: 'all 0.15s' }}
          >
            Back
          </button>

          {step < totalSteps - 1 ? (
            <button
              onClick={() => { setError(''); setStep(s => s + 1) }}
              style={{ fontFamily: 'inherit', fontSize: '0.92rem', fontWeight: 700, padding: '14px 32px', background: ORANGE, color: 'white', border: 'none', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              Continue
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={submitting}
              style={{ fontFamily: 'inherit', fontSize: '0.92rem', fontWeight: 700, padding: '14px 32px', background: submitting ? '#d4d4d8' : DARK, color: 'white', border: 'none', borderRadius: '10px', cursor: submitting ? 'not-allowed' : 'pointer' }}
            >
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 600px) {
          input, textarea { font-size: 16px !important; }
        }
      `}</style>
    </div>
  )
}
