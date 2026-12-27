import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'

// Vitest is more forgiving about imports than Node, so this runs the reminder sender outside it.
it('the reminder sender loads in plain Node, as it does on Vercel', () => {
  const code = `const m = await import('./api/send-reminders.js')
    const res = { status(c) { this.c = c; return this }, json() { console.log(this.c) } }
    await m.default({ headers: {} }, res)`
  const env = { ...process.env, CRON_SECRET: '' }
  expect(execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env }).trim()).toBe('401')
})
