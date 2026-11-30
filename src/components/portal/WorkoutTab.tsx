'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

const ORANGE = '#f97316'
const DARK = '#18181b'

interface Props {
  client: { id: string; name: string }
}

interface Plan { id: string; name: string; description: string | null }
interface Workout { id: string; name: string; sort_order: number; week_number: number; exercises: Exercise[] }
interface Exercise {
  id: string; name: string; sets: string | null; reps: string | null
  duration: string | null; notes: string | null; exercise_type: string | null; sort_order: number; video_url: string | null
}
interface ExLog { exercise_id: string; weight: string | null; duration: string | null; notes: string | null }
interface Session { id: string; workout_id: string; session_date: string; logged_at: string }

export default function WorkoutTab({ client }: Props) {
  const supabase = createClient()
  const [plan, setPlan] = useState<Plan | null>(null)
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<'list' | 'logging' | 'history'>('list')
  const [selectedWorkout, setSelectedWorkout] = useState<Workout | null>(null)
  const [logs, setLogs] = useState<Record<string, { weight: string; duration: string; notes: string }>>({})
  const [prevLogs, setPrevLogs] = useState<Record<string, ExLog>>({})
  const [sessions, setSessions] = useState<Session[]>([])
  const [sessionLogs, setSessionLogs] = useState<Record<string, ExLog[]>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => { loadPlan() }, [])

  async function loadPlan() {
    setLoading(true)
    const { data: planData } = await supabase.from('activity_plans').select('id,name,description').eq('client_id', client.id).order('created_at', { ascending: false }).limit(1)
    if (!planData?.[0]) { setLoading(false); return }
    const p = planData[0]; setPlan(p)
    const { data: wData } = await supabase.from('activity_workouts').select('*').eq('plan_id', p.id).order('sort_order', { ascending: true })
    if (!wData?.length) { setLoading(false); return }
    const { data: eData } = await supabase.from('activity_exercises').select('*').in('workout_id', wData.map((w: Workout) => w.id)).order('sort_order', { ascending: true })
    setWorkouts(wData.map((w: Workout) => ({ ...w, exercises: (eData || []).filter((e: Exercise & { workout_id: string }) => e.workout_id === w.id) })))

    const { data: sessData } = await supabase.from('activity_sessions').select('*').eq('client_id', client.id).order('logged_at', { ascending: false }).limit(20)
    setSessions(sessData || [])
    setLoading(false)
  }

  async function selectWorkout(w: Workout) {
    setSelectedWorkout(w)
    setSubmitted(false)
    // Init log entries
    const init: Record<string, { weight: string; duration: string; notes: string }> = {}
    w.exercises.forEach(e => { init[e.id] = { weight: '', duration: '', notes: '' } })
    setLogs(init)
    // Load previous session logs for this workout
    const { data: prevSess } = await supabase.from('activity_sessions').select('id').eq('client_id', client.id).eq('workout_id', w.id).order('logged_at', { ascending: false }).limit(1)
    if (prevSess?.[0]) {
      const { data: prevLogData } = await supabase.from('exercise_logs').select('*').eq('session_id', prevSess[0].id)
      const prev: Record<string, ExLog> = {}
      for (const l of prevLogData || []) prev[l.exercise_id] = l
      setPrevLogs(prev)
    } else {
      setPrevLogs({})
    }
    setView('logging')
  }

  async function loadHistory() {
    const { data: sessData } = await supabase.from('activity_sessions').select('*').eq('client_id', client.id).order('logged_at', { ascending: false }).limit(30)
    setSessions(sessData || [])
    if (sessData?.length) {
      const { data: logData } = await supabase.from('exercise_logs').select('*').in('session_id', sessData.map((s: Session) => s.id))
      const bySession: Record<string, ExLog[]> = {}
      for (const l of logData || []) {
        if (!bySession[l.session_id]) bySession[l.session_id] = []
        bySession[l.session_id].push(l)
      }
      setSessionLogs(bySession)
    }
    setView('history')
  }

  async function submitSession() {
    if (!selectedWorkout || !plan) return
    setSubmitting(true)
    const today = new Date().toISOString().slice(0, 10)
    const { data: sessData } = await supabase.from('activity_sessions').insert({ client_id: client.id, plan_id: plan.id, workout_id: selectedWorkout.id, session_date: today }).select('id').single()
    if (sessData?.id) {
      const logRows = selectedWorkout.exercises.map(e => ({
        session_id: sessData.id,
        client_id: client.id,
        exercise_id: e.id,
        workout_id: selectedWorkout.id,
        session_date: today,
        weight: logs[e.id]?.weight.trim() || null,
        duration: logs[e.id]?.duration.trim() || null,
        notes: logs[e.id]?.notes.trim() || null,
      }))
      await supabase.from('exercise_logs').insert(logRows)
    }
    setSubmitting(false)
    setSubmitted(true)
  }

  const inputStyle = { fontFamily: 'inherit', fontSize: '0.86rem', color: DARK, border: '1.5px solid #e4e4e7', borderRadius: '8px', padding: '10px 12px', outline: 'none', background: 'white', width: '100%', boxSizing: 'border-box' as const, transition: 'border-color 0.15s' }

  if (loading) return <div style={{ padding: '48px 40px', color: '#71717a', fontSize: '0.88rem' }}>Loading your workout plan...</div>

  if (!plan) return (
    <div style={{ padding: '48px 40px', maxWidth: '560px', margin: '0 auto', textAlign: 'center' }}>
      <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#f4f4f5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#a1a1aa" strokeWidth="2" strokeLinecap="round"><path d="M6 5v14M18 5v14M3 8h3M18 8h3M3 16h3M18 16h3"/></svg>
      </div>
      <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: DARK, marginBottom: '8px' }}>No workout plan yet</h2>
      <p style={{ fontSize: '0.88rem', color: '#71717a', lineHeight: 1.6 }}>Serge hasn&apos;t set up your workout plan yet. It will appear here once it&apos;s ready.</p>
    </div>
  )

  // ── HISTORY VIEW ──
  if (view === 'history') {
    const workoutMap: Record<string, string> = {}
    workouts.forEach(w => { workoutMap[w.id] = w.name })
    const exerciseMap: Record<string, Exercise> = {}
    workouts.forEach(w => w.exercises.forEach(e => { exerciseMap[e.id] = e }))
    return (
      <div style={{ padding: '32px 40px 80px', maxWidth: '760px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '28px' }}>
          <button onClick={() => setView('list')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#71717a', display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'inherit', fontSize: '0.85rem', padding: 0 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            Back
          </button>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: DARK, margin: 0 }}>Session history</h2>
        </div>
        {sessions.length === 0 ? (
          <p style={{ color: '#71717a', fontSize: '0.88rem' }}>No sessions logged yet.</p>
        ) : sessions.map(sess => {
          const exLogs = sessionLogs[sess.id] || []
          const wName = workoutMap[sess.workout_id] || 'Workout'
          return (
            <div key={sess.id} style={{ background: 'white', border: '1px solid #e4e4e7', borderRadius: '14px', overflow: 'hidden', marginBottom: '14px' }}>
              <div style={{ background: '#f4f4f5', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: DARK }}>{wName}</div>
                <div style={{ fontSize: '0.75rem', color: '#71717a' }}>{new Date(sess.session_date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
              </div>
              {exLogs.map((l, i) => {
                const ex = exerciseMap[l.exercise_id]
                if (!ex) return null
                return (
                  <div key={i} style={{ padding: '10px 18px', borderBottom: i < exLogs.length - 1 ? '1px solid #f4f4f5' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: DARK }}>{ex.name}</div>
                    <div style={{ fontSize: '0.82rem', color: '#71717a', textAlign: 'right', flexShrink: 0 }}>
                      {l.weight && <span style={{ marginRight: '8px' }}>{l.weight}</span>}
                      {l.duration && <span style={{ marginRight: '8px' }}>{l.duration}</span>}
                      {l.notes && <span style={{ fontStyle: 'italic' }}>{l.notes}</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    )
  }

  // ── LOGGING VIEW ──
  if (view === 'logging' && selectedWorkout) {
    if (submitted) return (
      <div style={{ padding: '48px 40px', maxWidth: '560px', margin: '0 auto', textAlign: 'center' }}>
        <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#f0fdf4', border: '2px solid #86efac', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
        </div>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: DARK, marginBottom: '10px' }}>Session logged</h2>
        <p style={{ fontSize: '0.9rem', color: '#71717a', marginBottom: '28px' }}>{selectedWorkout.name} is done.</p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <button onClick={() => { setView('list'); setSelectedWorkout(null) }} style={{ fontFamily: 'inherit', fontSize: '0.88rem', fontWeight: 700, padding: '12px 20px', background: DARK, color: 'white', border: 'none', borderRadius: '10px', cursor: 'pointer' }}>Back to workouts</button>
          <button onClick={loadHistory} style={{ fontFamily: 'inherit', fontSize: '0.88rem', fontWeight: 600, padding: '12px 20px', background: 'white', color: DARK, border: '1.5px solid #e4e4e7', borderRadius: '10px', cursor: 'pointer' }}>View history</button>
        </div>
      </div>
    )

    return (
      <div style={{ padding: '32px 40px 80px', maxWidth: '760px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '28px' }}>
          <button onClick={() => setView('list')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#71717a', display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'inherit', fontSize: '0.85rem', padding: 0 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            Back
          </button>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: DARK, margin: 0 }}>{selectedWorkout.name}</h2>
            <div style={{ fontSize: '0.78rem', color: '#71717a', marginTop: '2px' }}>{selectedWorkout.exercises.length} exercises</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '28px' }}>
          {selectedWorkout.exercises.map((ex, i) => {
            const type = ex.exercise_type || 'weightlifting'
            const prev = prevLogs[ex.id]
            return (
              <div key={ex.id} style={{ background: 'white', border: '1.5px solid #e4e4e7', borderRadius: '14px', padding: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '14px', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 700, color: DARK }}>{i + 1}. {ex.name}</div>
                    <div style={{ fontSize: '0.8rem', color: '#71717a', marginTop: '3px' }}>
                      {type === 'activity' ? (ex.duration || 'Set duration') : `${ex.sets || '?'} sets × ${ex.reps || '?'} reps`}
                    </div>
                    {ex.notes && <div style={{ fontSize: '0.78rem', color: ORANGE, marginTop: '4px', fontStyle: 'italic' }}>{ex.notes}</div>}
                  </div>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '4px 10px', borderRadius: '100px', background: type === 'weightlifting' ? '#eff6ff' : type === 'activity' ? '#f0fdf4' : '#fafafa', color: type === 'weightlifting' ? '#1d4ed8' : type === 'activity' ? '#16a34a' : '#71717a', flexShrink: 0 }}>
                    {type === 'weightlifting' ? 'Weights' : type === 'activity' ? 'Activity' : 'Bodyweight'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: type === 'activity' ? '1fr' : type === 'weightlifting' ? '140px 1fr' : '1fr', gap: '10px' }}>
                  {type === 'weightlifting' && (
                    <div>
                      <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', display: 'block', marginBottom: '6px' }}>
                        Weight used
                      </label>
                      <input
                        value={logs[ex.id]?.weight || ''}
                        onChange={e => setLogs(prev => ({ ...prev, [ex.id]: { ...prev[ex.id], weight: e.target.value } }))}
                        placeholder={prev?.weight ? prev.weight : 'e.g. 80kg'}
                        style={inputStyle}
                        onFocus={e => { e.currentTarget.style.borderColor = ORANGE }}
                        onBlur={e => { e.currentTarget.style.borderColor = '#e4e4e7' }}
                      />
                      {prev?.weight && <div style={{ fontSize: '0.72rem', color: '#a1a1aa', marginTop: '4px' }}>Last time: {prev.weight}</div>}
                    </div>
                  )}
                  {type === 'activity' && (
                    <div>
                      <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', display: 'block', marginBottom: '6px' }}>
                        Duration
                      </label>
                      <input
                        value={logs[ex.id]?.duration || ''}
                        onChange={e => setLogs(prev => ({ ...prev, [ex.id]: { ...prev[ex.id], duration: e.target.value } }))}
                        placeholder={prev?.duration ? prev.duration : 'e.g. 30 min'}
                        style={inputStyle}
                        onFocus={e => { e.currentTarget.style.borderColor = ORANGE }}
                        onBlur={e => { e.currentTarget.style.borderColor = '#e4e4e7' }}
                      />
                      {prev?.duration && <div style={{ fontSize: '0.72rem', color: '#a1a1aa', marginTop: '4px' }}>Last time: {prev.duration}</div>}
                    </div>
                  )}
                  <div>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', display: 'block', marginBottom: '6px' }}>Notes</label>
                    <input
                      value={logs[ex.id]?.notes || ''}
                      onChange={e => setLogs(prev => ({ ...prev, [ex.id]: { ...prev[ex.id], notes: e.target.value } }))}
                      placeholder={type === 'activity' ? 'How did it feel?' : ''}
                      style={inputStyle}
                      onFocus={e => { e.currentTarget.style.borderColor = ORANGE }}
                      onBlur={e => { e.currentTarget.style.borderColor = '#e4e4e7' }}
                    />
                    {prev?.notes && <div style={{ fontSize: '0.72rem', color: '#a1a1aa', marginTop: '4px' }}>Last time: {prev.notes}</div>}
                  </div>
                </div>
                {ex.video_url && (type === 'weightlifting' || type === 'bodyweight') && (() => {
                  const url = ex.video_url
                  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)
                  const videoId = match?.[1]
                  return videoId ? (
                    <div style={{ marginTop: '14px', borderRadius: '10px', overflow: 'hidden', aspectRatio: '16/9' }}>
                      <iframe src={`https://www.youtube.com/embed/${videoId}`} style={{ width: '100%', height: '100%', border: 'none' }} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                    </div>
                  ) : (
                    <a href={url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: '10px', fontSize: '0.8rem', color: ORANGE }}>Watch video</a>
                  )
                })()}
              </div>
            )
          })}
        </div>

        <button
          onClick={submitSession}
          disabled={submitting}
          style={{ fontFamily: 'inherit', fontSize: '0.95rem', fontWeight: 700, padding: '16px', width: '100%', background: submitting ? '#e4e4e7' : DARK, color: 'white', border: 'none', borderRadius: '12px', cursor: submitting ? 'not-allowed' : 'pointer' }}
        >
          {submitting ? 'Logging...' : 'Log this session'}
        </button>
      </div>
    )
  }

  // ── LIST VIEW ──
  return (
    <div style={{ padding: '32px 40px 80px', maxWidth: '760px', margin: '0 auto' }}>
      <div style={{ marginBottom: '28px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: ORANGE, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ display: 'block', width: '20px', height: '2px', background: ORANGE, borderRadius: '1px' }} />
            Your program
          </div>
          <h1 style={{ fontFamily: 'var(--font-instrument)', fontSize: 'clamp(1.8rem,4vw,2.4rem)', fontWeight: 400, color: DARK, marginBottom: '6px' }}>{plan.name}</h1>
          {plan.description && <p style={{ fontSize: '0.88rem', color: '#71717a', margin: 0 }}>{plan.description}</p>}
        </div>
        <button onClick={loadHistory} style={{ fontFamily: 'inherit', fontSize: '0.8rem', fontWeight: 600, padding: '10px 16px', background: 'white', color: '#52525b', border: '1.5px solid #e4e4e7', borderRadius: '10px', cursor: 'pointer', flexShrink: 0 }}>
          View history
        </button>
      </div>

      {(() => {
        const maxWeek = workouts.length ? Math.max(...workouts.map(w => w.week_number || 1)) : 0
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {Array.from({ length: maxWeek }, (_, i) => i + 1).map(week => {
              const weekWorkouts = workouts.filter(w => (w.week_number || 1) === week)
              return (
                <div key={week}>
                  <div style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: ORANGE, marginBottom: '12px' }}>Week {week}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {weekWorkouts.map(w => (
                      <button
                        key={w.id}
                        onClick={() => selectWorkout(w)}
                        style={{ fontFamily: 'inherit', background: 'white', border: '1.5px solid #e4e4e7', borderRadius: '16px', padding: '18px 22px', cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', transition: 'border-color 0.15s, box-shadow 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = ORANGE; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(249,115,22,0.1)' }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = '#e4e4e7'; e.currentTarget.style.boxShadow = 'none' }}
                      >
                        <div>
                          <div style={{ fontSize: '1rem', fontWeight: 700, color: DARK, marginBottom: '6px' }}>{w.name}</div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {w.exercises.map(e => (
                              <span key={e.id} style={{ fontSize: '0.72rem', color: '#71717a', background: '#f4f4f5', padding: '3px 10px', borderRadius: '100px' }}>{e.name}</span>
                            ))}
                          </div>
                        </div>
                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#f4f4f5', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })()}
    </div>
  )
}
