import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs'
import { join } from 'node:path'
import { GMAIL_OAUTH_CLIENT_FILE } from '../../storage-manifest.js'

const MAX_BYTES = 16 * 1024
const nonempty = value => typeof value === 'string' && value.trim() !== ''

export function googleDesktopClient(home) {
  const id = process.env.DS_BOT_GOOGLE_OAUTH_CLIENT_ID
  const secret = process.env.DS_BOT_GOOGLE_OAUTH_CLIENT_SECRET
  if (nonempty(id) && nonempty(secret)) return { id: id.trim(), secret: secret.trim() }

  // The download is a host-local credential, not an uploaded file, a bot
  // secret, or synchronized team state. POSIX permissions do not prove that
  // a Windows file has a private ACL; keep the env mechanism there.
  if (typeof home !== 'string' || home === '' || process.platform === 'win32') return {}
  let fd
  try {
    fd = openSync(join(home, GMAIL_OAUTH_CLIENT_FILE), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0 || stat.size > MAX_BYTES) return {}
    const buffer = Buffer.alloc(MAX_BYTES + 1)
    const bytes = readSync(fd, buffer, 0, buffer.length, 0)
    if (bytes > MAX_BYTES) return {}
    const client = JSON.parse(buffer.toString('utf8', 0, bytes))?.installed
    // Ignore all endpoint fields supplied by the file. Only Desktop client
    // credentials are used, not a Web client's fixed redirect configuration.
    if (nonempty(client?.client_id) && client.client_id.trim().endsWith('.apps.googleusercontent.com') && nonempty(client.client_secret)) {
      return { id: client.client_id.trim(), secret: client.client_secret.trim() }
    }
  } catch { /* Missing, unreadable or malformed: OAuth stays unconfigured. */ }
  finally { if (fd !== undefined) closeSync(fd) }
  return {}
}