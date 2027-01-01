// The server for "npm run wifi" with real browsers.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { STEP_MS } from '../../src/rules/config';
import { KNOCKS } from '../../src/rules/together';
import { Beat } from '../../src/server/beat';
import { place, type Line } from './place';

const { WebSocketServer } = createRequire(import.meta.url)('ws');
export function serve(files: (ask: unknown, answer: unknown) => void, lineOf: (nth: number) => Line, seed = 7) {
  const it = place({ now: () => Date.now(), later: (ms, go) => { setTimeout(go, ms); } }, lineOf, seed), server = createServer(files as never), sockets = new WebSocketServer({ server, handleProtocols: () => KNOCKS });
  sockets.on('connection', (socket: { send(text: string): void; close(code: number, said: string): void; on(what: string, call: (data: { toString(): string }) => void): void }) => {
    const guest = it.connect(text => socket.send(text), (code, said) => socket.close(code, said));
    socket.on('message', data => guest.message(data.toString())); socket.on('close', () => guest.closed());
  });
  const beat = new Beat(STEP_MS, () => it.step()); beat.start();
  return { ...it, server, end() { beat.stop(); server.close(); } };
}
