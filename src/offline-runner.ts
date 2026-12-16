import { catchUp, type CaughtUp } from './offline';
import { hydrateAway, type WorkerAway, type WorkerRequest, type WorkerResponse } from './offline.worker';

// Runs long offline catch-ups in a dedicated Web Worker so the browser UI
// never freezes even for huge towns away for a full week, falling back to
// synchronous execution if Workers are unavailable.

let worker: Worker | null = null;
let workerFailed = false;
let nextReqId = 1;
const pending = new Map<
  number,
  {
    resolve: (after: CaughtUp) => void;
    reject: (err: Error) => void;
    onProgress?: (share: number) => void;
  }
>();

function ensureWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./offline.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const msg = ev.data;
      const job = pending.get(msg.id);
      if (!job) return;
      if (msg.type === 'progress') {
        job.onProgress?.(msg.share);
      } else if (msg.type === 'done') {
        pending.delete(msg.id);
        job.resolve(msg.after);
      } else {
        pending.delete(msg.id);
        job.reject(new Error(msg.message));
      }
    };
    worker.onerror = (ev) => {
      console.warn('Offline worker failed, falling back to main thread:', ev);
      workerFailed = true;
      worker?.terminate();
      worker = null;
      for (const [id, job] of pending) {
        pending.delete(id);
        job.reject(new Error('Offline worker crashed'));
      }
    };
    return worker;
  } catch (err) {
    console.warn('Could not start offline worker:', err);
    workerFailed = true;
    return null;
  }
}

/** Runs discrete-event offline catch-up asynchronously in a Web Worker (or synchronously on fallback). */
export async function runOfflineAsync(away: WorkerAway, seconds: number, onProgress?: (share: number) => void): Promise<CaughtUp> {
  const w = ensureWorker();
  if (!w) {
    return catchUp(hydrateAway(away, onProgress), seconds);
  }
  const id = nextReqId++;
  return new Promise<CaughtUp>((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    const req: WorkerRequest = { id, away, seconds };
    w.postMessage(req);
  }).catch(() => catchUp(hydrateAway(away, onProgress), seconds));
}
