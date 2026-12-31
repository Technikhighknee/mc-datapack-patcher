/** A problem with the user's input. The message is written for users and safe to display. */
export class DatapackError extends Error {
  override name = 'DatapackError';
}
