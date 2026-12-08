// One gesture can call send twice before React commits the cleared draft:
// the on-screen button and the keyboard action, or Android delivering the
// same action again on the function from this render. The repeat queues a
// second copy that stays at the bottom until the running turn writes it.
export interface SendAction {
  (): void
  used: boolean
}

export function createSendAction(ready: boolean, run: () => void): SendAction {
  const send: SendAction = () => {
    if (!ready || send.used) return
    send.used = true
    run()
  }
  send.used = false
  return send
}
