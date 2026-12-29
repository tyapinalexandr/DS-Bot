import assert from 'node:assert/strict'
import test from 'node:test'
import { settingsBackTarget } from '../src/client/settings-back.js'

test('settings back leaves a page for the overview, a nested page for its parent, and the overview closes', () => {
  assert.deepEqual(settingsBackTarget({ page: 'connectors', id: null }), { page: 'overview', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'connect', id: null }), { page: 'overview', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'im', id: null }), { page: 'overview', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'bots', id: 'bot-1' }), { page: 'bots', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'bots', id: 'new' }), { page: 'bots', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'groups', id: 'room-1' }), { page: 'groups', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'connectors', id: 'app:github' }), { page: 'connectors', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'usage', id: 'bot-1' }), { page: 'usage', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'models', id: 'provider:grok' }), { page: 'models', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'plugins', id: 'dsh' }), { page: 'plugins', id: null })
  assert.deepEqual(settingsBackTarget({ page: 'overview', id: null }), { close: true })
  assert.deepEqual(settingsBackTarget(null), { close: true })
})
