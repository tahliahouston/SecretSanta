import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from './firebase'
import { addParticipant, claimParticipant, createGroup, deleteGroup, ensureParticipantAuth, finalizeGroup, findMyClaim, loadAdminGroups, loadGroup, loadParticipants, loginAdmin, logout, removeParticipant, updateGroupName } from './store'

const flakes = Array.from({ length: 30 }, (_, index) => ({
  id: index,
  left: `${(index * 37) % 100}%`,
  delay: `${-((index * 0.43) % 5)}s`,
  duration: `${3 + (index % 5) * 0.55}s`,
  size: 2 + (index % 3),
}))

function PixelIcon({ children }) { return <span className="pixel-icon" aria-hidden="true">{children}</span> }

function ChristmasBackdrop() {
  return (
    <div className="christmas-backdrop" aria-hidden="true">
      <img className="decor stocking-art" src="/assets/pixel-stocking.png" alt="" />
      <img className="decor bells-art" src="/assets/pixel-bells.png" alt="" />
      <img className="decor hat-art" src="/assets/pixel-santa-hat.png" alt="" />
      <img className="decor canes-art" src="/assets/pixel-candy-canes.png" alt="" />
      <img className="decor gingerbread-art" src="/assets/pixel-gingerbread.png" alt="" />
      {Array.from({ length: 16 }, (_, i) => <i key={i} className={`backdrop-star star-${i + 1}`}>{i % 3 === 0 ? '✦' : '·'}</i>)}
    </div>
  )
}

function SnowGlobe({ result, shaking, onShake, canDraw }) {
  return (
    <section className="globe-stage" aria-label="Secret Santa snow globe">
      <div className={`globe ${shaking ? 'is-shaking' : ''}`}>
        <div className="glass-shine" />
        <div className="snow-sky">
          {flakes.map((flake) => <i className="flake" key={flake.id} style={{ left: flake.left, animationDelay: flake.delay, animationDuration: flake.duration, width: flake.size, height: flake.size }} />)}
          <div className="moon" />
          <div className="mountain one" /><div className="mountain two" />
          <div className="pine pine-a"><b /><b /><b /></div>
          <div className="pine pine-b"><b /><b /><b /></div>
          <div className="cottage"><span className="roof" /><span className="door" /><span className="window" /></div>
          <div className={`reveal-card ${result ? 'visible' : ''}`}>
            <small>YOU'RE GIFTING</small>
            <strong>{result?.name || '???'}</strong>
            <span>Keep it secret!</span>
          </div>
          <div className="snow-bank" />
        </div>
        <div className="globe-rim" />
        <div className="globe-base"><div className="base-plaque">SECRET SANTA</div></div>
      </div>
      <button className="shake-button" onClick={onShake} disabled={!canDraw || shaking}>
        <PixelIcon>✦</PixelIcon>{shaking ? 'SHAKING...' : result ? 'SHAKE AGAIN' : 'SHAKE THE GLOBE'}<PixelIcon>✦</PixelIcon>
      </button>
      {!canDraw && <p className="hint">Choose your name first</p>}
    </section>
  )
}

function AdminLogin() {
  const [username, setUsername] = useState('Tahli')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await loginAdmin(username, password) } catch { setError('Incorrect username or password.') } finally { setBusy(false) }
  }
  return <div className="admin-panel login-card"><span className="eyebrow">PRIVATE WORKSHOP</span><h2>Admin sign in</h2><form onSubmit={submit} className="login-form"><label>USERNAME<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" /></label><label>PASSWORD<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>{error && <p className="form-error">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? 'CHECKING...' : 'ENTER WORKSHOP'}</button></form></div>
}

