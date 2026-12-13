// The encrypted secrets file stays locked until this process has its passphrase.
// On macOS the passphrase the user already typed is kept in the login keychain,
// under an account that is this bot home, so the next start of the same home can
// open Telegram and the other connections without asking again. The passphrase is
// never written beside secrets.json and never logged.
import { spawnSync } from 'node:child_process'

const SERVICE = 'ds-bot-secrets'
const SECURITY = '/usr/bin/security'

function run(args, input) {
  const result = spawnSync(SECURITY, args, {
    encoding: 'utf8',
    input,
    timeout: 8000,
    windowsHide: true,
  })
  return {
    status: result.status,
    stdout: typeof result.stdout === 'string' ? result.stdout : '',
    error: result.error,
  }
}

export const secretsKeychain = {
  // `security` prints the password and one trailing newline. A passphrase that
  // itself ends in a newline cannot be told apart from that marker.
  read(home) {
    if (process.platform !== 'darwin' || typeof home !== 'string' || home === '') return undefined
    const result = run(['find-generic-password', '-s', SERVICE, '-a', home, '-w'])
    if (result.status !== 0 || result.error) return undefined
    const passphrase = result.stdout.replace(/\r?\n$/, '')
    return passphrase === '' ? undefined : passphrase
  },
  // `-w` with no argument reads the password from stdin, then asks for it again.
  // A newline inside the passphrase would split those two answers, so that form
  // is given as the argument instead. `security` requires one or the other.
  save(home, passphrase) {
    if (process.platform !== 'darwin' || typeof home !== 'string' || home === '' || typeof passphrase !== 'string' || passphrase === '') return false
    const base = ['add-generic-password', '-U', '-s', SERVICE, '-a', home, '-T', SECURITY, '-D', 'DS Bot secrets passphrase']
    const result = /\r|\n/.test(passphrase)
      ? run([...base, '-w', passphrase])
      : run([...base, '-w'], `${passphrase}\n${passphrase}\n`)
    return result.status === 0 && !result.error
  },
  forget(home) {
    if (process.platform !== 'darwin' || typeof home !== 'string' || home === '') return false
    const result = run(['delete-generic-password', '-s', SERVICE, '-a', home])
    return result.status === 0 || result.status === 44
  },
}

// Tests pass their own `{ read, save, forget }`. The test runner must not touch
// the login keychain of the machine it happens to run on.
export function keychainFor(config) {
  if (config?.secretsKeychain) return config.secretsKeychain
  if (process.env.NODE_TEST_CONTEXT || process.platform !== 'darwin') return null
  return secretsKeychain
}
