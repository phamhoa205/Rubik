import Cube from 'cubejs';

let isInitialized = false;
let isInitializing = false;

type WorkerRequest =
  | { type: 'init' }
  | { type: 'solve'; id: number; facelets: string };

function ensureInit() {
  if (isInitialized || isInitializing) return;
  isInitializing = true;
  self.postMessage({ type: 'status', status: 'initializing' });
  try {
    Cube.initSolver();
    isInitialized = true;
    isInitializing = false;
    self.postMessage({ type: 'status', status: 'ready' });
  } catch (err) {
    isInitializing = false;
    self.postMessage({
      type: 'status',
      status: 'error',
      error: err instanceof Error ? err.message : 'Không thể khởi tạo bộ giải Kociemba.',
    });
  }
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    ensureInit();
    return;
  }
  if (msg.type === 'solve') {
    try {
      if (!isInitialized) {
        ensureInit();
      }
      const cube = Cube.fromString(msg.facelets);
      if (cube.isSolved()) {
        self.postMessage({ type: 'solved', id: msg.id, solution: '' });
        return;
      }
      const solution = cube.solve();
      self.postMessage({ type: 'solved', id: msg.id, solution: solution.trim() });
    } catch (err) {
      self.postMessage({
        type: 'solve_error',
        id: msg.id,
        error: err instanceof Error ? err.message : 'Không thể giải trạng thái Rubik này.',
      });
    }
  }
};
