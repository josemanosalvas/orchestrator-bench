/** Raised by pollOnce when every attempt of a poll failed. `cause` is the last failure. */
export class PollError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'PollError';
  }
}
