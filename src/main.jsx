import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Check, CheckCircle2, GripVertical, IndentDecrease, IndentIncrease, ListChecks, MoreHorizontal, Pencil, Plus,
  Search, Settings2, StickyNote, Trash2, Upload, Download, Wrench, X
} from 'lucide-react'
import './styles.css'
import './readable.css'

const starterTasks = [
  {
    id: 'alignment',
    title: 'Wheel alignment',
    category: 'Chassis og styretøj',
    description: 'Indstil hjulvinklerne efter fabrikantens specifikationer for sikker kørsel og ensartet dækslid.',
    time: '45 min.',
    updated: 'I dag',
    steps: [
      { id: 1, text: 'Kontrollér dæktryk og inspicér dækkene for ujævnt slid', done: true, note: 'Indstil alle dæk til værdierne på bilens mærkat.' },
      { id: 2, text: 'Kontrollér styretøj og ophæng for slør eller skader', done: true, note: '' },
      { id: 3, text: 'Montér målehovederne, og kompenser for fælgslaget', done: false, note: '' },
      { id: 4, text: 'Mål camber, caster og sporing på alle hjul', done: false, note: '' },
      { id: 5, text: 'Justér sporingen efter specifikationerne, og kontrollér alle målinger igen', done: false, note: '' },
      { id: 6, text: 'Prøvekør bilen, og kontrollér rattets position', done: false, note: '' }
    ]
  },
  {
    id: 'oil',
    title: 'Engine oil & filter',
    category: 'Motorsservice',
    description: 'Tøm og påfyld motorolie, og udskift oliefilter samt tætningsskive.',
    time: '30 min.',
    updated: 'I går',
    steps: [
      { id: 1, text: 'Varm motoren kort op, og hæv bilen sikkert', done: false, note: '' },
      { id: 2, text: 'Afmontér bundproppen, og lad den gamle olie løbe af', done: false, note: '' },
      { id: 3, text: 'Udskift oliefilteret og bundproppens tætningsskive', done: false, note: '' },
      { id: 4, text: 'Påfyld den korrekte olietype og mængde', done: false, note: '' },
      { id: 5, text: 'Start motoren, kontrollér for lækager, og kontrollér oliestanden', done: false, note: '' }
    ]
  },
  {
    id: 'brakes',
    title: 'Front brake pads',
    category: 'Bremsesystem',
    description: 'Afmontér og udskift de forreste bremseklodser, og kontrollér derefter bremsernes funktion.',
    time: '60 min.',
    updated: '18. sep.',
    steps: [
      { id: 1, text: 'Afmontér hjulet, og inspicér bremseenheden', done: false, note: '' },
      { id: 2, text: 'Mål skivens tykkelse, og kontrollér for riller', done: false, note: '' },
      { id: 3, text: 'Afmontér kaliberen og de gamle bremseklodser', done: false, note: '' },
      { id: 4, text: 'Rengør, smør, og montér de nye klodser', done: false, note: '' },
      { id: 5, text: 'Montér kaliberen igen, og spænd boltene efter specifikationerne', done: false, note: '' },
      { id: 6, text: 'Pump på bremsepedalen, og udfør en test ved lav hastighed', done: false, note: '' }
    ]
  }
]