function GroupEditor({ groupId, onBack, refreshGroups }) {
  const [group, setGroup] = useState(null)
  const [people, setPeople] = useState([])
  const [name, setName] = useState('')
  const [groupName, setGroupName] = useState('')
  const [editingName, setEditingName] = useState(false)
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  const refresh = async () => { const [nextGroup, nextPeople] = await Promise.all([loadGroup(groupId), loadParticipants(groupId)]); setGroup(nextGroup); setGroupName(nextGroup.name); setPeople(nextPeople) }
  useEffect(() => { refresh().catch((e) => setMessage(e.message)).finally(() => setBusy(false)) }, [groupId])
  const add = async (event) => { event.preventDefault(); const clean = name.trim(); if (!clean || people.some((p) => p.name.toLowerCase() === clean.toLowerCase())) return; setBusy(true); await addParticipant(groupId, clean, people.length); setName(''); await refresh(); setBusy(false) }
  const remove = async (id) => { setBusy(true); await removeParticipant(groupId, id); await refresh(); setBusy(false) }
  const finalize = async () => { setBusy(true); setMessage(''); try { await finalizeGroup(groupId, people); await refresh(); await refreshGroups(); setMessage('The draw is locked and ready to share!') } catch (e) { setMessage(e.message) } finally { setBusy(false) } }
  const shareUrl = `${window.location.origin}/group/${groupId}`
  const copy = async () => { await navigator.clipboard.writeText(shareUrl); setMessage('Group link copied!') }
  const rename = async (event) => { event.preventDefault(); const clean = groupName.trim(); if (!clean) return; setBusy(true); setMessage(''); try { await updateGroupName(groupId, clean); await refresh(); await refreshGroups(); setEditingName(false); setMessage('Group name updated!') } catch (e) { setMessage(firebaseMessage(e)) } finally { setBusy(false) } }
  const destroy = async () => { if (!window.confirm(`Delete “${group.name}” permanently? All names and assignments will be removed.`)) return; setBusy(true); try { await deleteGroup(groupId); await refreshGroups(); onBack() } catch (e) { setMessage(firebaseMessage(e)); setBusy(false) } }
  if (!group) return <div className="admin-panel"><p>{busy ? 'Opening the workshop...' : message}</p></div>
  return <div className="admin-panel group-editor"><div className="editor-nav"><button className="text-button" onClick={onBack}>← ALL GROUPS</button><button className="delete-button" onClick={destroy} disabled={busy}>DELETE GROUP</button></div><div className="panel-title"><div><span className="eyebrow">GROUP WORKSHOP</span>{editingName ? <form className="rename-form" onSubmit={rename}><input value={groupName} onChange={(e) => setGroupName(e.target.value)} autoFocus /><button disabled={busy}>SAVE</button><button type="button" onClick={() => { setGroupName(group.name); setEditingName(false) }}>CANCEL</button></form> : <div className="editable-title"><h2>{group.name}</h2><button className="text-button" onClick={() => setEditingName(true)}>EDIT NAME</button></div>}</div><span className={`status ${group.ready ? 'online' : ''}`}>{group.ready ? 'READY' : 'DRAFT'}</span></div>{group.ready ? <><div className="share-box"><input readOnly value={shareUrl} /><button onClick={copy}>COPY LINK</button></div><p className="privacy-note">The participant list is locked to protect the completed draw. You can still rename or delete this group.</p></> : <><form onSubmit={add} className="add-form"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a person..." /><button disabled={busy}>ADD</button></form><div className="people-list">{people.map((person, index) => <div className="person" key={person.id}><span className="avatar">{String(index + 1).padStart(2, '0')}</span><strong>{person.name}</strong><button onClick={() => remove(person.id)} disabled={busy} aria-label={`Remove ${person.name}`}>×</button></div>)}</div><button className="primary-button finalize-button" onClick={finalize} disabled={busy || people.length < 3}>LOCK & GENERATE DRAW</button><p className="privacy-note">Add at least three people. Once generated, participants cannot be edited.</p></>}{message && <p className="panel-message">{message}</p>}</div>
}

function AdminDashboard() {
  const [groups, setGroups] = useState([])
  const [selected, setSelected] = useState(null)
  const [newName, setNewName] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const refresh = async () => { setGroups(await loadAdminGroups()) }
  useEffect(() => { refresh().catch((e) => setError(firebaseMessage(e))).finally(() => setBusy(false)) }, [])
  const create = async (event) => {
    event.preventDefault()
    if (!newName.trim()) return
    setBusy(true); setError('')
    try {
      const id = await createGroup(newName.trim())
      setNewName(''); await refresh(); setSelected(id)
    } catch (e) {
      setError(firebaseMessage(e))
    } finally { setBusy(false) }
  }
  if (selected) return <GroupEditor groupId={selected} onBack={() => setSelected(null)} refreshGroups={refresh} />
  return <div className="admin-panel"><div className="panel-title"><div><span className="eyebrow">TAHLI'S WORKSHOP</span><h2>Your groups</h2></div><button className="text-button" onClick={logout}>SIGN OUT</button></div><form onSubmit={create} className="add-form"><input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Family Christmas 2026" /><button disabled={busy}>{busy ? 'WAIT...' : 'CREATE'}</button></form>{error && <div className="firebase-error"><strong>FIREBASE SAYS:</strong><span>{error}</span></div>}<div className="group-list">{groups.map((group) => <button className="group-card" key={group.id} onClick={() => setSelected(group.id)}><span><strong>{group.name}</strong><small>{group.ready ? 'READY TO SHARE' : 'DRAFT'}</small></span><b>→</b></button>)}{!busy && !groups.length && !error && <p className="empty-state">No groups yet. Create your first one above.</p>}</div></div>
}

function firebaseMessage(error) {
  if (error?.code === 'permission-denied' || error?.code === 'firestore/permission-denied') return 'Permission denied. Publish the project firestore.rules file in Firebase Console → Firestore Database → Rules.'
  if (error?.code === 'failed-precondition' || error?.code === 'firestore/failed-precondition') return 'Cloud Firestore is not ready. Create the Firestore database in Firebase Console first.'
  if (error?.code === 'unavailable' || error?.code === 'firestore/unavailable') return 'Firebase could not be reached. Check your connection and try again.'
  return error?.message || 'The group could not be created. Check the browser console for details.'
}

function ParticipantDraw({ groupId }) {
  const [group, setGroup] = useState(null)
  const [people, setPeople] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [result, setResult] = useState(null)
  const [shaking, setShaking] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) { await ensureParticipantAuth(); return }
    try { const [nextGroup, nextPeople] = await Promise.all([loadGroup(groupId), loadParticipants(groupId)]); setGroup(nextGroup); setPeople(nextPeople); const previous = await findMyClaim(groupId, nextPeople); if (previous) { setSelectedId(previous.participant.id); setResult({ name: previous.recipient.recipientName }) } } catch (e) { setError(e.message) } finally { setLoading(false) }
  }), [groupId])
  const draw = async () => { if (!selectedId || shaking || result) return; setShaking(true); setError(''); try { const claim = await claimParticipant(groupId, selectedId); setTimeout(() => { setResult({ name: claim.recipient.recipientName }); setShaking(false) }, 1350) } catch (e) { setError(e.message); setShaking(false); const nextPeople = await loadParticipants(groupId); setPeople(nextPeople) } }
  if (loading) return <div className="loading-card">Preparing the snow globe...</div>
  if (error && !group) return <div className="loading-card error-card">{error}</div>
  return <><header id="top"><div className="holly">◆ · ◆</div><p className="kicker">{group?.name || 'SECRET SANTA'}</p><h1>{result ? 'Your secret is' : 'Find your'}<br /><em>Secret Santa</em></h1><p className="intro">{result ? 'Your assignment is safely saved. Come back on this device whenever you need a reminder.' : 'Choose your own name, shake the globe, and keep the result a secret.'}</p></header><div className="identity-row"><label htmlFor="giver">WHO ARE YOU?</label><div className="select-wrap"><select id="giver" value={selectedId} onChange={(e) => setSelectedId(e.target.value)} disabled={!group?.ready || Boolean(result)}><option value="">{group?.ready ? 'Select your name' : 'The organizer is still preparing this group'}</option>{people.map((person) => <option value={person.id} key={person.id} disabled={Boolean(person.claimedBy)}>{person.name}{person.claimedBy ? ' — already claimed' : ''}</option>)}</select></div>{error && <p className="form-error">{error}</p>}</div><SnowGlobe result={result} shaking={shaking} onShake={draw} canDraw={Boolean(selectedId && group?.ready && !result)} /></>
}

