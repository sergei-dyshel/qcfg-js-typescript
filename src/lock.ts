import { Mutex as AsyncMutex, Semaphore as AsyncSemaphore, type MutexInterface } from "async-mutex";
import type { LockFn, LockFnHandle } from "./lock-fn";
import { DefaultMap } from "./map";
import type { Awaitable } from "./types";

export class Lock extends AsyncMutex {
  async with<T>(f: () => Awaitable<T>) {
    const release = await this.acquire();
    try {
      return await f();
    } finally {
      release();
    }
  }
}

class MutexHandle implements AsyncDisposable {
  constructor(private readonly releaser: MutexInterface.Releaser) {}
  [Symbol.asyncDispose]() {
    this.releaser();
    return Promise.resolve();
  }
}

export class Mutex extends AsyncMutex {
  get lockFn() {
    return async () => {
      const releaser = await this.acquire();
      return new MutexHandle(releaser);
    };
  }
}

export class Semaphore extends AsyncSemaphore {
  /**
   * Make a lock function taking `weight` units of the semaphore until its handle is disposed.
   */
  lockFn(weight?: number): LockFn {
    return async () => {
      const [, releaser] = await this.acquire(weight);
      return new MutexHandle(releaser);
    };
  }
}

export class LockMap<K> {
  private readonly map = new DefaultMap<K, Lock>(() => new Lock());

  with<T>(key: K, f: () => Promise<T>) {
    return this.map.get(key).with(f);
  }
}

export class LockFnMap<K, H extends LockFnHandle = LockFnHandle> {
  private readonly map = new DefaultMap<K, LockFn<H>>((key) => this.factory(key));
  constructor(private readonly factory: (_: K) => LockFn<H>) {}

  get(key: K) {
    return this.map.get(key)();
  }
}
