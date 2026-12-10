import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  installTeamWorkspaceHide,
  markTeamSearchRows,
  teamHideCss,
  teamWorkspaceHidden,
  teamWorkspaceTitle,
} from '../src/client/team-workspace-hide.js'

const source = (initial) => {
  let value = initial
  const listeners = new Set()
  return {
    getSnapshot: () => value,
    set(next) {
      value = next
      for (const fn of listeners) fn()
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}

const row = (label, key) => {
  const attrs = key === undefined ? {} : { 'data-row-key': key }
  return {
    children: [{ children: [] }, { children: [{ textContent: label }] }],
    hasAttribute: name => Object.hasOwn(attrs, name),
    setAttribute(name, value) { attrs[name] = value },
    removeAttribute(name) { delete attrs[name] },
    attrs,
  }
}

test('the team workspace stays visible until Classic Agent mode asks to hide it', () => {
  assert.equal(teamWorkspaceHidden('bot', { hideTeamWorkspace: true }), false)
  assert.equal(teamWorkspaceHidden('agent', {}), false)
  assert.equal(teamWorkspaceHidden('agent', { hideTeamWorkspace: true }), true)
  assert.equal(teamWorkspaceTitle([{ workspaceId: 'team', title: 'DS Bot' }], 'team'), 'DS Bot')
  assert.equal(teamWorkspaceTitle([{ workspaceId: 'team', title: 'default-workspace' }], 'team'), '')
})

test('the hide rule covers the workspace row, its overflow row, and each chat once', () => {
  const css = teamHideCss('team', ['chat-a', 'chat-a', '', 3, 'chat-b'])
  assert.match(css, /\[data-row-key="workspace:team"\]/)
  assert.match(css, /\[data-row-key="overflow:team"\]/)
  assert.match(css, /\[data-row-key="session:chat-a"\]/)
  assert.match(css, /\[data-row-key="session:chat-b"\]/)
  assert.equal(css.match(/session:chat-a/g).length, 1)
  assert.doesNotMatch(css, /session:3/)
  assert.match(css, /\[data-ds-bot-team-hide\]\{display:none!important\}$/)
  assert.equal(teamHideCss('', ['chat-a']), '')
  assert.match(teamHideCss('a"b', ['c"d']), /workspace:a\\"b/)
})

test('search rows of the team workspace are marked, keyed rows are left alone', () => {
  const team = row('DS Bot')
  const other = row('Notes')
  const keyed = row('DS Bot', 'session:chat-a')
  const root = {
    querySelectorAll: () => [team, other, keyed],
  }
  markTeamSearchRows(root, 'DS Bot')
  assert.equal(team.attrs['data-ds-bot-team-hide'], '')
  assert.equal('data-ds-bot-team-hide' in other.attrs, false)
  assert.equal('data-ds-bot-team-hide' in keyed.attrs, false)
  markTeamSearchRows(root, '')
  assert.equal('data-ds-bot-team-hide' in team.attrs, false)
})

test('the classic sidebar drops the team workspace only while that mode is hiding it', () => {
  const roster = source({ workspaceId: 'team', prefs: {} })
  const surface = source({ mode: 'agent' })
  const workspaces = source({ items: [{ workspaceId: 'team', title: 'DS Bot', sessionIds: ['chat-a'] }] })
  const style = { textContent: '', dataset: {}, removed: false, remove() { this.removed = true } }
  const doc = {
    head: { appendChild() {} },
    body: null,
    createElement: () => style,
    querySelector: () => null,
    querySelectorAll: () => [],
  }
  const stop = installTeamWorkspaceHide({
    roster, surface, readWorkspaces: () => workspaces, doc,
  })
  assert.equal(style.textContent, '')
  roster.set({ workspaceId: 'team', prefs: { hideTeamWorkspace: true } })
  assert.match(style.textContent, /session:chat-a/)
  workspaces.set({ items: [{ workspaceId: 'team', title: 'DS Bot', sessionIds: ['chat-a', 'chat-b'] }] })
  assert.match(style.textContent, /session:chat-b/)
  surface.set({ mode: 'bot' })
  assert.equal(style.textContent, '')
  stop()
  assert.equal(style.removed, true)
})
