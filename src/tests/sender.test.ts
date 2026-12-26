import { describe, expect, it, vi } from 'vitest'
// @ts-expect-error plain JavaScript, run by Vercel
import handler, { authorized, handleDoc } from '../../api/send-reminders.js'

const now = Date.UTC(2026, 11, 26, 6) // 12:00 in Dhaka
const doc = (subs: object) => ({ every: 60, from: 480, to: 1320, tz: 'Asia/Dhaka', lang: 'bn', seenAt: now - 1000, subs })
const good = { endpoint: 'https://fcm.googleapis.com/fcm/send/a', p256dh: 'p', auth: 'a' }

describe('reminder sender', () => {
  it('refuses callers without the secret', async () => {
    expect(authorized('Bearer abc', 'abc')).toBe(true)
    expect(authorized('Bearer abd', 'abc')).toBe(false)
    expect(authorized(undefined, 'abc')).toBe(false)
    expect(authorized('Bearer undefined', undefined)).toBe(false)
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
    await handler({ headers: {} }, res)
    expect(res.status).toHaveBeenCalledWith(401)
  })
  it('sends in the person’s language and books the next one', async () => {
    const send = vi.fn().mockResolvedValue({})
    const r = await handleDoc(doc({ a: good }), now, send)
    expect(r).toMatchObject({ sent: 1, update: { nextAt: now + 3_600_000 }, gone: [] })
    expect(send.mock.calls[0][1]).toContain('পানি')
  })
  it('forgets unsubscribed browsers and unknown addresses, without contacting them', async () => {
    const send = vi.fn().mockRejectedValue(Object.assign(new Error(), { statusCode: 410 }))
    const r = await handleDoc(doc({ a: good, b: { ...good, endpoint: 'https://10.0.0.1/x' } }), now, send)
    expect(r.gone.sort()).toEqual(['a', 'b'])
    expect(send).toHaveBeenCalledTimes(1)
  })
  it('stops when nothing is subscribed or the time zone is broken', async () => {
    expect((await handleDoc(doc({}), now, vi.fn())).update.nextAt).toBeNull()
    expect((await handleDoc({ ...doc({ a: good }), tz: 'Nope/Nope' }, now, vi.fn())).update.nextAt).toBeNull()
  })
})
