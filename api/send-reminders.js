/**
 * Sends the reminders that have come due. Called every 15 minutes by .github/workflows/reminders.yml.
 *
 * Environment variables (Vercel, never in the code):
 *   CRON_SECRET               a long random string; the caller must send it
 *   FIREBASE_SERVICE_ACCOUNT  the service account JSON, on one line
 *   VITE_VAPID_PUBLIC_KEY     public push key (also used by the app)
 *   VAPID_PRIVATE_KEY         private push key
 *   VAPID_SUBJECT             mailto: address push services can contact
 */
import { timingSafeEqual } from 'node:crypto'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { sendNotification, setVapidDetails } from 'web-push'
import { decide, isPushHost } from '../shared/reminders.js'

const TEXT = {
  bn: { title: 'একটু পানি খেয়ে নিন', body: 'আপনার গ্লাস তৈরি। হিসাব রাখতে চাপুন।' },
  en: { title: 'Time for some water', body: 'Your glass is ready. Tap to log a drink.' },
}
const BATCH = 300

export function authorized(header, secret) {
  if (!secret) return false
  const a = Buffer.from(String(header ?? ''))
  const b = Buffer.from(`Bearer ${secret}`)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Handle one reminder document. `send` delivers a message; it is passed in so this can be tested. */
export async function handleDoc(data, now, send) {
  const subs = Object.entries(data.subs ?? {})
  if (!subs.length) return { sent: 0, update: { nextAt: null } }
  let plan
  try {
    plan = decide(data, now)
  } catch {
    // For example a time zone this server doesn't know
    return { sent: 0, update: { nextAt: null } }
  }
  const gone = []
  let sent = 0
  if (plan.send) {
    const text = JSON.stringify(TEXT[data.lang] ?? TEXT.en)
    await Promise.all(
      subs.map(async ([id, s]) => {
        if (!s || !isPushHost(s.endpoint)) return gone.push(id)
        try {
          await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, text)
          sent++
        } catch (err) {
          // 404 and 410 mean this browser unsubscribed.
          if (err.statusCode === 404 || err.statusCode === 410) gone.push(id)
          else console.error('Push failed', err.statusCode ?? err.message)
        }
      }),
    )
  }
  return { sent, update: { nextAt: plan.nextAt }, gone }
}

export default async function handler(req, res) {
  if (!authorized(req.headers.authorization, process.env.CRON_SECRET)) return res.status(401).json({ error: 'Not allowed' })
  const { FIREBASE_SERVICE_ACCOUNT, VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env
  if (!FIREBASE_SERVICE_ACCOUNT || !VITE_VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT)
    return res.status(500).json({ error: 'Reminder environment variables are missing. See the README.' })

  try {
    if (!getApps().length) initializeApp({ credential: cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT)) })
    setVapidDetails(VAPID_SUBJECT, VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)
    const db = getFirestore()
    const now = Date.now()
    const due = await db.collection('reminders').where('nextAt', '<=', now).orderBy('nextAt').limit(BATCH).get()
    let sent = 0
    const results = await Promise.allSettled(
      due.docs.map(async (d) => {
        const r = await handleDoc(d.data(), now, (sub, text) => sendNotification(sub, text, { TTL: 1800 }))
        sent += r.sent
        const removals = Object.fromEntries((r.gone ?? []).map((id) => [`subs.${id}`, FieldValue.delete()]))
        await d.ref.update({ ...r.update, ...removals })
      }),
    )
    const failed = results.filter((r) => r.status === 'rejected')
    failed.forEach((f) => console.error(f.reason))
    return res.status(200).json({ due: due.size, sent, failed: failed.length })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'Could not send reminders' })
  }
}
