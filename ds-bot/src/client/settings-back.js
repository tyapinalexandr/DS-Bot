// One step back inside Settings. The mouse back button and the header chevron
// share this so a side-button or trackpad swipe leaves the open page instead of
// dying behind the dialog. `close` means the overview itself: the gesture
// dismisses Settings.
const GROUP_ALIASES = { team: 'bots', connect: 'connectors', tools: 'computer', guide: 'overview' }

const providerRoute = id => id === 'add' || id === 'custom' || /^(?:provider|new):./.test(id)

const enginePlugins = (page, id) => (
  (page === 'plugins' && (id === 'dsh' || id.startsWith('dsh:')))
  || (page === 'dsh' && (id === 'plugins' || id.startsWith('plugins')))
)

export function settingsBackTarget(settings) {
  const page = typeof settings?.page === 'string' && settings.page !== '' ? settings.page : 'overview'
  const id = typeof settings?.id === 'string' && settings.id !== '' ? settings.id : null
  const resolved = GROUP_ALIASES[page] ?? page
  if (id !== null && enginePlugins(page === 'dsh' ? page : resolved, id)) return { page: 'plugins', id: null }
  if (id !== null && (resolved === 'bots' || resolved === 'groups' || resolved === 'usage' || resolved === 'connectors' || (resolved === 'models' && providerRoute(id)))) {
    return { page: resolved, id: null }
  }
  if (resolved === 'overview') return { close: true }
  return { page: 'overview', id: null }
}
