import { collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'
import { signInAnonymously, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth, db } from './firebase'

const ADMIN_EMAIL = 'tahli@secretsanta.app'

export async function loginAdmin(username, password) {
  if (username.trim().toLowerCase() !== 'tahli') throw new Error('Incorrect username or password.')
  return signInWithEmailAndPassword(auth, ADMIN_EMAIL, password)
}
export function logout() { return signOut(auth) }
export async function ensureParticipantAuth() {
  if (!auth.currentUser) await signInAnonymously(auth)
  return auth.currentUser
}
export async function createGroup(name) {
  const ref = doc(collection(db, 'groups'))
  await setDoc(ref, { name, adminUid: auth.currentUser.uid, createdAt: serverTimestamp(), ready: false })
  return ref.id
}
export async function loadAdminGroups() {
  const snapshot = await getDocs(query(collection(db, 'groups'), where('adminUid', '==', auth.currentUser.uid)))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}
export async function loadGroup(groupId) {
  const snapshot = await getDoc(doc(db, 'groups', groupId))
  if (!snapshot.exists()) throw new Error('This Secret Santa group does not exist.')
  return { id: snapshot.id, ...snapshot.data() }
}
export async function updateGroupName(groupId, name) {
  await updateDoc(doc(db, 'groups', groupId), { name: name.trim() })
}
export async function loadParticipants(groupId) {
  const snapshot = await getDocs(query(collection(db, 'groups', groupId, 'participants'), orderBy('ordinal')))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}
export async function addParticipant(groupId, name, ordinal) {
  const ref = doc(collection(db, 'groups', groupId, 'participants'))
  await setDoc(ref, { name, ordinal, claimedBy: null })
}
export async function removeParticipant(groupId, participantId) {
  await deleteDoc(doc(db, 'groups', groupId, 'participants', participantId))
}
function makeDerangement(people) {
  const recipients = [...people]
  for (let i = recipients.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * i)
    ;[recipients[i], recipients[j]] = [recipients[j], recipients[i]]
  }
  return recipients
}
export async function finalizeGroup(groupId, participants) {
  if (participants.length < 3) throw new Error('Add at least three people before generating the draw.')
  const recipients = makeDerangement(participants)
  const batch = writeBatch(db)
  participants.forEach((giver, index) => batch.set(doc(db, 'groups', groupId, 'draws', giver.id), { recipientId: recipients[index].id, recipientName: recipients[index].name }))
  batch.update(doc(db, 'groups', groupId), { ready: true, finalizedAt: serverTimestamp() })
  await batch.commit()
}
export async function claimParticipant(groupId, participantId) {
  const uid = auth.currentUser.uid
  const participantRef = doc(db, 'groups', groupId, 'participants', participantId)
  const participant = await runTransaction(db, async (transaction) => {
    const participantSnap = await transaction.get(participantRef)
    if (!participantSnap.exists()) throw new Error('That name no longer exists.')
    const claimedBy = participantSnap.data().claimedBy
    if (claimedBy && claimedBy !== uid) throw new Error('That name has already been claimed.')
    if (!claimedBy) transaction.update(participantRef, { claimedBy: uid })
    return { id: participantSnap.id, ...participantSnap.data() }
  })
  const drawSnap = await getDoc(doc(db, 'groups', groupId, 'draws', participantId))
  if (!drawSnap.exists()) throw new Error('This draw is not ready yet.')
  return { participant, recipient: drawSnap.data() }
}
export async function findMyClaim(groupId, participants) {
  const mine = participants.find((person) => person.claimedBy === auth.currentUser?.uid)
  if (!mine) return null
  const snapshot = await getDoc(doc(db, 'groups', groupId, 'draws', mine.id))
  return snapshot.exists() ? { participant: mine, recipient: snapshot.data() } : null
}
export async function deleteGroup(groupId) {
  const participants = await getDocs(collection(db, 'groups', groupId, 'participants'))
  const draws = await getDocs(collection(db, 'groups', groupId, 'draws'))
  const batch = writeBatch(db)
  participants.forEach((item) => batch.delete(item.ref))
  draws.forEach((item) => batch.delete(item.ref))
  batch.delete(doc(db, 'groups', groupId))
  await batch.commit()
}
