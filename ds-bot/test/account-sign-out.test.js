import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'

// The account menu bundled once and rendered with a stateful stand-in React:
// useState/useRef slots persist across renders, so clicking a menu item and
// re-rendering drives the same state the real React would keep.
const { outputFiles } = await build({
  stdin: {
    contents: "export { AccountLauncher } from './src/client/sidebar.js'",
    resolveDir: fileURLToPath(new URL('..', import.meta.url)),
  },
  bundle: true, format: 'cjs', platform: 'browser', write: false, logLevel: 'silent',
  external: ['react', 'react-dom', '@deepseek-ai/dsh-client-ui-primitives'],
})
const slots = []
let cursor = 0
const react = {
  createContext: (initial) => { const ctx = { value: initial }; ctx.Provider = ({ value, children }) => { ctx.value = value; return children }; return ctx },
  useContext: ctx => ctx.value,
  useCallback: fn => fn,
  createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), Fragment: Symbol('Fragment'),
  useState(initial) {
    const i = cursor++
    if (slots[i] === undefined) slots[i] = { v: typeof initial === 'function' ? initial() : initial }
    const slot = slots[i]
    return [slot.v, v => { slot.v = typeof v === 'function' ? v(slot.v) : v }]
  },
  useRef(initial) { const i = cursor++; if (slots[i] === undefined) slots[i] = { current: initial }; return slots[i] },
  useMemo: make => make(), useEffect() {}, useLayoutEffect() {}, useSyncExternalStore: (subscribe, get) => get(), useId: () => 'id',
}
const module = { exports: {} }
runInNewContext(outputFiles[0].text, {
  module, exports: module.exports,
  window: { innerHeight: 800, addEventListener() {}, removeEventListener() {} },
  document: { body: {} },
  require: name => (name === 'react' ? react : name === 'react-dom' ? { createPortal: node => node } : {}),
})
const { AccountLauncher } = module.exports

const walk = (node, match, out = []) => {
  if (Array.isArray(node)) { node.forEach(child => walk(child, match, out)); return out }
  if (!node || typeof node !== 'object') return out
  if (match(node)) out.push(node)
  walk(node.props?.children, match, out)
  return out
}
const textOf = (node) => {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  return textOf(node.props?.children)
}

// `status` is what the account plugin's snapshot reports; `running` is what its
// hasRunningAccountTasks answers (or throws); `fail` makes signOut reject.
function launcher({ status = 'credential-stored', running = false, runningError = false, fail = '', withEntry = true, roster, hooks, actions = {} } = {}) {
  const calls = []
  slots.length = 0
  const ops = {
    signOut: async () => { calls.push('signOut'); if (fail !== '') throw new Error(fail) },
    hasRunningAccountTasks: async () => { calls.push('hasRunningAccountTasks'); if (runningError) throw new Error('no account api'); return running },
    hooks: { account: { subscribe: () => () => {}, getSnapshot: () => ({ view: { status } }) } },
  }
  const props = {
    seat: false,
    ...(roster !== undefined ? { roster } : {}),
    ...(hooks !== undefined ? { hooks } : {}),
    actions: {
      signInEntry: () => ((typeof withEntry === 'function' ? withEntry() : withEntry) ? { inject: () => ops } : null),
      accountT: () => key => `acc:${key}`,
      reportError: () => {},
      ...actions,
    },
  }
  const render = () => { cursor = 0; return AccountLauncher(props) }
  const open = () => {
    const tree = render()
    const [button] = walk(tree, node => node.props?.className === 'bt-account')
    button.props.ref.current = { getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0 }), contains: () => false, focus() {} }
    button.props.onClick()
    return render()
  }
  const items = tree => walk(tree, node => node.props?.role === 'menuitem')
  const item = (tree, label) => items(tree).find(node => textOf(node) === label)
  return { render, open, items, item, calls }
}

test('the account menu does not offer sign-out', () => {
  for (const status of ['credential-stored', 'signed-out', undefined]) {
    const side = launcher({ status })
    assert.equal(side.item(side.open(), 'acc:signOut'), undefined)
  }
  const entryless = launcher({ withEntry: false })
  assert.equal(entryless.item(entryless.open(), 'acc:signOut'), undefined)
})

test('Models and API keys opens the Models page of Settings', () => {
  const opened = []
  const page = launcher({ actions: { providers: () => {}, openModels: () => opened.push('models') } })
  page.item(page.open(), 'Models and API keys').props.onClick()
  assert.deepEqual(opened, ['models'])
  const none = launcher()
  assert.equal(none.item(none.open(), 'Models and API keys'), undefined)
})

test('Sign in to DeepSeek shows only while the account plugin says signed out', () => {
  const signIns = []
  const actions = { signIn: () => signIns.push('signIn') }
  const out = launcher({ status: 'signed-out', actions })
  const item = out.item(out.open(), 'Sign in to DeepSeek')
  assert.ok(item !== undefined)
  item.props.onClick()
  assert.deepEqual(signIns, ['signIn'])
  const inside = launcher({ actions })
  assert.equal(inside.item(inside.open(), 'Sign in to DeepSeek'), undefined)
  // An account snapshot that has not answered yet is no sign-out.
  const loading = launcher({ status: undefined, actions })
  assert.equal(loading.item(loading.open(), 'Sign in to DeepSeek'), undefined)
  const entryless = launcher({ status: 'signed-out', withEntry: false, actions })
  assert.equal(entryless.item(entryless.open(), 'Sign in to DeepSeek'), undefined)
})

// #452: the Connect plugins button left the Bot footer; the account menu that
// stays keeps the way into the connectors and the automation panel.
test('the account menu opens the connectors and the automation panel', () => {
  const calls = []
  const side = launcher({ actions: { openConnectors: () => calls.push('connectors'), selectPanel: id => calls.push(id) } })
  const menu = side.open()
  side.item(menu, 'Connectors').props.onClick()
  side.item(menu, 'Scheduled tasks').props.onClick()
  assert.deepEqual(calls, ['connectors', 'schedules'])
})

test('the account menu falls back to Settings schedules when selectPanel is absent and reports synchronous throws', () => {
  const calls = []
  const errors = []
  const side = launcher({
    actions: {
      openSettings: (page) => calls.push(page),
      openConnectors: () => { throw new Error('boom') },
      reportError: (err, where) => errors.push([err.message, where]),
    },
  })
  const menu = side.open()
  side.item(menu, 'Scheduled tasks').props.onClick()
  side.item(menu, 'Connectors').props.onClick()
  assert.deepEqual(calls, ['schedules'])
  assert.deepEqual(errors, [['boom', 'menu']])
})

test('the account menu switches to classic Agent mode, and only where the surface can switch', () => {
  const calls = []
  const side = launcher({ actions: { setSurface: mode => calls.push(mode) } })
  side.item(side.open(), 'Classic Agent mode').props.onClick()
  assert.deepEqual(calls, ['agent'])
  const plain = launcher()
  assert.equal(plain.item(plain.open(), 'Classic Agent mode'), undefined)
})

