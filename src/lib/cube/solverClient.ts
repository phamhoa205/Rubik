export type SolverStatus = 'idle' | 'initializing' | 'ready' | 'error';

type StatusListener = (status: SolverStatus, error?: string) => void;

interface PendingRequest {
  resolve: (solution: string) => void;
  reject: (err: Error) => void;
}

class SolverClient {
  private worker: Worker | null = null;
  private useMainThreadFallback = false;
  private mainThreadReady = false;
  private status: SolverStatus = 'idle';
  private lastError?: string;
  private listeners = new Set<StatusListener>();
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();

  private notify() {
    this.listeners.forEach((fn) => fn(this.status, this.lastError));
  }

  private async initMainThreadFallback() {
    if (this.mainThreadReady) {
      this.status = 'ready';
      this.notify();
      return;
    }
    this.useMainThreadFallback = true;
    this.status = 'initializing';
    this.notify();

    // Yield one frame before initializing lookup tables so UI renders smoothly
    await new Promise((r) => setTimeout(r, 80));
    try {
      const mod = await import('cubejs');
      const Cube = mod.default;
      Cube.initSolver();
      this.mainThreadReady = true;
      this.status = 'ready';
      this.lastError = undefined;
      this.notify();
    } catch (err) {
      this.status = 'error';
      this.lastError = err instanceof Error ? err.message : 'Không thể khởi tạo bộ giải.';
      this.notify();
    }
  }

  private ensureWorker() {
    if (this.worker || this.useMainThreadFallback) return;
    try {
      this.worker = new Worker(new URL('../../workers/solver.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent) => {
        const data = event.data;
        if (data.type === 'status') {
          this.status = data.status;
          this.lastError = data.error;
          this.notify();
        } else if (data.type === 'solved') {
          const req = this.pending.get(data.id);
          if (req) {
            this.pending.delete(data.id);
            req.resolve(data.solution);
          }
        } else if (data.type === 'solve_error') {
          const req = this.pending.get(data.id);
          if (req) {
            this.pending.delete(data.id);
            req.reject(new Error(data.error || 'Lỗi khi giải Rubik.'));
          }
        }
      };
      this.worker.onerror = () => {
        // Fallback gracefully to main-thread cubejs if dev module worker fails
        this.worker?.terminate();
        this.worker = null;
        void this.initMainThreadFallback();
      };
    } catch {
      void this.initMainThreadFallback();
    }
  }

  init() {
    this.ensureWorker();
    if (this.status === 'idle' && this.worker) {
      this.status = 'initializing';
      this.notify();
      this.worker.postMessage({ type: 'init' });
    }
  }

  getStatus(): SolverStatus {
    return this.status;
  }

  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.status, this.lastError);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async solve(facelets: string): Promise<string> {
    if (this.useMainThreadFallback) {
      if (!this.mainThreadReady) {
        await this.initMainThreadFallback();
      }
      const mod = await import('cubejs');
      const Cube = mod.default;
      const cube = Cube.fromString(facelets);
      if (cube.isSolved()) return '';
      return cube.solve().trim();
    }

    this.ensureWorker();
    if (!this.worker) {
      return this.solve(facelets);
    }

    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker!.postMessage({ type: 'solve', id, facelets });
    });
  }
}

export const solverClient = new SolverClient();
