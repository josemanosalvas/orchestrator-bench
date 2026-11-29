// Settings declared by this service. After editing, run `npm run config:sync`
// (see CONTRIBUTING.md). `unit` is required for durations.
export const schema = {
  intervalSec: { type: 'number', default: 60, unit: 's', doc: 'Seconds between polls.' },
  maxItems: { type: 'number', default: 100, doc: 'Items handed to onItems per poll.' },
  feedName: { type: 'string', default: 'main', doc: 'Feed to read.' },
  retries: { type: 'number', default: 3, doc: 'Extra attempts after a failed fetch.' },
};