export default function App() {
  const groupMatch = window.location.pathname.match(/^\/group\/([^/]+)/)
  const groupId = groupMatch?.[1]
  const [adminUser, setAdminUser] = useState(undefined)
  const [adminMode, setAdminMode] = useState(false)
  useEffect(() => onAuthStateChanged(auth, (user) => setAdminUser(user?.providerData?.some((provider) => provider.providerId === 'password') ? user : null)), [])
  return <main className={groupId ? 'group-page' : ''}><ChristmasBackdrop /><nav><a className="brand" href="/" aria-label="Secret Santa home"><img src="/assets/pixel-santa-hat.png" alt="" /></a>{!groupId && <button className="admin-toggle" onClick={() => setAdminMode((value) => !value)}>{adminMode ? '← HOME' : 'ADMIN WORKSHOP'}</button>}</nav>{groupId ? <ParticipantDraw groupId={groupId} /> : adminMode ? (adminUser ? <AdminDashboard /> : <AdminLogin />) : <><header id="top"><div className="holly">◆ · ◆</div><p className="kicker">A LITTLE CHRISTMAS MAGIC</p><h1>Create some<br /><em>Christmas magic</em></h1><p className="intro">Create a private group, invite your people, and let the snow globe reveal every Secret Santa.</p></header><div className="welcome-card"><span>✦</span><p>Have a group link?</p><strong>Open the link your organizer sent you.</strong></div></>}<footer><span>✦</span><p>MADE WITH MISTLETOE & MAGIC<br /><small>DON'T PEEK AT SOMEONE ELSE'S DRAW</small></p><span>✦</span></footer></main>
}
