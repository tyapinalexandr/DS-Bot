import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSendAction } from './composer-send.ts'

test('one composer action sends once even when the handler runs twice', () => {
  let sent = 0
  const send = createSendAction(true, () => { sent += 1 })
  send()
  send()
  assert.equal(sent, 1)
})

test('a later render can send again, and an empty draft cannot', () => {
  let sent = 0
  createSendAction(true, () => { sent += 1 })()
  createSendAction(true, () => { sent += 1 })()
  createSendAction(false, () => { sent += 1 })()
  assert.equal(sent, 2)
})
