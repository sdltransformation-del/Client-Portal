'use client'
import { useState, useEffect } from 'react'
import { createClient as createSupabaseClient } from '@/lib/supabase/client'
import { SECTIONS, VIDEOS, RESOURCES } from '@/lib/data'
import { CURRICULUM } from '@/lib/curriculum'

const ADMIN_PASSWORD = 'sdsdsd'

interface Client {
  id: string; name: string; email: string; start_date: string | null; day_number: number | null; notes: string | null; created_at: string; exercise_mode: string | null; unlearn_pain_only: boolean | null
}
interface EvidenceEntry { id?: string; text: string; saved: boolean }
interface EvidenceItem { id: string; side: 'for' | 'against'; text: string; counter_argument: string | null; sort_order: number }
interface AssignmentNote { day_number: number; note: string }
interface CheckinMessage { id: string; content: string; from_admin: boolean; created_at: string }
interface Assignment {
  id: string; client_id: string; day_number: number; type: string; content_id: string | null; title: string; notes: string | null
}
interface ActivityEntry {
  id: string; client_id: string; type: string; day_number: number | null; content_id: string | null; content_title: string | null; created_at: string
}

type AdminTab = 'details' | 'evidence' | 'assignments' | 'activity' | 'progress' | 'case' | 'checkins' | 'workout' | 'weekly' | 'onboarding'
interface WeeklyCheckin { id: string; week_start: string; period_day: number | null; win: string | null; proof: string | null; movement: string | null; doubt: string | null; question_for_serge: string | null; submitted_at: string }
interface OnboardingSubmission {
  id: string; name: string; email: string; submitted_at: string
  main_symptoms: string | null; pain_movements: string | null; pain_moves_around: string | null; pain_free_periods: string | null
  treatments_tried: string | null; previous_diagnoses: string | null; pain_origin: string | null; current_medication: string | null
  skepticism_level: number | null; skepticism_explain: string | null; belief_level: number | null; belief_explain: string | null
  biggest_doubt: string | null; biggest_fear: string | null; excited_to_get_back: string | null; why_moved_forward: string | null
  activity_goal: string | null; stress_level: number | null; stress_explain: string | null; mindbody_prior: string | null
  personality_traits: string | null; recent_life_events: string | null; childhood_events: string | null
}
interface WorkoutPlan { id: string; name: string; description: string | null }
interface WorkoutItem { id: string; name: string; sort_order: number; week_number: number; exercises: ExerciseItem[] }
interface ExerciseItem { id: string; name: string; sets: string | null; reps: string | null; duration: string | null; notes: string | null; exercise_type: string | null; sort_order: number; video_url: string | null }
type DayCompletion = { day_number: number; content_done: boolean; assignment_done: boolean }

