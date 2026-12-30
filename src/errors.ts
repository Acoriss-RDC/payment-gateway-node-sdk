/**
 * Extracts a readable message from an API error body: either `{ message }` or a
 * list of issues such as `[{ path: ['amount'], message }]`.
 * @internal
 */
export function errorMessage(data: unknown): string | undefined {
  const messages = (Array.isArray(data) ? data : [data])
    .filter((issue) => typeof issue?.message === 'string')
    .map(({ path, message }) => (Array.isArray(path) && path.length ? `${path.join('.')}: ${message}` : message));
  return messages.join('; ') || undefined;
}

export class APIError<T = unknown> extends Error {
  public readonly status?: number;
  public readonly data?: T;
  public readonly headers?: Record<string, string | string[]>;

  constructor(message: string, opts: { status?: number; data?: T; headers?: Record<string, string | string[]> } = {}) {
    super(message);
    this.name = 'APIError';
    this.status = opts.status;
    this.data = opts.data;
    this.headers = opts.headers;
  }

  /** Seconds to wait before retrying, from the Retry-After header (sent with 429). */
  get retryAfter(): number | undefined {
    const value = Object.entries(this.headers ?? {}).find(([name]) => name.toLowerCase() === 'retry-after')?.[1];
    return /^\d+$/.test(String(value)) ? Number(value) : undefined;
  }
}