const makeId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`
const normalizeCategories = values => [...new Set(values.filter(value => typeof value === 'string').map(value => value.trim()).filter(Boolean))]
const normalizeTaskTimestamps = tasks => tasks.map(task => (
  !task.updatedAt && typeof task.updated === 'string' && ['just now', 'lige nu'].includes(task.updated.toLowerCase())
    ? { ...task, updatedAt: new Date().toISOString() }
    : task
))
const formatTaskUpdated = task => {
  if (!task.updatedAt) return task.updated || '—'
  const date = new Date(task.updatedAt)
  return Number.isNaN(date.getTime())
    ? task.updated || '—'
    : date.toLocaleDateString('da-DK', { day: 'numeric', month: 'short' })
}
const getStepGroups = steps => {
  const stepsById = new Map(steps.map(step => [step.id, step]))
  const roots = steps.filter(step => {
    if (!step.parentId) return true
    const parent = stepsById.get(step.parentId)
    return !parent || Boolean(parent.parentId)
  })
  const rootIds = new Set(roots.map(step => step.id))
  const children = new Map(roots.map(step => [step.id, []]))

  steps.forEach(step => {
    if (rootIds.has(step.parentId)) children.get(step.parentId).push(step)
  })

  return roots.map(root => [
    root.parentId ? { ...root, parentId: undefined } : root,
    ...children.get(root.id)
  ])
}

function App() {
  const [tasks, setTasks] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('workshop-tasks'))
      return Array.isArray(saved) ? normalizeTaskTimestamps(saved) : starterTasks
    } catch { return starterTasks }
  })
  const [notes, setNotes] = useState(() => {
    try { return JSON.parse(localStorage.getItem('workshop-notes')) || [] } catch { return [] }
  })
  const [categories, setCategories] = useState(() => {
    let savedCategories = []
    try {
      const saved = JSON.parse(localStorage.getItem('workshop-categories'))
      if (Array.isArray(saved)) savedCategories = saved
    } catch {}
    return normalizeCategories([...savedCategories, ...tasks.map(task => task.category)])
  })
  const [activeSection, setActiveSection] = useState('workplans')
  const [noteDraft, setNoteDraft] = useState('')
  const [noteQuery, setNoteQuery] = useState('')
  const [selectedId, setSelectedId] = useState(() => tasks[0]?.id || 'alignment')
  const [query, setQuery] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [isManagingCategories, setIsManagingCategories] = useState(false)
  const [categoryDraft, setCategoryDraft] = useState('')
  const [newTask, setNewTask] = useState({ title: '', category: categories[0] || 'Generelt' })
  const [editingTitleId, setEditingTitleId] = useState(null)
  const [titleDraft, setTitleDraft] = useState('')
  const [editingStep, setEditingStep] = useState(null)
  const [draggedStepId, setDraggedStepId] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)
  const [saveStatus, setSaveStatus] = useState('Gemt lokalt')
  const [storageFileName, setStorageFileName] = useState('')
  const fileHandle = useRef(null)
  const importInput = useRef(null)

  useEffect(() => {
    localStorage.setItem('workshop-tasks', JSON.stringify(tasks))
    localStorage.setItem('workshop-notes', JSON.stringify(notes))
    localStorage.setItem('workshop-categories', JSON.stringify(categories))
    if (!fileHandle.current) return
    setSaveStatus('Gemmer...')
    const timer = setTimeout(async () => {
      try {
        const writable = await fileHandle.current.createWritable()
        await writable.write(JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), tasks, notes, categories }, null, 2))
        await writable.close()
        setSaveStatus('Gemt i fil')
      } catch {
        setSaveStatus('Kunne ikke gemme filen')
      }
    }, 700)
    return () => clearTimeout(timer)
  }, [tasks, notes, categories])

  const fileData = () => JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), tasks, notes, categories }, null, 2)
  const downloadJson = (content, name = 'bil-arbejdsplaner.json') => {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    URL.revokeObjectURL(url)
  }
  const chooseStorageFile = async () => {
    if (!window.showSaveFilePicker) {
      downloadJson(fileData())
      setSaveStatus('Eksporteret som fil')
      return
    }
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: 'bil-arbejdsplaner.json',
        types: [{ description: 'JSON-fil', accept: { 'application/json': ['.json'] } }]
      })
      fileHandle.current = handle
      setStorageFileName(handle.name)
      const writable = await handle.createWritable()
      await writable.write(fileData())
      await writable.close()
      setSaveStatus('Gemt i fil')
    } catch (error) {
      if (error.name !== 'AbortError') setSaveStatus('Kunne ikke vælge fil')
    }
  }
  const importJson = async event => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!Array.isArray(data.tasks)) throw new Error('Invalid workplan file')
      setTasks(normalizeTaskTimestamps(data.tasks))
      if (Array.isArray(data.notes)) setNotes(data.notes)
      setCategories(normalizeCategories([
        ...(Array.isArray(data.categories) ? data.categories : []),
        ...data.tasks.map(task => task.category)
      ]))
      setSelectedId(data.tasks[0]?.id || '')
      setStorageFileName(file.name)
      setSaveStatus('Importeret')
    } catch {
      setSaveStatus('Ugyldig JSON-fil')
    }
    event.target.value = ''
  }

  const selected = tasks.find(task => task.id === selectedId) || tasks[0]
  const filteredTasks = useMemo(() => tasks.filter(task => `${task.title} ${task.category}`.toLowerCase().includes(query.toLowerCase())), [tasks, query])
  const filteredNotes = useMemo(() => notes.filter(note => note.text.toLowerCase().includes(noteQuery.trim().toLowerCase())), [notes, noteQuery])
  const completed = selected?.steps.filter(step => step.done).length || 0
  const progress = selected?.steps.length ? Math.round((completed / selected.steps.length) * 100) : 0
  const stepGroups = selected ? getStepGroups(selected.steps) : []
  const visibleSteps = stepGroups.flat()

  const updateSelected = (change) => setTasks(current => current.map(task => task.id === selected.id ? { ...task, ...change, updatedAt: new Date().toISOString() } : task))
  const toggleStep = id => updateSelected({ steps: selected.steps.map(step => step.id === id ? { ...step, done: !step.done } : step) })
  const resetChecked = () => updateSelected({ steps: selected.steps.map(step => ({ ...step, done: false })) })
  const deleteStep = id => updateSelected({
    steps: selected.steps
      .filter(step => step.id !== id)
      .map(step => step.parentId === id ? { ...step, parentId: undefined } : step)
  })
  const addStep = () => updateSelected({ steps: [...selected.steps, { id: makeId(), text: 'New step', done: false, note: '' }] })
  const addStepBelow = id => {
    const index = visibleSteps.findIndex(step => step.id === id)
    if (index === -1) return
    const currentStep = visibleSteps[index]
    const step = { id: makeId(), text: '', done: false, note: '', ...(currentStep.parentId ? { parentId: currentStep.parentId } : {}) }
    updateSelected({ steps: [...visibleSteps.slice(0, index + 1), step, ...visibleSteps.slice(index + 1)] })
    setEditingStep(step.id)
  }
  const indentStep = id => {
    const groupIndex = stepGroups.findIndex(([root]) => root.id === id)
    if (groupIndex <= 0) return
    const parentId = stepGroups[groupIndex - 1][0].id
    const substepIds = new Set(stepGroups[groupIndex].slice(1).map(step => step.id))
    updateSelected({
      steps: selected.steps.map(step => {
        if (step.id === id) return { ...step, parentId }
        if (!substepIds.has(step.id)) return step
        const rootStep = { ...step }
        delete rootStep.parentId
        return rootStep
      })
    })
  }
  const outdentStep = id => {
    updateSelected({
      steps: selected.steps.map(step => {
        if (step.id !== id || !step.parentId) return step
        const rootStep = { ...step }
        delete rootStep.parentId
        return rootStep
      })
    })
  }
  const reorderSteps = (sourceId, targetId, position) => {
    if (!sourceId || sourceId === targetId) return
    setTasks(current => current.map(task => {
      if (task.id !== selected.id) return task
      const groups = getStepGroups(task.steps)
      const sourceGroupIndex = groups.findIndex(group => group.some(step => step.id === sourceId))
      const targetGroupIndex = groups.findIndex(group => group.some(step => step.id === targetId))
      if (sourceGroupIndex === -1 || targetGroupIndex === -1) return task

      const sourceGroup = groups[sourceGroupIndex]
      const targetGroup = groups[targetGroupIndex]
      const sourceIndex = sourceGroup.findIndex(step => step.id === sourceId)
      const targetIndex = targetGroup.findIndex(step => step.id === targetId)
      if (sourceGroupIndex === targetGroupIndex && sourceIndex === 0) return task

      if (sourceIndex > 0 && sourceGroupIndex === targetGroupIndex) {
        if (targetIndex === 0) return task
        const [movedStep] = sourceGroup.splice(sourceIndex, 1)
        const targetStepIndex = sourceGroup.findIndex(step => step.id === targetId)
        const insertIndex = targetStepIndex + (position === 'after' ? 1 : 0)
        sourceGroup.splice(insertIndex, 0, movedStep)
      } else if (sourceIndex > 0) {
        const [movedStep] = sourceGroup.splice(sourceIndex, 1)
        const rootStep = { ...movedStep }
        delete rootStep.parentId
        groups.splice(targetGroupIndex + (position === 'after' ? 1 : 0), 0, [rootStep])
      } else {
        const [movedGroup] = groups.splice(sourceGroupIndex, 1)
        const adjustedTargetIndex = groups.findIndex(group => group.some(step => step.id === targetId))
        groups.splice(adjustedTargetIndex + (position === 'after' ? 1 : 0), 0, movedGroup)
      }

      return { ...task, steps: groups.flat(), updatedAt: new Date().toISOString() }
    }))
  }
  const saveTask = (event) => {
    event.preventDefault()
    if (!newTask.title.trim()) return
    const task = { id: makeId(), title: newTask.title.trim(), category: newTask.category || categories[0] || 'Generelt', description: 'Tilføj en kort beskrivelse af denne arbejdsplan.', time: '—', updatedAt: new Date().toISOString(), steps: [] }
    setTasks(current => [task, ...current])
    setSelectedId(task.id)
    setNewTask({ title: '', category: categories[0] || 'Generelt' })
    setIsAdding(false)
  }
  const addCategory = event => {
    event.preventDefault()
    const name = categoryDraft.trim()
    if (!name || categories.some(category => category.toLowerCase() === name.toLowerCase())) return
    setCategories(current => normalizeCategories([...current, name]))
    setCategoryDraft('')
  }
  const deleteCategory = category => setCategories(current => current.filter(item => item !== category))
  const saveTitle = () => {
    const title = titleDraft.trim()
    if (!editingTitleId || !title) return
    setTasks(current => current.map(task => task.id === editingTitleId ? { ...task, title, updatedAt: new Date().toISOString() } : task))
    setEditingTitleId(null)
  }
  const deleteTask = () => {
    if (tasks.length === 1) return
    const remaining = tasks.filter(task => task.id !== selected.id)
    setTasks(remaining)
    setSelectedId(remaining[0].id)
  }
  const addNote = event => {
    event.preventDefault()
    const text = noteDraft.trim()
    if (!text) return
    setNotes(current => [{ id: makeId(), text, updatedAt: new Date().toISOString() }, ...current])
    setNoteDraft('')
  }
  const updateNote = (id, text) => setNotes(current => current.map(note => note.id === id ? { ...note, text, updatedAt: new Date().toISOString() } : note))
  const deleteNote = id => setNotes(current => current.filter(note => note.id !== id))

  return (
    <div className="app-shell">
      <main className="layout">
        <aside className="sidebar">
          <div className="sidebar-heading"><div><p className="eyebrow">Dit bibliotek</p><h1>Arbejdsplaner</h1></div>{activeSection === 'workplans' && <button className="add-button" onClick={() => setIsAdding(true)}><Plus size={17} /> Ny opgave</button>}</div>
          <nav className="section-nav" aria-label="Sektioner">
            <button className={activeSection === 'workplans' ? 'section-link active' : 'section-link'} onClick={() => setActiveSection('workplans')}><ListChecks size={16} /> Arbejdsplaner</button>
            <button className={activeSection === 'notes' ? 'section-link active' : 'section-link'} onClick={() => setActiveSection('notes')}><StickyNote size={16} /> Noter <span>{notes.length}</span></button>
          </nav>
          {activeSection === 'workplans' && <>
          <div className="search-field"><Search size={17} /><input placeholder="Søg i arbejdsplaner..." value={query} onChange={event => setQuery(event.target.value)} /></div>
          <div className="task-list">
            {filteredTasks.map(task => {
              const taskDone = task.steps.filter(step => step.done).length
              return <button key={task.id} className={selectedId === task.id ? 'task-card selected' : 'task-card'} onClick={() => setSelectedId(task.id)}>
                <div className="task-card-top"><span className="task-category">{task.category}</span><MoreHorizontal size={17} /></div>
                <strong>{task.title}</strong><span className="task-meta">{taskDone}/{task.steps.length} steps · {formatTaskUpdated(task)}</span>
                <div className="mini-progress"><span style={{ width: `${task.steps.length ? (taskDone / task.steps.length) * 100 : 0}%` }} /></div>
              </button>
            })}
            {filteredTasks.length === 0 && <div className="empty-search">Ingen arbejdsplaner matcher din søgning.</div>}
          </div>
          </>}
          <div className="storage-panel">
            <div className="storage-heading"><span><strong>Filopbevaring</strong><small>{storageFileName || 'Kun gemt i denne browser'}</small></span><span className={saveStatus.includes('Kunne') || saveStatus.includes('Ugyldig') ? 'save-status error' : 'save-status'}>{saveStatus}</span></div>
            <div className="storage-actions">
              <button onClick={chooseStorageFile}><Wrench size={14} /> Vælg JSON-fil</button>
              <button onClick={() => downloadJson(fileData())}><Download size={14} /> Eksportér</button>
              <button onClick={() => importInput.current?.click()}><Upload size={14} /> Importér</button>
              <input ref={importInput} type="file" accept=".json,application/json" onChange={importJson} hidden />
            </div>
          </div>
          <div className="sidebar-footer"><button onClick={() => setIsManagingCategories(true)}><Settings2 size={17} /> Kategorier</button><span>v0.1 prototype</span></div>
        </aside>

        <section className="content">
          {activeSection === 'notes' ? <div className="content-inner notes-inner">
            <div className="breadcrumb"><span>Dit bibliotek</span><span>/</span><strong>Noter</strong></div>
            <div className="hero-row notes-hero"><div><h2>Noter</h2><p className="description">Skriv korte noter, og find dem igen her.</p></div></div>
            <form className="note-composer" onSubmit={addNote}>
              <textarea aria-label="Ny note" placeholder="Skriv en note..." value={noteDraft} onChange={event => setNoteDraft(event.target.value)} rows={3} />
              <div><span>{noteDraft.length ? `${noteDraft.length} tegn` : 'Dine noter gemmes automatisk'}</span><button className="add-button" type="submit" disabled={!noteDraft.trim()}><Plus size={16} /> Tilføj note</button></div>
            </form>
            <div className="search-field notes-search"><Search size={17} /><input aria-label="Søg i noter" placeholder="Søg i noter..." value={noteQuery} onChange={event => setNoteQuery(event.target.value)} /></div>
            <div className="notes-list">
              {filteredNotes.map(note => <article className="note-card" key={note.id}>
                <div className="note-card-heading"><span>{note.updatedAt ? new Date(note.updatedAt).toLocaleString('da-DK', { dateStyle: 'medium', timeStyle: 'short' }) : 'Gemt note'}</span><button className="step-delete" onClick={() => deleteNote(note.id)} aria-label="Slet note"><Trash2 size={15} /></button></div>
                <textarea aria-label="Redigér note" value={note.text} onChange={event => updateNote(note.id, event.target.value)} rows={Math.max(2, Math.min(8, note.text.split('\n').length + Math.ceil(note.text.length / 70)))} />
              </article>)}
              {notes.length === 0 && <div className="notes-empty"><StickyNote size={27} /><strong>Ingen noter endnu</strong><span>Skriv din første note ovenfor.</span></div>}
              {notes.length > 0 && filteredNotes.length === 0 && <div className="empty-search">Ingen noter matcher din søgning.</div>}
            </div>
          </div> : <div className="content-inner">
            <div className="breadcrumb"><span>Arbejdsplaner</span><span>/</span><select className="category-select" aria-label="Arbejdsplanens kategori" value={selected.category} onChange={event => updateSelected({ category: event.target.value })}>{categories.map(category => <option key={category} value={category}>{category}</option>)}</select><button className="category-manage-button" aria-label="Administrér kategorier" title="Administrér kategorier" onClick={() => setIsManagingCategories(true)}><Settings2 size={14} /></button></div>
            <div className="hero-row"><div><div className="title-line">{editingTitleId === selected.id ? <><input autoFocus className="title-edit" aria-label="Arbejdsplanens titel" value={titleDraft} onChange={event => setTitleDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); saveTitle() } if (event.key === 'Escape') setEditingTitleId(null) }} /><button className="title-edit-button confirm" aria-label="Gem titel" onClick={saveTitle}><Check size={17} /></button><button className="title-edit-button" aria-label="Annullér redigering" onClick={() => setEditingTitleId(null)}><X size={17} /></button></> : <><h2>{selected.title}</h2><button className="title-edit-button" aria-label="Redigér titel" onClick={() => { setTitleDraft(selected.title); setEditingTitleId(selected.id) }}><Pencil size={17} /></button></>}</div><p className="description">{selected.description}</p></div><button className="delete-task" onClick={deleteTask}><Trash2 size={16} /> Slet opgave</button></div>
            <div className="progress-card"><div className="progress-info"><div><span className="eyebrow">Arbejdsplanens status</span><strong>{completed} af {selected.steps.length} gennemført</strong></div><span className="progress-percent">{progress}%</span></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div></div>
            <div className="steps-header"><div><h3>Trinplan</h3><p>Følg punkterne i rækkefølge. Du kan tilføje noter til hvert trin.</p></div><div className="step-actions"><button className="outline-button" onClick={resetChecked} disabled={completed === 0}><Check size={16} /> Nulstil markerede</button><button className="outline-button" onClick={addStep}><Plus size={17} /> Tilføj trin</button></div></div>
            <div className="steps-list">
              {selected.steps.length === 0 && <div className="empty-steps"><ListChecks size={30} /><strong>Din plan er tom</strong><span>Tilføj det første trin for at opbygge arbejdsplanen.</span><button className="add-button" onClick={addStep}><Plus size={17} /> Tilføj første trin</button></div>}
              {visibleSteps.map((step, index) => {
                const groupIndex = stepGroups.findIndex(([root]) => root.id === step.id)
                const hasSubsteps = groupIndex >= 0 && stepGroups[groupIndex].length > 1
                const canIndent = groupIndex > 0
                const isLastSubstep = Boolean(step.parentId && visibleSteps[index + 1]?.parentId !== step.parentId)
                return <div className={`step-row${step.parentId ? ' substep' : ''}${isLastSubstep ? ' substep-last' : ''}${step.done ? ' done' : ''}${dropTarget?.id === step.id ? ` drop-${dropTarget.position}` : ''}`} key={step.id} onDragOver={event => {
                  if (!draggedStepId || draggedStepId === step.id) return
                  event.preventDefault()
                  event.dataTransfer.dropEffect = 'move'
                  const position = event.clientY < event.currentTarget.getBoundingClientRect().top + event.currentTarget.offsetHeight / 2 ? 'before' : 'after'
                  setDropTarget(current => current?.id === step.id && current.position === position ? current : { id: step.id, position })
                }} onDrop={event => {
                  event.preventDefault()
                  const sourceId = event.dataTransfer.getData('text/plain') || draggedStepId
                  const position = event.clientY < event.currentTarget.getBoundingClientRect().top + event.currentTarget.offsetHeight / 2 ? 'before' : 'after'
                  reorderSteps(sourceId, step.id, position)
                  setDraggedStepId(null)
                  setDropTarget(null)
                }}>
                  <div className="drag" draggable onDragStart={event => {
                    event.stopPropagation()
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', step.id)
                    setDraggedStepId(step.id)
                  }} onDragEnd={() => { setDraggedStepId(null); setDropTarget(null) }} aria-label={`Drag to reorder step ${index + 1}`}><GripVertical size={18} /></div>
                  <button className={step.done ? 'check checked' : 'check'} aria-label={`Mark step ${index + 1} ${step.done ? 'incomplete' : 'complete'}`} onClick={() => toggleStep(step.id)}>{step.done && <Check size={14} strokeWidth={3} />}</button>
                  <div className="step-body">
                    <div className="step-main">
                      <span className="step-number">{String(index + 1).padStart(2, '0')}</span>
                      <button type="button" className="step-structure" disabled={!step.parentId && !canIndent} title={step.parentId ? 'Gør til hovedtrin' : hasSubsteps ? 'Gør til undertrin; nuværende undertrin bliver hovedtrin' : canIndent ? 'Gør til undertrin af trinnet ovenfor' : 'Der er ikke et trin ovenfor'} aria-label={step.parentId ? `Gør trin ${index + 1} til hovedtrin` : `Gør trin ${index + 1} til undertrin`} onClick={() => step.parentId ? outdentStep(step.id) : indentStep(step.id)}>
                        {step.parentId ? <IndentDecrease size={17} /> : <IndentIncrease size={17} />}
                      </button>
                      {editingStep === step.id ? <input autoFocus className="step-edit" value={step.text} onChange={event => updateSelected({ steps: selected.steps.map(item => item.id === step.id ? { ...item, text: event.target.value } : item) })} onBlur={() => setEditingStep(current => current === step.id ? null : current)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addStepBelow(step.id) } }} /> : <button className="step-text" onClick={() => setEditingStep(step.id)}>{step.text}</button>}
                      <button className="step-delete" onClick={() => deleteStep(step.id)} aria-label="Delete step"><X size={16} /></button>
                    </div>
                    {step.note && <div className="step-note">{step.note}</div>}
                  </div>
                </div>
              })}
            </div>
            <div className="tip"><CheckCircle2 size={18} /><span><strong>Tip:</strong> Klik på et trin for at redigere det. Brug indrykningsikonet til at lave undertrin; træk et hovedtrin for at flytte hele gruppen.</span></div>
          </div>}
        </section>
      </main>
      {isAdding && <div className="modal-backdrop" onMouseDown={() => setIsAdding(false)}><form className="modal" onSubmit={saveTask} onMouseDown={event => event.stopPropagation()}><div className="modal-header"><div><span className="eyebrow">Ny arbejdsplan</span><h3>Opret en opgave</h3></div><button type="button" className="icon-button" onClick={() => setIsAdding(false)}><X size={19} /></button></div><label>Opgavens navn<input autoFocus value={newTask.title} onChange={event => setNewTask({ ...newTask, title: event.target.value })} placeholder="f.eks. Udskift kobling" /></label><label>Kategori<select value={newTask.category} onChange={event => setNewTask({ ...newTask, category: event.target.value })}>{categories.map(category => <option key={category} value={category}>{category}</option>)}</select></label><div className="modal-actions"><button type="button" className="outline-button" onClick={() => setIsAdding(false)}>Annullér</button><button className="add-button" type="submit">Opret arbejdsplan</button></div></form></div>}
      {isManagingCategories && <div className="modal-backdrop" onMouseDown={() => setIsManagingCategories(false)}><section className="modal category-modal" role="dialog" aria-modal="true" aria-labelledby="categories-heading" onMouseDown={event => event.stopPropagation()}><div className="modal-header"><div><span className="eyebrow">Arbejdsplaner</span><h3 id="categories-heading">Administrér kategorier</h3></div><button type="button" className="icon-button" aria-label="Luk" onClick={() => setIsManagingCategories(false)}><X size={19} /></button></div><form className="category-form" onSubmit={addCategory}><label htmlFor="new-category">Tilføj kategori</label><div><input id="new-category" autoFocus value={categoryDraft} onChange={event => setCategoryDraft(event.target.value)} placeholder="f.eks. Elektronik" /><button className="add-button" type="submit" disabled={!categoryDraft.trim() || categories.some(category => category.toLowerCase() === categoryDraft.trim().toLowerCase())}><Plus size={16} /> Tilføj</button></div></form><div className="category-list">{categories.map(category => { const taskCount = tasks.filter(task => task.category === category).length; return <div className="category-item" key={category}><span>{category}<small>{taskCount ? `${taskCount} arbejdsplan${taskCount === 1 ? '' : 'er'}` : 'Ingen arbejdsplaner'}</small></span><button className="step-delete" disabled={taskCount > 0} onClick={() => deleteCategory(category)} aria-label={`Slet kategorien ${category}`} title={taskCount ? 'Flyt arbejdsplanerne først' : 'Slet kategori'}><Trash2 size={16} /></button></div> })}</div><p className="category-help">Kategorier med arbejdsplaner kan ikke slettes. Flyt først planerne til en anden kategori.</p></section></div>}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
