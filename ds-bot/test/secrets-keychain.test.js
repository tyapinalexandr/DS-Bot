import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { keychainFor, secretsKeychain } from '../src/host/secrets-keychain.js'

test('the test runner does not use the login keychain unless a test supplies one', () => {
  assert.equal(keychainFor({}), null)
  const memory = { read() {}, save() { return true }, forget() { return true } }
  assert.equal(keychainFor({ secretsKeychain: memory }), memory)
})

test('the macOS login keychain keeps a passphrase for one bot home', { skip: process.platform !== 'darwin' }, () => {
  const home = mkdtempSync(join(tmpdir(), 'ds-bot-keychain-'))
  const passphrase = 'correct horse battery staple'
  try {
    assert.equal(secretsKeychain.save(home, passphrase), true)
    assert.equal(secretsKeychain.read(home), passphrase)
    assert.equal(secretsKeychain.forget(home), true)
    assert.equal(secretsKeychain.read(home), undefined)
  } finally {
    secretsKeychain.forget(home)
    rmSync(home, { recursive: true, force: true })
  }
})
