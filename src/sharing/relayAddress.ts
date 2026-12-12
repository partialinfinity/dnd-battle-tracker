// Where the relay is: the app's own Worker, on the page's own host.
export function relayAddress() {
  const { host, protocol } = window.location;
  return { host, protocol: protocol === 'https:' ? 'wss' : 'ws' } as const;
}
