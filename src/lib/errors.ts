/** An expected refusal. The message is written for the person on the screen. */
export class AppError extends Error {
  constructor(readonly status: 400 | 401 | 403 | 404 | 409 | 413, message: string) {
    super(message);
  }
}
