import { PollError } from './errors.js';

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param {object} opts
 * @param {Readonly<Record<string, any>>} opts.config result of loadConfig()
 * @param {(feed: string, opts: { limit: number }) => Promise<unknown[]>} opts.fetchFeed
 * @param {(items: unknown[]) => void} [opts.onItems]
 * @param {(ms: number) => Promise<void>} [opts.sleep]
 * @param {(line: string) => void} [opts.log]
 */
export function createPoller({ config, fetchFeed, onItems = () => {}, sleep = defaultSleep, log = () => {} }) {
  let running = false;

  async function pollOnce() {
    let lastError;
    for (let attempt = 1; attempt <= config.retries + 1; attempt++) {
      try {
        const items = await fetchFeed(config.feedName, { limit: config.maxItems });
        const batch = items.slice(0, config.maxItems);
        if (batch.length > 0) onItems(batch);
        return batch.length;
      } catch (err) {
        lastError = err;
        log(`attempt ${attempt} failed: ${err.message}`);
      }
    }
    throw new PollError(`poll of ${config.feedName} failed after ${config.retries + 1} attempts`, { cause: lastError });
  }

  async function loop() {
    while (running) {
      try {
        await pollOnce();
      } catch (err) {
        log(err.message);
      }
      if (running) await sleep(config.intervalSec * 1000);
    }
  }

  return {
    pollOnce,
    start() {
      if (running) return;
      running = true;
      loop();
    },
    stop() {
      running = false;
    },
  };
}