function calcCurrentDay(c: { start_date: string | null; day_number: number | null }): number {
  if (c.start_date) {
    const [y, m, d] = c.start_date.slice(0, 10).split('-').map(Number)
    const start = new Date(y, m - 1, d)
    const today = new Date(); today.setHours(0, 0, 0, 0)
    return Math.max(1, Math.floor((today.getTime() - start.getTime()) / 86400000) + 1)
  }
  return c.day_number || 1
}

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export default function AdminApp() {
  const [authed, setAuthed] = useState(false)
  const [pwdInput, setPwdInput] = useState('')
  const [pwdError, setPwdError] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [currentClient, setCurrentClient] = useState<Client | null>(null)
  const [adminTab, setAdminTab] = useState<AdminTab>('details')
  const [completedToday, setCompletedToday] = useState<Set<string>>(new Set())

  // Details
  const [editName, setEditName] = useState(''); const [editEmail, setEditEmail] = useState('')
  const [editDate, setEditDate] = useState(''); const [editDay, setEditDay] = useState(1); const [editNotes, setEditNotes] = useState(''); const [editExerciseMode, setEditExerciseMode] = useState('somatic_only'); const [editUnlearnPainOnly, setEditUnlearnPainOnly] = useState(false)
  const [dirty, setDirty] = useState(false)

  // Evidence
  const [pendingEvidence, setPendingEvidence] = useState<Record<string, EvidenceEntry[]>>({})
  const [activeSection, setActiveSection] = useState('checklist')
  const [evInput, setEvInput] = useState('')

  // Assignments
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [newAssignDay, setNewAssignDay] = useState(1)
  const [newAssignType, setNewAssignType] = useState<'video' | 'article' | 'exercise'>('video')
  const [newAssignContentId, setNewAssignContentId] = useState('')
  const [newAssignTitle, setNewAssignTitle] = useState('')
  const [newAssignNotes, setNewAssignNotes] = useState('')
  const [assignFilter, setAssignFilter] = useState<number | 'all'>('all')

  // Activity
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([])
  const [activityLoading, setActivityLoading] = useState(false)

  // Progress
  const [progressData, setProgressData] = useState<DayCompletion[]>([])

  // Evidence items (new per-client evidence sheet)
  const [evidenceItems, setEvidenceItems] = useState<EvidenceItem[]>([])
  const [newForText, setNewForText] = useState('')
  const [newAgainstText, setNewAgainstText] = useState('')
  const [editingCounter, setEditingCounter] = useState<string | null>(null)
  const [counterInput, setCounterInput] = useState('')

  // Assignment notes
  const [assignmentNotes, setAssignmentNotes] = useState<AssignmentNote[]>([])

  // Check-ins
  const [checkinMessages, setCheckinMessages] = useState<CheckinMessage[]>([])
  const [replyText, setReplyText] = useState('')
  const [replying, setReplying] = useState(false)

  // Weekly check-ins
  const [weeklyCheckins, setWeeklyCheckins] = useState<WeeklyCheckin[]>([])

  // Onboarding submission
  const [onboardingData, setOnboardingData] = useState<OnboardingSubmission | null>(null)

  // Workout plan
  const [workoutPlan, setWorkoutPlan] = useState<WorkoutPlan | null>(null)
  const [adminWorkouts, setAdminWorkouts] = useState<WorkoutItem[]>([])
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiGenerating, setAiGenerating] = useState(false)
  const [aiError, setAiError] = useState('')
  // Manual plan builder
  const [newPlanName, setNewPlanName] = useState('')
  const [newWorkoutName, setNewWorkoutName] = useState('')
  const [addingWorkoutToWeek, setAddingWorkoutToWeek] = useState<number | null>(null)
  const [addingExerciseTo, setAddingExerciseTo] = useState<string | null>(null)
  const [newEx, setNewEx] = useState({ name: '', type: 'weightlifting', sets: '', reps: '', duration: '', notes: '', video_url: '' })
  const [copyingWorkout, setCopyingWorkout] = useState<{ id: string; targetWeek: string } | null>(null)

  // Modal
  const [showModal, setShowModal] = useState(false)
  const [newName, setNewName] = useState(''); const [newEmail, setNewEmail] = useState(''); const [newDate, setNewDate] = useState('')
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null)

  const supabase = createSupabaseClient()

  function showToast(msg: string, type = '') { setToast({ msg, type }); setTimeout(() => setToast(null), 3000) }

  function login() {
    if (pwdInput === ADMIN_PASSWORD) { setAuthed(true); loadClients() }
    else setPwdError(true)
  }

  const [unansweredIds, setUnansweredIds] = useState<Set<string>>(new Set())
  const [lastAdminMsg, setLastAdminMsg] = useState<Record<string, string>>({})

  async function loadClients() {
    const [{ data }, { data: msgs }, { data: completions }] = await Promise.all([
      supabase.from('clients').select('*').order('created_at', { ascending: false }),
      supabase.from('checkin_messages').select('client_id,from_admin,created_at').order('created_at', { ascending: false }),
      supabase.from('daily_completions').select('client_id,day_number,content_done'),
    ])
    const allClients: Client[] = data || []
    setClients(allClients)

    if (msgs) {
      const seen = new Set<string>()
      const unans = new Set<string>()
      const lastAdmin: Record<string, string> = {}
      for (const m of msgs) {
        if (!seen.has(m.client_id)) { seen.add(m.client_id); if (!m.from_admin) unans.add(m.client_id) }
        if (m.from_admin && !lastAdmin[m.client_id]) lastAdmin[m.client_id] = m.created_at
      }
      setUnansweredIds(unans)
      setLastAdminMsg(lastAdmin)
    }

    if (completions) {
      const done = new Set<string>()
      for (const c of allClients) {
        const day = calcCurrentDay(c)
        if (completions.some((r: { client_id: string; day_number: number; content_done: boolean }) => r.client_id === c.id && r.day_number === day && r.content_done)) {
          done.add(c.id)
        }
      }
      setCompletedToday(done)
    }
  }

  async function selectClient(id: string) {
    const [{ data: clientData }, { data: evData }, { data: assignData }, { data: actData }, { data: progressRows }, { data: evidenceItemsData }, { data: notesData }, { data: checkinsData }, { data: weeklyData }] = await Promise.all([
      supabase.from('clients').select('*').eq('id', id).limit(1),
      supabase.from('evidence').select('*').eq('client_id', id).order('created_at', { ascending: true }),
      supabase.from('assignments').select('*').eq('client_id', id).order('day_number', { ascending: true }),
      supabase.from('activity_log').select('*').eq('client_id', id).order('created_at', { ascending: false }),
      supabase.from('daily_completions').select('day_number,content_done,assignment_done').eq('client_id', id).order('day_number', { ascending: true }),
      supabase.from('evidence_items').select('*').eq('client_id', id).order('sort_order', { ascending: true }),
      supabase.from('assignment_notes').select('day_number,note').eq('client_id', id).order('day_number', { ascending: true }),
      supabase.from('checkin_messages').select('*').eq('client_id', id).order('created_at', { ascending: true }),
      supabase.from('weekly_checkins').select('*').eq('client_id', id).order('week_start', { ascending: false })
    ])
    // Load onboarding submission by email after client data resolves
    const clientEmail = clientData?.[0]?.email
    if (clientEmail) {
      const { data: obData } = await supabase.from('onboarding_submissions').select('*').eq('email', clientEmail.toLowerCase()).limit(1)
      setOnboardingData(obData?.[0] || null)
    } else {
      setOnboardingData(null)
    }
    const c = clientData?.[0]; if (!c) return
    setCurrentClient(c)
    setEditName(c.name); setEditEmail(c.email); setEditDate(c.start_date || ''); setEditDay(c.day_number || 1); setEditNotes(c.notes || ''); setEditExerciseMode(c.exercise_mode === 'both' || !c.exercise_mode ? 'somatic_only' : c.exercise_mode); setEditUnlearnPainOnly(c.unlearn_pain_only ?? false)
    const pe: Record<string, EvidenceEntry[]> = {}
    SECTIONS.forEach(s => { pe[s.id] = [] })
    for (const e of evData || []) { if (pe[e.section]) pe[e.section].push({ id: e.id, text: e.content, saved: true }) }
    setPendingEvidence(pe)
    setAssignments(assignData || [])
    setActivityLog(actData || [])
    setProgressData(progressRows || [])
    setEvidenceItems((evidenceItemsData as EvidenceItem[]) || [])
    setAssignmentNotes(notesData || [])
    setCheckinMessages((checkinsData as CheckinMessage[]) || [])
    setWeeklyCheckins((weeklyData as WeeklyCheckin[]) || [])
    setReplyText('')
    setNewForText(''); setNewAgainstText(''); setEditingCounter(null)
    setDirty(false); setEvInput(''); setAdminTab('details'); loadClients()
    loadWorkoutPlan(id)
  }

  async function loadWorkoutPlan(clientId: string) {
    const { data: planData } = await supabase.from('activity_plans').select('id,name,description').eq('client_id', clientId).order('created_at', { ascending: false }).limit(1)
    if (!planData?.[0]) { setWorkoutPlan(null); setAdminWorkouts([]); return }
    const plan = planData[0]
    setWorkoutPlan(plan)
    const { data: wData } = await supabase.from('activity_workouts').select('*').eq('plan_id', plan.id).order('sort_order', { ascending: true })
    if (!wData?.length) { setAdminWorkouts([]); return }
    const { data: eData } = await supabase.from('activity_exercises').select('*').in('workout_id', wData.map(w => w.id)).order('sort_order', { ascending: true })
    setAdminWorkouts(wData.map(w => ({ ...w, exercises: (eData || []).filter((e: ExerciseItem & { workout_id: string }) => e.workout_id === w.id) })))
  }

  async function generatePlan() {
    if (!currentClient || !aiPrompt.trim()) return
    setAiGenerating(true); setAiError('')
    try {
      const res = await fetch('/api/generate-plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: aiPrompt, clientName: currentClient.name }) })
      const json = await res.json()
      if (!res.ok || json.error) { setAiError(json.error || 'Failed'); setAiGenerating(false); return }
      await savePlan(json.planName, json.description, json.workouts)
      setAiPrompt('')
    } catch (e) { setAiError(String(e)) }
    setAiGenerating(false)
  }

  async function savePlan(name: string, description: string, workouts: Array<{ name: string; exercises: Array<{ name: string; sets: string; reps: string; duration: string; notes: string }> }>) {
    if (!currentClient) return
    // Delete old plan
    if (workoutPlan) {
      await supabase.from('activity_plans').delete().eq('id', workoutPlan.id)
    }
    const { data: planData } = await supabase.from('activity_plans').insert({ client_id: currentClient.id, name, description }).select()
    if (!planData?.[0]) return
    const planId = planData[0].id
    for (let i = 0; i < workouts.length; i++) {
      const w = workouts[i]
      const { data: wData } = await supabase.from('activity_workouts').insert({ plan_id: planId, name: w.name, sort_order: i }).select()
      if (!wData?.[0]) continue
      const wId = wData[0].id
      for (let j = 0; j < w.exercises.length; j++) {
        const ex = w.exercises[j]
        await supabase.from('activity_exercises').insert({ workout_id: wId, name: ex.name, sets: ex.sets || null, reps: ex.reps || null, duration: ex.duration || null, notes: ex.notes || null, sort_order: j })
      }
    }
    await loadWorkoutPlan(currentClient.id)
  }

  async function saveClient() {
    if (!currentClient) return
    try {
      await supabase.from('clients').update({ name: editName, email: editEmail, start_date: editDate || null, day_number: editDay, notes: editNotes, exercise_mode: editExerciseMode, unlearn_pain_only: editUnlearnPainOnly }).eq('id', currentClient.id)
      await supabase.from('evidence').delete().eq('client_id', currentClient.id)
      const allEntries: { client_id: string; section: string; content: string; added_by: string }[] = []
      SECTIONS.forEach(s => { (pendingEvidence[s.id] || []).forEach(e => { allEntries.push({ client_id: currentClient.id, section: s.id, content: e.text, added_by: 'admin' }) }) })
      if (allEntries.length > 0) await supabase.from('evidence').insert(allEntries)
      setCurrentClient(prev => prev ? { ...prev, name: editName, email: editEmail, start_date: editDate, day_number: editDay, notes: editNotes, exercise_mode: editExerciseMode, unlearn_pain_only: editUnlearnPainOnly } : null)
      setDirty(false); loadClients(); showToast('Saved successfully', 'success')
    } catch { showToast('Error saving', 'error') }
  }

  async function handleCreateClient() {
    if (!newName.trim() || !newEmail.trim()) { showToast('Name and email are required', 'error'); return }
    const { data } = await supabase.from('clients').insert({ name: newName, email: newEmail, start_date: newDate || null, day_number: 1 }).select()
    setShowModal(false); setNewName(''); setNewEmail(''); setNewDate('')
    await loadClients()
    if (data?.[0]) selectClient(data[0].id)
    showToast('Client created', 'success')
  }

  async function deleteClient(id: string) {
    if (!confirm('Delete this client and all their data? This cannot be undone.')) return
    await supabase.from('clients').delete().eq('id', id)
    setCurrentClient(null); setDirty(false); loadClients(); showToast('Client deleted', 'success')
  }

  // Evidence helpers
  function addEvEntry() {
    const text = evInput.trim(); if (!text) return
    setPendingEvidence(prev => ({ ...prev, [activeSection]: [...(prev[activeSection] || []), { id: undefined, text, saved: false }] }))
    setEvInput(''); setDirty(true)
  }
  function removeEvEntry(sectionId: string, idx: number) {
    setPendingEvidence(prev => { const u = [...(prev[sectionId] || [])]; u.splice(idx, 1); return { ...prev, [sectionId]: u } })
    setDirty(true)
  }

  // Evidence items helpers
  async function addEvidenceItem(side: 'for' | 'against', text: string) {
    if (!currentClient || !text.trim()) return
    const sortOrder = evidenceItems.filter(i => i.side === side).length
    const { data } = await supabase.from('evidence_items').insert({ client_id: currentClient.id, side, text: text.trim(), sort_order: sortOrder }).select()
    if (data?.[0]) { setEvidenceItems(prev => [...prev, data[0] as EvidenceItem]); showToast('Added', 'success') }
    if (side === 'for') setNewForText(''); else setNewAgainstText('')
  }

  async function deleteEvidenceItem(id: string) {
    await supabase.from('evidence_items').delete().eq('id', id)
    setEvidenceItems(prev => prev.filter(i => i.id !== id))
  }

  async function sendReply() {
    if (!currentClient || !replyText.trim() || replying) return
    setReplying(true)
    const { data } = await supabase.from('checkin_messages').insert({ client_id: currentClient.id, content: replyText.trim(), from_admin: true }).select()
    if (data?.[0]) {
      setCheckinMessages(prev => [...prev, data[0] as CheckinMessage])
      setUnansweredIds(prev => { const n = new Set(prev); n.delete(currentClient.id); return n })
    }
    setReplyText('')
    setReplying(false)
    showToast('Reply sent', 'success')
  }

  async function saveCounter(id: string, text: string) {
    const val = text.trim() || null
    await supabase.from('evidence_items').update({ counter_argument: val }).eq('id', id)
    setEvidenceItems(prev => prev.map(i => i.id === id ? { ...i, counter_argument: val } : i))
    setEditingCounter(null); setCounterInput('')
    showToast('Saved', 'success')
  }

  // Assignment helpers
  function getContentOptions() {
    if (newAssignType === 'video') return VIDEOS.map(v => ({ id: v.id, label: v.title }))
    if (newAssignType === 'article') return RESOURCES.filter(r => r.type !== 'book').map(r => ({ id: r.id, label: r.title }))
    return [
      { id: 'somatic_tracking', label: 'Somatic Tracking' },
      { id: 'reading', label: 'Reading' },
    ]
  }

  function handleContentSelect(id: string) {
    setNewAssignContentId(id)
    // Auto-fill title
    if (newAssignType === 'video') {
      const v = VIDEOS.find(v => v.id === id); if (v) setNewAssignTitle(v.title)
    } else if (newAssignType === 'article') {
      const r = RESOURCES.find(r => r.id === id); if (r) setNewAssignTitle(r.title)
    } else {
      const labels: Record<string, string> = { somatic_tracking: 'Somatic Tracking', reading: 'Reading' }
      setNewAssignTitle(labels[id] || id)
    }
  }

  async function addAssignment() {
    if (!currentClient || !newAssignTitle.trim()) return
    const { data } = await supabase.from('assignments').insert({
      client_id: currentClient.id,
      day_number: newAssignDay,
      type: newAssignType,
      content_id: newAssignContentId || null,
      title: newAssignTitle.trim(),
      notes: newAssignNotes.trim() || null
    }).select()
    if (data?.[0]) setAssignments(prev => [...prev, data[0]])
    setNewAssignContentId(''); setNewAssignTitle(''); setNewAssignNotes('')
    showToast('Assignment added', 'success')
  }

  async function deleteAssignment(id: string) {
    await supabase.from('assignments').delete().eq('id', id)
    setAssignments(prev => prev.filter(a => a.id !== id))
  }

  function initials(name: string) { return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) }
  function startDate(c: Client) {
    if (!c.start_date) return 'Not set'
    return new Date(c.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  }

  const filteredAssignments = assignFilter === 'all' ? assignments : assignments.filter(a => a.day_number === assignFilter)
  const uniqueDays = [...new Set(assignments.map(a => a.day_number))].sort((a, b) => a - b)
  const activeSecObj = SECTIONS.find(s => s.id === activeSection)!

  if (!authed) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--navy)', padding: '24px' }}>
        <div style={{ width: '100%', maxWidth: '400px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '20px', padding: '40px 36px' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', marginBottom: '28px' }}>The Way Back</div>
          <div style={{ fontFamily: 'var(--font-instrument)', fontSize: '1.8rem', color: 'white', marginBottom: '6px' }}>Admin panel</div>
          <div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.4)', marginBottom: '28px' }}>Enter your password to continue</div>
          <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: '7px' }}>Password</label>
          <input type="password" value={pwdInput} onChange={e => setPwdInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} placeholder="Enter admin password" style={{ width: '100%', fontFamily: 'inherit', fontSize: '0.95rem', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '10px', padding: '12px 14px', color: 'white', outline: 'none', marginBottom: '16px' }} />
          <button onClick={login} style={{ width: '100%', padding: '14px', fontFamily: 'inherit', fontSize: '0.9rem', fontWeight: 700, background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '10px', cursor: 'pointer' }}>Enter</button>
          {pwdError && <div style={{ fontSize: '0.82rem', color: '#fca5a5', marginTop: '10px', textAlign: 'center' }}>Incorrect password</div>}
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--stone-50)' }}>
      {/* Topbar */}
      <nav style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, background: 'var(--navy)', padding: '16px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'white' }}>The Way Back</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', background: 'var(--blue)', color: 'white', padding: '3px 10px', borderRadius: '100px' }}>Admin</span>
          <button onClick={() => { setAuthed(false); setPwdInput('') }} style={{ fontFamily: 'inherit', fontSize: '0.78rem', fontWeight: 600, color: 'rgba(255,255,255,0.4)', background: 'none', border: 'none', cursor: 'pointer' }}>Sign out</button>
        </div>
      </nav>

      <div style={{ minHeight: '100vh', paddingTop: '64px' }}>
        {/* Sidebar */}
        <aside style={{ background: 'white', borderRight: '1px solid var(--stone-200)', padding: '24px 0', position: 'fixed', left: 0, top: '64px', bottom: 0, width: '280px', overflowY: 'auto' }}>
          <div style={{ padding: '0 16px', marginBottom: '24px' }}>
            <button onClick={() => setShowModal(true)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'inherit', fontSize: '0.85rem', fontWeight: 700, background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '10px', padding: '11px 14px', cursor: 'pointer', marginBottom: '16px' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
              New client
            </button>
            <div style={{ fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px', padding: '0 8px' }}>Clients</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {clients.length === 0
                ? <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', padding: '8px', textAlign: 'center' }}>No clients yet</div>
                : clients.map(c => (
                  <div key={c.id} onClick={() => selectClient(c.id)} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '9px', cursor: 'pointer', transition: 'all 0.15s', border: `1px solid ${currentClient?.id === c.id ? 'rgba(249,115,22,0.2)' : unansweredIds.has(c.id) ? 'rgba(249,115,22,0.35)' : 'transparent'}`, background: currentClient?.id === c.id ? 'var(--blue-pale)' : unansweredIds.has(c.id) ? 'rgba(249,115,22,0.06)' : 'transparent' }}>
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'var(--blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800, color: 'white' }}>{initials(c.name)}</div>
                      {unansweredIds.has(c.id) && <div style={{ position: 'absolute', top: '-2px', right: '-2px', width: '10px', height: '10px', borderRadius: '50%', background: '#f97316', border: '2px solid white' }} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: currentClient?.id === c.id ? 'var(--blue)' : 'var(--stone-900)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
                      <div style={{ fontSize: '0.7rem', color: unansweredIds.has(c.id) ? '#f97316' : 'var(--text-muted)', fontWeight: unansweredIds.has(c.id) ? 700 : 500 }}>{unansweredIds.has(c.id) ? '● New message' : `Day ${calcCurrentDay(c)}`}</div>
                    </div>
                  </div>
                ))
              }
            </div>
          </div>
        </aside>

        {/* Main */}
        <main style={{ marginLeft: '280px', padding: '36px 40px' }}>
          {!currentClient ? (
            <div>
              <div style={{ marginBottom: '28px' }}>
                <div style={{ fontFamily: 'var(--font-instrument)', fontSize: '1.8rem', fontWeight: 400, color: 'var(--stone-900)', marginBottom: '4px' }}>Overview</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{clients.length} clients &nbsp;·&nbsp; {unansweredIds.size} unread &nbsp;·&nbsp; {clients.filter(c => !completedToday.has(c.id) && c.start_date).length} haven't done today's assignment</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {[
                  ...clients.filter(c => unansweredIds.has(c.id)),
                  ...clients.filter(c => !unansweredIds.has(c.id) && !completedToday.has(c.id) && c.start_date),
                  ...clients.filter(c => !unansweredIds.has(c.id) && completedToday.has(c.id)),
                  ...clients.filter(c => !unansweredIds.has(c.id) && !completedToday.has(c.id) && !c.start_date),
                ].map(c => {
                  const hasMsg = unansweredIds.has(c.id)
                  const done = completedToday.has(c.id)
                  const day = calcCurrentDay(c)
                  const lastMsg = lastAdminMsg[c.id]
                  const daysSinceMsg = lastMsg ? Math.floor((Date.now() - new Date(lastMsg).getTime()) / 86400000) : null
                  const needsMessage = daysSinceMsg === null || daysSinceMsg >= 3
                  return (
                    <div key={c.id} onClick={() => selectClient(c.id)} style={{ background: 'white', border: `1px solid ${hasMsg ? '#fdba74' : 'var(--stone-200)'}`, borderRadius: '14px', padding: '16px 20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '16px', transition: 'box-shadow 0.15s' }}
                      onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 2px 12px rgba(0,0,0,0.07)')}
                      onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
                    >
                      {/* Avatar */}
                      <div style={{ position: 'relative', flexShrink: 0 }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: hasMsg ? '#f97316' : 'var(--blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 800, color: 'white' }}>{initials(c.name)}</div>
                        {hasMsg && <div style={{ position: 'absolute', top: '-2px', right: '-2px', width: '11px', height: '11px', borderRadius: '50%', background: '#f97316', border: '2px solid white' }} />}
                      </div>
                      {/* Info */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--stone-900)', marginBottom: '3px' }}>{c.name}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Day {day} &nbsp;·&nbsp; {c.email}</div>
                      </div>
                      {/* Status badges */}
                      <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                        {hasMsg && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#fff7ed', border: '1px solid #fdba74', borderRadius: '20px', padding: '4px 12px' }}>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2.5" strokeLinecap="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#f97316' }}>New message</span>
                          </div>
                        )}
                        {needsMessage && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#fef9c3', border: '1px solid #fde047', borderRadius: '20px', padding: '4px 12px' }}>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ca8a04" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ca8a04' }}>{daysSinceMsg === null ? 'Never messaged' : `${daysSinceMsg}d no message`}</span>
                          </div>
                        )}
                        {c.start_date && (
                          done ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '20px', padding: '4px 12px' }}>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="3" strokeLinecap="round"><path d="M20 6L9 17l-5-5"/></svg>
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#16a34a' }}>Done today</span>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#fafafa', border: '1px solid var(--stone-200)', borderRadius: '20px', padding: '4px 12px' }}>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#a1a1aa" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#a1a1aa' }}>Not done yet</span>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <>
              {/* Profile header */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '20px', marginBottom: '28px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontFamily: 'var(--font-instrument)', fontSize: 'clamp(1.6rem,3vw,2.2rem)', fontWeight: 400, color: 'var(--stone-900)', marginBottom: '4px' }}>{currentClient.name}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Started {startDate(currentClient)} &nbsp;·&nbsp; Day {calcCurrentDay(currentClient)} &nbsp;·&nbsp; {currentClient.email}</div>
                </div>
                <button onClick={() => deleteClient(currentClient.id)} style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '10px 18px', borderRadius: '9px', border: 'none', cursor: 'pointer', background: '#fee2e2', color: 'var(--red)', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
                  Delete client
                </button>
              </div>

              {/* Inner tabs */}
              <div style={{ display: 'flex', gap: '4px', marginBottom: '24px', background: 'white', border: '1px solid var(--stone-200)', borderRadius: '12px', padding: '4px' }}>
                {(['details', 'onboarding', 'case', 'checkins', 'weekly', 'assignments', 'progress', 'activity', 'workout'] as AdminTab[]).map(t => (
                  <button key={t} onClick={() => setAdminTab(t)} style={{ flex: 1, fontFamily: 'inherit', fontSize: '0.73rem', fontWeight: 700, padding: '9px 6px', borderRadius: '9px', border: 'none', background: adminTab === t ? 'var(--blue)' : 'none', color: adminTab === t ? 'white' : 'var(--text-muted)', cursor: 'pointer', transition: 'all 0.2s', textTransform: 'capitalize' }}>
                    {t === 'case' ? 'Evidence' : t === 'checkins' ? `Check-ins (${checkinMessages.filter(m => !m.from_admin).length})` : t === 'weekly' ? `Weekly (${weeklyCheckins.length})` : t === 'progress' ? 'Progress' : t === 'assignments' ? `Assign.` : t === 'activity' ? 'Activity' : t === 'workout' ? 'Workout' : t === 'onboarding' ? `Intake${onboardingData ? ' ✓' : ''}` : 'Details'}
                  </button>
                ))}
              </div>

              {/* ── DETAILS TAB ── */}
              {adminTab === 'details' && (
                <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '24px', marginBottom: '24px' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '18px' }}>Client details</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    {[
                      { label: 'Full name', val: editName, set: setEditName, type: 'text' },
                      { label: 'Email', val: editEmail, set: setEditEmail, type: 'email' },
                      { label: 'Start date', val: editDate, set: setEditDate, type: 'date' },
                      { label: 'Current day', val: String(editDay), set: (v: string) => setEditDay(parseInt(v) || 1), type: 'number' },
                    ].map(f => (
                      <div key={f.label}>
                        <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>{f.label}</label>
                        <input type={f.type} value={f.val} onChange={e => { f.set(e.target.value); setDirty(true) }} style={{ fontFamily: 'inherit', fontSize: '0.9rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', outline: 'none', width: '100%' }} />
                      </div>
                    ))}
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Program type</label>
                      <div
                        onClick={() => { setEditUnlearnPainOnly(v => !v); setDirty(true) }}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderRadius: '10px', border: `1.5px solid ${editUnlearnPainOnly ? 'var(--blue)' : 'var(--stone-200)'}`, background: editUnlearnPainOnly ? 'var(--blue-pale)' : 'var(--stone-50)', cursor: 'pointer', transition: 'all 0.15s' }}
                      >
                        <div>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--stone-900)' }}>Unlearn Pain only</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>Hides the "My emotions matter" reminder from the daily check-in screen</div>
                        </div>
                        <div style={{ width: '40px', height: '24px', borderRadius: '12px', background: editUnlearnPainOnly ? 'var(--blue)' : 'var(--stone-300)', position: 'relative', flexShrink: 0, transition: 'background 0.2s', marginLeft: '16px' }}>
                          <div style={{ position: 'absolute', top: '3px', left: editUnlearnPainOnly ? '19px' : '3px', width: '18px', height: '18px', borderRadius: '50%', background: 'white', transition: 'left 0.2s' }} />
                        </div>
                      </div>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Daily exercises</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {[
                          { val: 'somatic_only', label: 'Somatic + Visualization', desc: 'Alternates every 2 days — somatic tracking, then visualization' },
                          { val: 'none', label: 'None', desc: 'No daily exercise shown' },
                        ].map(opt => (
                          <label key={opt.val} onClick={() => { setEditExerciseMode(opt.val); setDirty(true) }} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '12px 14px', borderRadius: '10px', border: `1.5px solid ${editExerciseMode === opt.val ? 'var(--blue)' : 'var(--stone-200)'}`, background: editExerciseMode === opt.val ? 'var(--blue-pale)' : 'var(--stone-50)', cursor: 'pointer', transition: 'all 0.15s' }}>
                            <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: `2px solid ${editExerciseMode === opt.val ? 'var(--blue)' : 'var(--stone-300)'}`, background: editExerciseMode === opt.val ? 'var(--blue)' : 'white', flexShrink: 0, marginTop: '1px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {editExerciseMode === opt.val && <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'white' }} />}
                            </div>
                            <div>
                              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--stone-900)' }}>{opt.label}</div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>{opt.desc}</div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Notes (internal only)</label>
                      <textarea value={editNotes} onChange={e => { setEditNotes(e.target.value); setDirty(true) }} style={{ fontFamily: 'inherit', fontSize: '0.9rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', outline: 'none', resize: 'vertical', minHeight: '80px', lineHeight: 1.6, width: '100%' }} />
                    </div>
                  </div>
                </div>
              )}

              {/* ── CASE TAB (evidence_items) ── */}
              {adminTab === 'case' && (() => {
                const forItems = evidenceItems.filter(i => i.side === 'for')
                const againstItems = evidenceItems.filter(i => i.side === 'against')
                return (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    {/* FOR column */}
                    <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--blue)', borderBottom: '2px solid var(--blue)', paddingBottom: '8px' }}>Why it's brain-generated pain</div>
                      {forItems.map(item => (
                        <div key={item.id} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '9px', padding: '10px 12px' }}>
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--blue)', flexShrink: 0, marginTop: '6px', opacity: 0.5 }} />
                          <div style={{ flex: 1, fontSize: '0.85rem', color: 'var(--stone-900)', lineHeight: 1.5 }}>{item.text}</div>
                          <button onClick={() => deleteEvidenceItem(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--stone-300)', flexShrink: 0, padding: '2px', display: 'flex' }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
                          </button>
                        </div>
                      ))}
                      <div style={{ display: 'flex', gap: '7px', alignItems: 'flex-start', marginTop: '4px' }}>
                        <textarea value={newForText} onChange={e => setNewForText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addEvidenceItem('for', newForText) } }} placeholder="Add a reason..." rows={2} style={{ flex: 1, fontFamily: 'inherit', fontSize: '0.85rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 11px', resize: 'none', outline: 'none', lineHeight: 1.5 }} />
                        <button onClick={() => addEvidenceItem('for', newForText)} style={{ fontFamily: 'inherit', fontSize: '0.78rem', fontWeight: 700, padding: '9px 13px', background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', flexShrink: 0 }}>Add</button>
                      </div>
                    </div>

                    {/* AGAINST column */}
                    <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--stone-500)', borderBottom: '2px solid var(--stone-200)', paddingBottom: '8px' }}>Why they thought it was structural</div>
                      {againstItems.map(item => (
                        <div key={item.id} style={{ background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '9px', padding: '10px 12px' }}>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                            <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--stone-300)', flexShrink: 0, marginTop: '6px' }} />
                            <div style={{ flex: 1, fontSize: '0.85rem', color: 'var(--stone-700)', lineHeight: 1.5, textDecoration: item.counter_argument ? 'line-through' : 'none', opacity: item.counter_argument ? 0.6 : 1 }}>{item.text}</div>
                            <button onClick={() => deleteEvidenceItem(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--stone-300)', flexShrink: 0, padding: '2px', display: 'flex' }}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
                            </button>
                          </div>
                          {item.counter_argument && editingCounter !== item.id && (
                            <div style={{ marginLeft: '14px', marginTop: '8px', background: 'rgba(249,115,22,0.06)', border: '1px solid rgba(249,115,22,0.15)', borderRadius: '7px', padding: '8px 10px' }}>
                              <div style={{ fontSize: '0.6rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#f97316', marginBottom: '3px' }}>The Truth</div>
                              <div style={{ fontSize: '0.82rem', color: 'var(--stone-700)', lineHeight: 1.5 }}>{item.counter_argument}</div>
                              <button onClick={() => { setEditingCounter(item.id); setCounterInput(item.counter_argument || '') }} style={{ fontFamily: 'inherit', fontSize: '0.7rem', color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0 0', display: 'block' }}>Edit</button>
                            </div>
                          )}
                          {editingCounter === item.id && (
                            <div style={{ marginLeft: '14px', marginTop: '8px', display: 'flex', gap: '6px' }}>
                              <textarea value={counterInput} onChange={e => setCounterInput(e.target.value)} rows={2} placeholder="The Truth..." style={{ flex: 1, fontFamily: 'inherit', fontSize: '0.82rem', color: 'var(--stone-900)', background: 'white', border: '1px solid var(--stone-200)', borderRadius: '7px', padding: '7px 9px', resize: 'none', outline: 'none', lineHeight: 1.5 }} />
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <button onClick={() => saveCounter(item.id, counterInput)} style={{ fontFamily: 'inherit', fontSize: '0.72rem', fontWeight: 700, padding: '6px 10px', background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Save</button>
                                <button onClick={() => { setEditingCounter(null); setCounterInput('') }} style={{ fontFamily: 'inherit', fontSize: '0.72rem', fontWeight: 600, padding: '6px 10px', background: 'var(--stone-100)', color: 'var(--stone-700)', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                              </div>
                            </div>
                          )}
                          {!item.counter_argument && editingCounter !== item.id && (
                            <button onClick={() => { setEditingCounter(item.id); setCounterInput('') }} style={{ marginLeft: '14px', marginTop: '6px', fontFamily: 'inherit', fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', background: 'none', border: '1px dashed var(--stone-300)', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer' }}>+ Add "The Truth"</button>
                          )}
                        </div>
                      ))}
                      <div style={{ display: 'flex', gap: '7px', alignItems: 'flex-start', marginTop: '4px' }}>
                        <textarea value={newAgainstText} onChange={e => setNewAgainstText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addEvidenceItem('against', newAgainstText) } }} placeholder="Add a structural belief..." rows={2} style={{ flex: 1, fontFamily: 'inherit', fontSize: '0.85rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 11px', resize: 'none', outline: 'none', lineHeight: 1.5 }} />
                        <button onClick={() => addEvidenceItem('against', newAgainstText)} style={{ fontFamily: 'inherit', fontSize: '0.78rem', fontWeight: 700, padding: '9px 13px', background: 'var(--stone-900)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', flexShrink: 0 }}>Add</button>
                      </div>
                    </div>
                  </div>
                )
              })()}

              {/* ── CHECKINS TAB ── */}
              {adminTab === 'checkins' && (
                <div style={{ maxWidth: '680px' }}>

                  {/* Message templates */}
                  <div style={{ background: 'white', border: '1px solid var(--stone-200)', borderRadius: '14px', padding: '16px 20px', marginBottom: '20px' }}>
                    <div style={{ fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '12px' }}>Quick prompts — click to load</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {[
                        { label: 'Course', text: 'Have you picked up anything recently from the videos in the course? Anything that stood out to you and made a lot of sense, or something that made no sense you might want to talk about?' },
                        { label: 'Somatic', text: 'How has the somatic tracking been recently? Have you found it easier and easier to watch the pain from that curious and observant point of view? Has anything come up during your sessions recently?' },
                        { label: 'Activity', text: 'Give me a progress update on activity — how has your mindset been during? Have you had less fear going into movements, not necessarily less symptoms, but fear itself?' },
                        { label: 'Visualization', text: 'How\'s the visualization been? Does it make you feel good and excited or is there a bit of hesitation and doubt going into those sessions?' },
                        { label: 'State of mind', text: 'How has the state of your mind been recently? As in what type of thoughts are coming up regarding this process and the pain itself? Any negative thoughts and doubt?' },
                        { label: 'Emotions & pain', text: 'Have you noticed any correlation between stress and symptoms and the general state of your body at all recently?' },
                        { label: 'Biggest doubt', text: 'What\'s the single biggest thought or doubt or thing that you think is holding you back mentally right now? If any at all.' },
                        { label: 'Affirmations', text: 'How have you been feeling about the affirmations lately? Have you found them helpful for instilling that belief in your mind and replacing the negative thoughts that come up? Any emotion that comes up while you say them?' },
                        { label: 'Old habits', text: 'Any habits recently that you\'ve caught yourself doing that are part of that old pattern that you have shut down? Or do you feel like your habits are locked in at this point?' },
                        { label: 'Conviction', text: 'What\'s your level of conviction and confidence in the mind-body diagnosis at this point right now? Has that changed at all recently?' },
                      ].map(t => (
                        <button key={t.label} onClick={() => setReplyText(t.text)} style={{ fontFamily: 'inherit', fontSize: '0.76rem', fontWeight: 700, padding: '6px 13px', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '20px', cursor: 'pointer', color: 'var(--stone-700)', transition: 'all 0.15s' }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'var(--blue)'; e.currentTarget.style.color = 'white'; e.currentTarget.style.borderColor = 'var(--blue)' }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'var(--stone-50)'; e.currentTarget.style.color = 'var(--stone-700)'; e.currentTarget.style.borderColor = 'var(--stone-200)' }}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
                    {checkinMessages.length === 0 ? (
                      <div style={{ background: 'white', border: '1px solid var(--stone-200)', borderRadius: '14px', padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                        No check-ins yet from this client.
                      </div>
                    ) : checkinMessages.map(msg => (
                      <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: msg.from_admin ? 'flex-end' : 'flex-start' }}>
                        <div style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '5px' }}>
                          {msg.from_admin ? 'You (Serge)' : currentClient!.name.split(' ')[0]} · {new Date(msg.created_at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} {new Date(msg.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div style={{ maxWidth: '88%', background: msg.from_admin ? 'var(--blue)' : 'white', color: msg.from_admin ? 'white' : 'var(--stone-900)', border: msg.from_admin ? 'none' : '1px solid var(--stone-200)', borderRadius: msg.from_admin ? '14px 4px 14px 14px' : '4px 14px 14px 14px', padding: '14px 18px', fontSize: '0.88rem', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                          {msg.content}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Reply box */}
                  <div style={{ background: 'white', border: '1.5px solid var(--stone-200)', borderRadius: '14px', overflow: 'hidden' }}>
                    <textarea
                      value={replyText}
                      onChange={e => setReplyText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) sendReply() }}
                      placeholder="Write a reply to this client..."
                      rows={3}
                      style={{ width: '100%', fontFamily: 'inherit', fontSize: '0.88rem', color: 'var(--stone-900)', border: 'none', padding: '14px 16px', resize: 'none', outline: 'none', lineHeight: 1.6, background: 'transparent' }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderTop: '1px solid var(--stone-100)' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>⌘ + Enter to send</span>
                      <button onClick={sendReply} disabled={!replyText.trim() || replying} style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '9px 18px', background: replyText.trim() ? 'var(--blue)' : 'var(--stone-100)', color: replyText.trim() ? 'white' : 'var(--text-muted)', border: 'none', borderRadius: '8px', cursor: replyText.trim() ? 'pointer' : 'not-allowed' }}>
                        {replying ? 'Sending...' : 'Send reply'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── EVIDENCE TAB (legacy) ── */}
              {adminTab === 'evidence' && (
                <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '24px' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '18px' }}>Personal Evidence Sheet</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '16px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {SECTIONS.map((s, i) => {
                        const count = (pendingEvidence[s.id] || []).length
                        const active = s.id === activeSection
                        return (
                          <button key={s.id} onClick={() => { setActiveSection(s.id); setEvInput('') }} style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '10px 12px', borderRadius: '8px', fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 600, color: active ? 'var(--blue)' : 'var(--text-muted)', background: active ? 'var(--blue-pale)' : 'none', border: 'none', cursor: 'pointer', textAlign: 'left', width: '100%', transition: 'all 0.15s' }}>
                            <span style={{ width: '20px', height: '20px', borderRadius: '50%', flexShrink: 0, background: active ? 'var(--blue)' : 'var(--stone-100)', color: active ? 'white' : 'var(--text-muted)', fontSize: '0.65rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                            <span style={{ flex: 1, lineHeight: 1.3 }}>{s.title}</span>
                            {count > 0 && <span style={{ fontSize: '0.65rem', fontWeight: 700, background: 'rgba(27,79,216,0.1)', color: 'var(--blue)', padding: '1px 7px', borderRadius: '100px' }}>{count}</span>}
                          </button>
                        )
                      })}
                    </div>
                    <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '14px', padding: '22px', minHeight: '320px' }}>
                      <div style={{ fontFamily: 'var(--font-instrument)', fontSize: '1.2rem', fontWeight: 400, color: 'var(--stone-900)', marginBottom: '18px' }}>{activeSecObj.title}</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
                        {(pendingEvidence[activeSection] || []).length === 0
                          ? <div style={{ fontSize: '0.82rem', color: 'var(--stone-300)', fontStyle: 'italic', padding: '4px 0 10px' }}>No entries yet.</div>
                          : (pendingEvidence[activeSection] || []).map((e, idx) => (
                            <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '9px', padding: '10px 12px' }}>
                              <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--blue)', flexShrink: 0, marginTop: '6px', opacity: 0.5 }} />
                              <div style={{ flex: 1, fontSize: '0.88rem', color: 'var(--stone-900)', lineHeight: 1.55 }}>{e.text}</div>
                              <button onClick={() => removeEvEntry(activeSection, idx)} style={{ background: 'none', border: 'none', cursor: 'pointer', width: '24px', height: '24px', borderRadius: '5px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--stone-300)', flexShrink: 0 }}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
                              </button>
                            </div>
                          ))
                        }
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                        <textarea value={evInput} onChange={e => setEvInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addEvEntry() } }} placeholder="Add an evidence entry…" rows={2} style={{ flex: 1, fontFamily: 'inherit', fontSize: '0.88rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', resize: 'none', outline: 'none', minHeight: '42px', lineHeight: 1.5 }} />
                        <button onClick={addEvEntry} style={{ fontFamily: 'inherit', fontSize: '0.8rem', fontWeight: 700, padding: '10px 16px', background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>Add
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── ASSIGNMENTS TAB ── */}
              {adminTab === 'assignments' && (
                <div>
                  {/* Add assignment form */}
                  <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '24px', marginBottom: '20px' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '18px' }}>Add assignment</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '120px 160px 1fr', gap: '12px', marginBottom: '12px' }}>
                      <div>
                        <label style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Day</label>
                        <input type="number" min="1" value={newAssignDay} onChange={e => setNewAssignDay(parseInt(e.target.value) || 1)} style={{ fontFamily: 'inherit', fontSize: '0.9rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', outline: 'none', width: '100%' }} />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Type</label>
                        <select value={newAssignType} onChange={e => { setNewAssignType(e.target.value as 'video'|'article'|'exercise'); setNewAssignContentId(''); setNewAssignTitle('') }} style={{ fontFamily: 'inherit', fontSize: '0.9rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', outline: 'none', width: '100%' }}>
                          <option value="video">Video</option>
                          <option value="article">Article</option>
                          <option value="exercise">Exercise</option>
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Content</label>
                        <select value={newAssignContentId} onChange={e => handleContentSelect(e.target.value)} style={{ fontFamily: 'inherit', fontSize: '0.9rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', outline: 'none', width: '100%' }}>
                          <option value="">— Select —</option>
                          {getContentOptions().map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                        </select>
                      </div>
                    </div>
                    <div style={{ marginBottom: '12px' }}>
                      <label style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Title (auto-filled, editable)</label>
                      <input value={newAssignTitle} onChange={e => setNewAssignTitle(e.target.value)} placeholder="Assignment title…" style={{ fontFamily: 'inherit', fontSize: '0.9rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', outline: 'none', width: '100%' }} />
                    </div>
                    <div style={{ marginBottom: '16px' }}>
                      <label style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Instructions for client (optional)</label>
                      <textarea value={newAssignNotes} onChange={e => setNewAssignNotes(e.target.value)} placeholder="e.g. Focus on the part about somatic tracking, apply it to your shoulder pain…" rows={2} style={{ fontFamily: 'inherit', fontSize: '0.9rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', outline: 'none', resize: 'none', lineHeight: 1.5, width: '100%' }} />
                    </div>
                    <button onClick={addAssignment} style={{ fontFamily: 'inherit', fontSize: '0.85rem', fontWeight: 700, padding: '11px 24px', background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '9px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
                      Add to Day {newAssignDay}
                    </button>
                  </div>

                  {/* Existing assignments */}
                  <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '24px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                        All assignments ({assignments.length})
                      </div>
                      {uniqueDays.length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button onClick={() => setAssignFilter('all')} style={{ fontFamily: 'inherit', fontSize: '0.72rem', fontWeight: 700, padding: '4px 12px', borderRadius: '100px', border: '1px solid', background: assignFilter === 'all' ? 'var(--blue)' : 'white', color: assignFilter === 'all' ? 'white' : 'var(--text-muted)', borderColor: assignFilter === 'all' ? 'var(--blue)' : 'var(--stone-200)', cursor: 'pointer' }}>All</button>
                          {uniqueDays.map(d => (
                            <button key={d} onClick={() => setAssignFilter(d)} style={{ fontFamily: 'inherit', fontSize: '0.72rem', fontWeight: 700, padding: '4px 12px', borderRadius: '100px', border: '1px solid', background: assignFilter === d ? 'var(--blue)' : 'white', color: assignFilter === d ? 'white' : 'var(--text-muted)', borderColor: assignFilter === d ? 'var(--blue)' : 'var(--stone-200)', cursor: 'pointer' }}>Day {d}</button>
                          ))}
                        </div>
                      )}
                    </div>

                    {filteredAssignments.length === 0 ? (
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', padding: '32px 0' }}>No assignments yet. Add one above.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {filteredAssignments.map(a => (
                          <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '10px', padding: '12px 14px' }}>
                            <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '3px 9px', borderRadius: '100px', background: 'rgba(27,79,216,0.1)', color: 'var(--blue)', flexShrink: 0, marginTop: '2px' }}>Day {a.day_number}</span>
                            <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '3px 9px', borderRadius: '100px', background: 'var(--stone-200)', color: 'var(--stone-700)', flexShrink: 0, marginTop: '2px', textTransform: 'capitalize' }}>{a.type}</span>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--stone-900)' }}>{a.title}</div>
                              {a.notes && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '3px', lineHeight: 1.5 }}>{a.notes}</div>}
                            </div>
                            <button onClick={() => deleteAssignment(a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', width: '28px', height: '28px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--stone-300)', flexShrink: 0, transition: 'all 0.15s' }}>
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── PROGRESS TAB ── */}
              {adminTab === 'progress' && (() => {
                const completionMap: Record<number, DayCompletion> = {}
                for (const row of progressData) completionMap[row.day_number] = row
                const currentDay = (() => {
                  if (!currentClient.start_date) return 1
                  const [y, m, d] = currentClient.start_date.slice(0, 10).split('-').map(Number)
                  const start = new Date(y, m - 1, d)
                  const today = new Date(); today.setHours(0, 0, 0, 0)
                  return Math.max(1, Math.floor((today.getTime() - start.getTime()) / 86400000) + 1)
                })()
                const totalDone = progressData.filter(r => r.content_done && r.assignment_done).length
                const contentDone = progressData.filter(r => r.content_done).length
                const assignDone = progressData.filter(r => r.assignment_done).length
                return (
                  <div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '20px' }}>
                      {[
                        { label: 'Days fully complete', value: totalDone, total: currentDay },
                        { label: 'Content watched/read', value: contentDone, total: currentDay },
                        { label: 'Assignments done', value: assignDone, total: currentDay },
                      ].map(s => (
                        <div key={s.label} style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '14px', padding: '18px 20px' }}>
                          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--blue)', lineHeight: 1 }}>{s.value}<span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 500 }}>/{s.total}</span></div>
                          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginTop: '6px' }}>{s.label}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', overflow: 'hidden' }}>
                      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--stone-100)', display: 'grid', gridTemplateColumns: '60px 1fr 120px 140px', gap: '12px', fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                        <div>Day</div><div>Content</div><div>Watched/Read</div><div>Assignment</div>
                      </div>
                      <div style={{ maxHeight: '520px', overflowY: 'auto' }}>
                        {Array.from({ length: currentDay }, (_, i) => i + 1).map(day => {
                          const row = completionMap[day]
                          const contentDone = row?.content_done ?? false
                          const assignDone = row?.assignment_done ?? false
                          const entry = CURRICULUM.find(c => c.day === day)
                          const label = entry ? (entry.type === 'video' ? (entry.part ? `Video pt ${entry.part.current}/${entry.part.total}` : 'Video') : 'Article') : '—'
                          return (
                            <div key={day} style={{ display: 'grid', gridTemplateColumns: '60px 1fr 120px 140px', gap: '12px', padding: '12px 20px', borderBottom: '1px solid var(--stone-50)', alignItems: 'center', background: contentDone && assignDone ? '#f0fdf4' : 'transparent' }}>
                              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--stone-700)' }}>{day}</div>
                              <div style={{ fontSize: '0.82rem', color: 'var(--stone-700)' }}>{label}</div>
                              <div>
                                {contentDone
                                  ? <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#16a34a', background: '#dcfce7', padding: '3px 10px', borderRadius: '100px' }}>Done</span>
                                  : <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', background: 'var(--stone-100)', padding: '3px 10px', borderRadius: '100px' }}>Not yet</span>}
                              </div>
                              <div>
                                {assignDone
                                  ? <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#16a34a', background: '#dcfce7', padding: '3px 10px', borderRadius: '100px' }}>Done</span>
                                  : <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', background: 'var(--stone-100)', padding: '3px 10px', borderRadius: '100px' }}>Not yet</span>}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )
              })()}

              {/* ── NOTES (shown inside progress tab) ── */}
              {adminTab === 'progress' && assignmentNotes.length > 0 && (
                <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '24px', marginTop: '20px' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '16px' }}>Client notes ({assignmentNotes.length} days)</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {assignmentNotes.map(n => (
                      <div key={n.day_number} style={{ display: 'flex', gap: '14px', padding: '12px 14px', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '10px' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--blue)', background: 'var(--blue-pale)', padding: '4px 10px', borderRadius: '100px', flexShrink: 0, alignSelf: 'flex-start', whiteSpace: 'nowrap' }}>Day {n.day_number}</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--stone-800)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{n.note}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── WORKOUT PLAN TAB ── */}
              {adminTab === 'workout' && (
                <div>
                  {/* Create plan or show existing */}
                  {!workoutPlan ? (
                    <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '24px', marginBottom: '20px' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '14px' }}>Create a plan</div>
                      <input
                        value={newPlanName}
                        onChange={e => setNewPlanName(e.target.value)}
                        placeholder="Plan name, e.g. Upper / Lower Split"
                        style={{ fontFamily: 'inherit', fontSize: '0.88rem', border: '1px solid var(--stone-200)', borderRadius: '10px', padding: '10px 14px', outline: 'none', color: 'var(--stone-900)', width: '100%', boxSizing: 'border-box', marginBottom: '12px' }}
                      />
                      <button
                        onClick={async () => {
                          if (!newPlanName.trim() || !currentClient) return
                          const { data, error } = await supabase.from('activity_plans').insert({ client_id: currentClient.id, name: newPlanName.trim() }).select('id,name,description').single()
                          if (error) { showToast('Error: ' + error.message, 'error'); return }
                          if (data) { setWorkoutPlan(data); setAdminWorkouts([]); setNewPlanName('') }
                        }}
                        disabled={!newPlanName.trim()}
                        style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '10px 20px', background: newPlanName.trim() ? 'var(--blue)' : 'var(--stone-200)', color: newPlanName.trim() ? 'white' : 'var(--text-muted)', border: 'none', borderRadius: '9px', cursor: newPlanName.trim() ? 'pointer' : 'not-allowed' }}
                      >
                        Create plan
                      </button>
                    </div>
                  ) : (
                    <div>
                      {/* Plan header */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--stone-900)' }}>{workoutPlan.name}</div>
                        <button
                          onClick={async () => { if (!confirm('Delete this plan?')) return; await supabase.from('activity_plans').delete().eq('id', workoutPlan.id); setWorkoutPlan(null); setAdminWorkouts([]) }}
                          style={{ fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, padding: '7px 12px', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
                        >
                          Delete plan
                        </button>
                      </div>

                      {/* Workouts grouped by week */}
                      {(() => {
                        const maxWeek = adminWorkouts.length ? Math.max(...adminWorkouts.map(w => w.week_number || 1)) : 0
                        const weeks = Array.from({ length: maxWeek }, (_, i) => i + 1)
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', marginBottom: '16px' }}>
                            {weeks.map(week => {
                              const weekWorkouts = adminWorkouts.filter(w => (w.week_number || 1) === week)
                              return (
                                <div key={week}>
                                  <div style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--blue)', marginBottom: '10px' }}>Week {week}</div>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '10px' }}>
                                    {weekWorkouts.map(w => (
                                      <div key={w.id} style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '14px', overflow: 'hidden' }}>
                                        <div style={{ background: 'var(--stone-50)', padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--stone-100)', gap: '8px' }}>
                                          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--stone-900)' }}>{w.name}</div>
                                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                            {copyingWorkout?.id === w.id ? (
                                              <>
                                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Copy to week:</span>
                                                <input
                                                  type="number" min="1"
                                                  value={copyingWorkout.targetWeek}
                                                  onChange={e => setCopyingWorkout({ id: w.id, targetWeek: e.target.value })}
                                                  style={{ fontFamily: 'inherit', fontSize: '0.82rem', border: '1px solid var(--stone-200)', borderRadius: '7px', padding: '5px 8px', outline: 'none', width: '60px', color: 'var(--stone-900)' }}
                                                />
                                                <button onClick={async () => {
                                                  const targetWeek = parseInt(copyingWorkout.targetWeek)
                                                  if (!targetWeek || !workoutPlan) return
                                                  const { data: newW } = await supabase.from('activity_workouts').insert({ plan_id: workoutPlan.id, name: w.name, week_number: targetWeek, sort_order: adminWorkouts.length }).select('id').single()
                                                  if (newW?.id && w.exercises.length) {
                                                    await supabase.from('activity_exercises').insert(w.exercises.map((ex, i) => ({ workout_id: newW.id, name: ex.name, exercise_type: ex.exercise_type, sets: ex.sets, reps: ex.reps, duration: ex.duration, notes: ex.notes, sort_order: i })))
                                                  }
                                                  setCopyingWorkout(null)
                                                  loadWorkoutPlan(currentClient!.id)
                                                }} style={{ fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, padding: '6px 12px', background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '7px', cursor: 'pointer' }}>Copy</button>
                                                <button onClick={() => setCopyingWorkout(null)} style={{ fontFamily: 'inherit', fontSize: '0.75rem', padding: '6px 10px', background: 'var(--stone-100)', color: 'var(--text-muted)', border: 'none', borderRadius: '7px', cursor: 'pointer' }}>Cancel</button>
                                              </>
                                            ) : (
                                              <button onClick={() => setCopyingWorkout({ id: w.id, targetWeek: String(week + 1) })} style={{ fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, padding: '6px 10px', background: 'var(--stone-100)', color: 'var(--stone-900)', border: 'none', borderRadius: '7px', cursor: 'pointer' }}>Copy</button>
                                            )}
                                            <button onClick={() => setAddingExerciseTo(addingExerciseTo === w.id ? null : w.id)} style={{ fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, padding: '6px 12px', background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '7px', cursor: 'pointer' }}>+ Add exercise</button>
                                            <button onClick={async () => { await supabase.from('activity_workouts').delete().eq('id', w.id); loadWorkoutPlan(currentClient!.id) }} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '7px', padding: '6px 10px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700, fontFamily: 'inherit' }}>✕</button>
                                          </div>
                                        </div>
                                        {w.exercises.length > 0 && (
                                          <div>
                                            {w.exercises.map((ex, i) => {
                                              const type = ex.exercise_type || 'weightlifting'
                                              return (
                                                <div key={ex.id} style={{ padding: '10px 18px', borderBottom: i < w.exercises.length - 1 ? '1px solid var(--stone-50)' : 'none', display: 'grid', gridTemplateColumns: '1fr auto auto auto', gap: '12px', alignItems: 'center' }}>
                                                  <div>
                                                    <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--stone-900)' }}>{ex.name}</div>
                                                    {ex.notes && <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>{ex.notes}</div>}
                                                  </div>
                                                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '3px 8px', borderRadius: '100px', background: type === 'weightlifting' ? '#eff6ff' : type === 'activity' ? '#f0fdf4' : '#f4f4f5', color: type === 'weightlifting' ? '#1d4ed8' : type === 'activity' ? '#16a34a' : '#71717a' }}>
                                                    {type === 'weightlifting' ? 'Weights' : type === 'activity' ? 'Activity' : 'BW'}
                                                  </span>
                                                  {type === 'activity' ? (
                                                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{ex.duration || '—'}</span>
                                                  ) : (
                                                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{ex.sets || '?'}×{ex.reps || '?'}</span>
                                                  )}
                                                  <button onClick={async () => { await supabase.from('activity_exercises').delete().eq('id', ex.id); loadWorkoutPlan(currentClient!.id) }} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700, fontFamily: 'inherit' }}>✕</button>
                                                </div>
                                              )
                                            })}
                                          </div>
                                        )}
                                        {addingExerciseTo === w.id && (
                                          <div style={{ padding: '16px 18px', background: '#fafafa', borderTop: '1px solid var(--stone-100)' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: '10px', marginBottom: '10px' }}>
                                              <input value={newEx.name} onChange={e => setNewEx(p => ({ ...p, name: e.target.value }))} placeholder="Exercise name" style={{ fontFamily: 'inherit', fontSize: '0.84rem', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 12px', outline: 'none', color: 'var(--stone-900)' }} />
                                              <select value={newEx.type} onChange={e => setNewEx(p => ({ ...p, type: e.target.value }))} style={{ fontFamily: 'inherit', fontSize: '0.84rem', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 12px', outline: 'none', color: 'var(--stone-900)', background: 'white' }}>
                                                <option value="weightlifting">Weightlifting</option>
                                                <option value="bodyweight">Bodyweight</option>
                                                <option value="activity">Activity</option>
                                              </select>
                                            </div>
                                            {newEx.type === 'activity' ? (
                                              <input value={newEx.duration} onChange={e => setNewEx(p => ({ ...p, duration: e.target.value }))} placeholder="Duration (e.g. 30 min)" style={{ fontFamily: 'inherit', fontSize: '0.84rem', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 12px', outline: 'none', color: 'var(--stone-900)', width: '100%', boxSizing: 'border-box', marginBottom: '10px' }} />
                                            ) : (
                                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                                                <input value={newEx.sets} onChange={e => setNewEx(p => ({ ...p, sets: e.target.value }))} placeholder="Sets (e.g. 4)" style={{ fontFamily: 'inherit', fontSize: '0.84rem', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 12px', outline: 'none', color: 'var(--stone-900)' }} />
                                                <input value={newEx.reps} onChange={e => setNewEx(p => ({ ...p, reps: e.target.value }))} placeholder="Reps (e.g. 10)" style={{ fontFamily: 'inherit', fontSize: '0.84rem', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 12px', outline: 'none', color: 'var(--stone-900)' }} />
                                              </div>
                                            )}
                                            <input value={newEx.notes} onChange={e => setNewEx(p => ({ ...p, notes: e.target.value }))} placeholder="Coaching notes (optional)" style={{ fontFamily: 'inherit', fontSize: '0.84rem', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 12px', outline: 'none', color: 'var(--stone-900)', width: '100%', boxSizing: 'border-box', marginBottom: '10px' }} />
                                            {(newEx.type === 'weightlifting' || newEx.type === 'bodyweight') && (
                                              <input value={newEx.video_url} onChange={e => setNewEx(p => ({ ...p, video_url: e.target.value }))} placeholder="YouTube URL (optional)" style={{ fontFamily: 'inherit', fontSize: '0.84rem', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '9px 12px', outline: 'none', color: 'var(--stone-900)', width: '100%', boxSizing: 'border-box', marginBottom: '10px' }} />
                                            )}
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                              <button onClick={async () => { if (!newEx.name.trim()) return; await supabase.from('activity_exercises').insert({ workout_id: w.id, name: newEx.name.trim(), exercise_type: newEx.type, sets: newEx.sets || null, reps: newEx.reps || null, duration: newEx.duration || null, notes: newEx.notes || null, video_url: newEx.video_url || null, sort_order: w.exercises.length }); setNewEx({ name: '', type: 'weightlifting', sets: '', reps: '', duration: '', notes: '', video_url: '' }); loadWorkoutPlan(currentClient!.id) }} style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '9px 16px', background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Add</button>
                                              <button onClick={() => setAddingExerciseTo(null)} style={{ fontFamily: 'inherit', fontSize: '0.82rem', padding: '9px 14px', background: 'var(--stone-100)', color: 'var(--text-muted)', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Cancel</button>
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                  {/* Add workout to this week */}
                                  {addingWorkoutToWeek === week ? (
                                    <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '10px', padding: '12px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                                      <input value={newWorkoutName} onChange={e => setNewWorkoutName(e.target.value)} placeholder="Workout name, e.g. Upper A" style={{ fontFamily: 'inherit', fontSize: '0.84rem', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '8px 12px', outline: 'none', color: 'var(--stone-900)', flex: 1 }} />
                                      <button onClick={async () => { if (!newWorkoutName.trim() || !workoutPlan) return; await supabase.from('activity_workouts').insert({ plan_id: workoutPlan.id, name: newWorkoutName.trim(), week_number: week, sort_order: adminWorkouts.length }); setNewWorkoutName(''); setAddingWorkoutToWeek(null); loadWorkoutPlan(currentClient!.id) }} style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '8px 14px', background: 'var(--blue)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Add</button>
                                      <button onClick={() => setAddingWorkoutToWeek(null)} style={{ fontFamily: 'inherit', fontSize: '0.82rem', padding: '8px 12px', background: 'var(--stone-100)', color: 'var(--text-muted)', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Cancel</button>
                                    </div>
                                  ) : (
                                    <button onClick={() => { setAddingWorkoutToWeek(week); setNewWorkoutName('') }} style={{ fontFamily: 'inherit', fontSize: '0.8rem', fontWeight: 700, padding: '9px 16px', background: 'white', color: 'var(--blue)', border: '1.5px dashed rgba(27,79,216,0.25)', borderRadius: '10px', cursor: 'pointer', width: '100%' }}>+ Add workout to Week {week}</button>
                                  )}
                                </div>
                              )
                            })}
                            {/* Add new week */}
                            <button
                              onClick={async () => {
                                if (!workoutPlan) return
                                const nextWeek = maxWeek + 1
                                await supabase.from('activity_workouts').insert({ plan_id: workoutPlan.id, name: `Workout A`, week_number: nextWeek, sort_order: adminWorkouts.length })
                                loadWorkoutPlan(currentClient!.id)
                              }}
                              style={{ fontFamily: 'inherit', fontSize: '0.84rem', fontWeight: 700, padding: '12px 20px', background: 'white', color: 'var(--stone-900)', border: '1.5px dashed var(--stone-200)', borderRadius: '12px', cursor: 'pointer', width: '100%' }}
                            >+ Add Week {maxWeek + 1}</button>
                          </div>
                        )
                      })()}
                    </div>
                  )}
                </div>
              )}

              {/* ── WEEKLY TAB ── */}
              {adminTab === 'weekly' && (
                <div style={{ maxWidth: '680px' }}>
                  {weeklyCheckins.length === 0 ? (
                    <div style={{ background: 'white', border: '1px solid var(--stone-200)', borderRadius: '14px', padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                      No weekly check-ins submitted yet.
                    </div>
                  ) : weeklyCheckins.map(w => {
                    const weekLabel = new Date(w.week_start + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                    const qs = [
                      { label: 'Win from this week', value: w.win },
                      { label: 'More proof symptoms are mind-body', value: w.proof },
                      { label: 'Movement with less fear', value: w.movement },
                      { label: 'Biggest doubt', value: w.doubt },
                      { label: 'Question for Serge', value: w.question_for_serge },
                    ]
                    return (
                      <div key={w.id} style={{ background: 'white', border: '1px solid var(--stone-200)', borderRadius: '16px', overflow: 'hidden', marginBottom: '16px' }}>
                        <div style={{ background: 'var(--navy)', padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'white' }}>{w.period_day ? `Day ${w.period_day} check-in` : `Week of ${weekLabel}`}</div>
                          <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.4)' }}>{new Date(w.submitted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                        </div>
                        <div style={{ padding: '4px 0' }}>
                          {qs.map((q, i) => (
                            <div key={i} style={{ padding: '14px 20px', borderBottom: i < qs.length - 1 ? '1px solid var(--stone-100)' : 'none' }}>
                              <div style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '5px' }}>{q.label}</div>
                              <div style={{ fontSize: '0.88rem', color: q.value ? 'var(--stone-900)' : 'var(--text-muted)', fontStyle: q.value ? 'normal' : 'italic', lineHeight: 1.7 }}>{q.value || 'No answer'}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* ── ONBOARDING TAB ── */}
              {adminTab === 'onboarding' && (
                <div style={{ maxWidth: '720px' }}>
                  {!onboardingData ? (
                    <div style={{ background: 'white', border: '1px solid var(--stone-200)', borderRadius: '14px', padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                      No intake form submitted yet for this client.
                    </div>
                  ) : (() => {
                    const ob = onboardingData
                    const scoreBox = (val: number | null) => val == null ? null : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '8px', background: '#f97316', color: 'white', fontSize: '1rem', fontWeight: 800, flexShrink: 0 }}>{val}</span>
                    )
                    const sections = [
                      {
                        title: 'About their symptoms',
                        items: [
                          { label: 'Main symptoms & duration', value: ob.main_symptoms },
                          { label: 'Positions / movements that cause most pain', value: ob.pain_movements },
                          { label: 'Does the pain move around?', value: ob.pain_moves_around },
                          { label: 'Periods where symptoms were better or gone', value: ob.pain_free_periods },
                        ]
                      },
                      {
                        title: 'Their history',
                        items: [
                          { label: 'Everything tried + short-term relief', value: ob.treatments_tried },
                          { label: 'Previous diagnoses', value: ob.previous_diagnoses },
                          { label: 'What started it (their theory)', value: ob.pain_origin },
                          { label: 'Current medication or treatment', value: ob.current_medication },
                        ]
                      },
                      {
                        title: 'Mindset & motivation',
                        items: [
                          { label: 'Skepticism level', value: ob.skepticism_explain, score: ob.skepticism_level },
                          { label: 'Belief level (nervous system)', value: ob.belief_explain, score: ob.belief_level },
                          { label: 'Biggest doubt about this process', value: ob.biggest_doubt },
                          { label: 'Biggest fear around condition', value: ob.biggest_fear },
                          { label: 'Most excited to get back', value: ob.excited_to_get_back },
                          { label: 'Why they moved forward / what about Serge', value: ob.why_moved_forward },
                          { label: 'Activity goal when pain free', value: ob.activity_goal },
                          { label: 'Current stress level', value: ob.stress_explain, score: ob.stress_level },
                          { label: 'Mind-body prior knowledge', value: ob.mindbody_prior },
                        ]
                      },
                      {
                        title: 'About them as a person',
                        items: [
                          { label: 'Personality — worrier / people-pleaser / pressure', value: ob.personality_traits },
                          { label: 'Significant stressful events (past few years)', value: ob.recent_life_events },
                          { label: 'Significant events in childhood', value: ob.childhood_events },
                        ]
                      },
                    ]
                    return (
                      <div>
                        <div style={{ background: 'var(--navy)', borderRadius: '14px', padding: '16px 20px', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div>
                            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'white' }}>{ob.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginTop: '2px' }}>{ob.email}</div>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.35)' }}>Submitted {new Date(ob.submitted_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</div>
                        </div>
                        {sections.map((sec, si) => (
                          <div key={si} style={{ background: 'white', border: '1px solid var(--stone-200)', borderRadius: '14px', overflow: 'hidden', marginBottom: '16px' }}>
                            <div style={{ background: '#f4f4f5', padding: '12px 20px', borderBottom: '1px solid var(--stone-200)' }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>{sec.title}</div>
                            </div>
                            {sec.items.map((item, ii) => (
                              <div key={ii} style={{ padding: '14px 20px', borderBottom: ii < sec.items.length - 1 ? '1px solid var(--stone-100)' : 'none' }}>
                                <div style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>{item.label}</div>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                                  {('score' in item) && scoreBox((item as { score: number | null }).score)}
                                  <div style={{ fontSize: '0.88rem', color: item.value ? 'var(--stone-900)' : 'var(--text-muted)', fontStyle: item.value ? 'normal' : 'italic', lineHeight: 1.7 }}>
                                    {item.value || 'No answer'}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )
                  })()}
                </div>
              )}

              {/* ── ACTIVITY TAB ── */}
              {adminTab === 'activity' && (
                <div>
                  {/* Activity log */}
                  <div style={{ background: 'white', border: '1px solid rgba(27,79,216,0.08)', borderRadius: '16px', padding: '24px', marginBottom: '24px' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '18px' }}>Activity log</div>
                    {activityLog.length === 0 ? (
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', padding: '16px 0' }}>No activity recorded yet.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
                        {activityLog.map((a, i) => (
                          <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', padding: '12px 0', borderBottom: i < activityLog.length - 1 ? '1px solid var(--stone-100)' : 'none' }}>
                            <div style={{ width: '32px', height: '32px', flexShrink: 0, borderRadius: '8px', background: a.type === 'login' ? '#EEF2FC' : a.type === 'video' ? '#E1F5EE' : '#FAEEDA', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {a.type === 'login' && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1B4FD8" strokeWidth="2" strokeLinecap="round"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>}
                              {a.type === 'video' && <svg width="14" height="14" viewBox="0 0 24 24" fill="#0F6E56"><path d="M8 5v14l11-7z"/></svg>}
                              {a.type === 'article' && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#854F0B" strokeWidth="2" strokeLinecap="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--stone-900)' }}>
                                {a.type === 'login' ? 'Logged in' : a.type === 'video' ? `Watched video` : 'Read article'}
                                {a.day_number && <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: '6px' }}>· Day {a.day_number}</span>}
                              </div>
                              {a.content_title && <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{a.content_title}</div>}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', flexShrink: 0, marginTop: '2px' }}>{timeAgo(a.created_at)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Save bar — only for details/evidence tabs */}
      {dirty && (adminTab === 'details' || adminTab === 'evidence') && (
        <div style={{ position: 'fixed', bottom: 0, left: '280px', right: 0, zIndex: 99, background: 'white', borderTop: '1px solid var(--stone-200)', padding: '14px 40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>You have unsaved changes</div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={() => currentClient && selectClient(currentClient.id)} style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '10px 18px', borderRadius: '9px', background: 'white', color: 'var(--stone-700)', border: '1px solid var(--stone-200)', cursor: 'pointer' }}>Discard</button>
            <button onClick={saveClient} style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '10px 18px', borderRadius: '9px', background: 'var(--blue)', color: 'white', border: 'none', cursor: 'pointer' }}>Save changes</button>
          </div>
        </div>
      )}

      {/* New client modal */}
      {showModal && (
        <div onClick={() => setShowModal(false)} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(11,26,46,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'white', borderRadius: '18px', width: '100%', maxWidth: '500px', overflow: 'hidden' }}>
            <div style={{ padding: '22px 24px 18px', borderBottom: '1px solid var(--stone-100)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontFamily: 'var(--font-instrument)', fontSize: '1.3rem', fontWeight: 400, color: 'var(--stone-900)' }}>New client</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'var(--stone-100)', border: 'none', cursor: 'pointer', width: '30px', height: '30px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {[
                { label: 'Full name', val: newName, set: setNewName, type: 'text', ph: 'Sarah Connor' },
                { label: 'Email', val: newEmail, set: setNewEmail, type: 'email', ph: 'sarah@example.com' },
                { label: 'Program start date', val: newDate, set: setNewDate, type: 'date', ph: '' },
              ].map(f => (
                <div key={f.label}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>{f.label}</label>
                  <input type={f.type} value={f.val} onChange={e => f.set(e.target.value)} placeholder={f.ph} style={{ fontFamily: 'inherit', fontSize: '0.9rem', color: 'var(--stone-900)', background: 'var(--stone-50)', border: '1px solid var(--stone-200)', borderRadius: '8px', padding: '10px 12px', outline: 'none', width: '100%' }} />
                </div>
              ))}
            </div>
            <div style={{ padding: '16px 24px', borderTop: '1px solid var(--stone-100)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button onClick={() => setShowModal(false)} style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '10px 18px', borderRadius: '9px', background: 'white', color: 'var(--stone-700)', border: '1px solid var(--stone-200)', cursor: 'pointer' }}>Cancel</button>
              <button onClick={handleCreateClient} style={{ fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700, padding: '10px 18px', borderRadius: '9px', background: 'var(--blue)', color: 'white', border: 'none', cursor: 'pointer' }}>Create client</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 500, background: toast.type === 'success' ? '#065f46' : toast.type === 'error' ? '#991b1b' : 'var(--stone-900)', color: 'white', fontSize: '0.85rem', fontWeight: 600, padding: '12px 20px', borderRadius: '10px' }}>
          {toast.msg}
        </div>
      )}
    </div>
  )
}
