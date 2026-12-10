// Classic Agent mode hands the sidebar back to DSH, whose workspace browser lists the
// team workspace and every chat accounted to it. Bot mode replaces that browser, so
// this only hides those rows while the classic sidebar is showing.

export function teamWorkspaceHidden(mode, prefs) {
  return mode === 'agent' && prefs?.hideTeamWorkspace === true
}

export function teamSessionIds(items, workspaceId) {
  const row = items?.find(item => item?.workspaceId === workspaceId)
  return Array.isArray(row?.sessionIds) ? row.sessionIds : []
}

// Search rows print the workspace title. `default-workspace` is rewritten by DSH
// into a localized name this hider does not have, so those search rows stay.
export function teamWorkspaceTitle(items, workspaceId) {
  const title = items?.find(item => item?.workspaceId === workspaceId)?.title
  if (typeof title !== 'string' || title === '' || title === 'default-workspace') return ''
  return title
}

export function cssAttr(value) {
  const text = String(value)
  if (typeof globalThis.CSS?.escape === 'function') return CSS.escape(text)
  return text.replace(/["\\]/g, '\\$&')
}

export function teamHideCss(workspaceId, sessionIds) {
  if (typeof workspaceId !== 'string' || workspaceId === '') return ''
  const seen = new Set()
  const ids = []
  for (const id of sessionIds ?? []) {
    if (typeof id !== 'string' || id === '' || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }
  const selectors = [
    `[data-row-key="${cssAttr(`workspace:${workspaceId}`)}"]`,
    `[data-row-key="${cssAttr(`overflow:${workspaceId}`)}"]`,
    ...ids.map(id => `[data-row-key="${cssAttr(`session:${id}`)}"]`),
    '[data-ds-bot-team-hide]',
  ]
  return `${selectors.join(',')}{display:none!important}`
}

// Search results are treeitems without a row key. Their second line is the workspace title.
export function markTeamSearchRows(root, title) {
  if (!root || typeof root.querySelectorAll !== 'function') return
  const want = typeof title === 'string' ? title : ''
  for (const el of root.querySelectorAll('[data-sidebar-list-area] [role="treeitem"]')) {
    if (typeof el.hasAttribute === 'function' && el.hasAttribute('data-row-key')) continue
    const label = el.children?.[1]?.children?.[0]?.textContent ?? ''
    if (want !== '' && label === want) el.setAttribute('data-ds-bot-team-hide', '')
    else el.removeAttribute('data-ds-bot-team-hide')
  }
}

function clearSearchMarks(doc) {
  if (typeof doc.querySelectorAll !== 'function') return
  for (const el of doc.querySelectorAll('[data-ds-bot-team-hide]')) el.removeAttribute('data-ds-bot-team-hide')
}

export function installTeamWorkspaceHide({
  roster,
  surface,
  readWorkspaces = () => null,
  doc = globalThis.document,
} = {}) {
  if (!doc?.head || typeof doc.createElement !== 'function') return () => {}
  const style = doc.createElement('style')
  if (style.dataset) style.dataset.dsBot = 'team-workspace-hide'
  doc.head.appendChild(style)
  let css = ''
  let watch = null
  let watched = undefined

  const itemsOf = () => readWorkspaces()?.getSnapshot?.()?.items ?? []
  const applyMarks = () => {
    const snap = roster.getSnapshot()
    if (!teamWorkspaceHidden(surface.getSnapshot().mode, snap.prefs)) return
    markTeamSearchRows(doc, teamWorkspaceTitle(itemsOf(), snap.workspaceId))
  }
  const ensureWatch = () => {
    const area = typeof doc.querySelector === 'function' ? doc.querySelector('[data-sidebar-list-area]') : null
    const target = area ?? doc.body ?? null
    if (target === watched) return
    watch?.disconnect()
    watched = target
    if (!target || typeof MutationObserver !== 'function') return
    watch = new MutationObserver(() => {
      if (!teamWorkspaceHidden(surface.getSnapshot().mode, roster.getSnapshot().prefs)) return
      const next = typeof doc.querySelector === 'function' ? doc.querySelector('[data-sidebar-list-area]') : null
      if ((next ?? doc.body ?? null) !== watched) ensureWatch()
      applyMarks()
    })
    watch.observe(target, { childList: true, subtree: true })
  }
  let list = null
  let offList = () => {}
  let sync = () => {}
  const bindList = () => {
    const next = readWorkspaces()
    if (next === list) return
    offList()
    list = next
    offList = typeof next?.subscribe === 'function' ? next.subscribe(() => sync()) : () => {}
  }
  sync = () => {
    bindList()
    const snap = roster.getSnapshot()
    const on = teamWorkspaceHidden(surface.getSnapshot().mode, snap.prefs)
    const next = on ? teamHideCss(snap.workspaceId, teamSessionIds(itemsOf(), snap.workspaceId)) : ''
    if (next !== css) {
      css = next
      style.textContent = next
    }
    if (!on) {
      watch?.disconnect()
      watch = null
      watched = undefined
      clearSearchMarks(doc)
      return
    }
    ensureWatch()
    applyMarks()
  }
  const offs = [roster.subscribe(sync), surface.subscribe(sync)]
  sync()
  return () => {
    for (const off of offs) off()
    offList()
    watch?.disconnect()
    style.remove?.()
  }
}
