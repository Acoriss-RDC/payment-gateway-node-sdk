import { APIError, errorMessage } from '../errors';

describe('APIError', () => {
  it('should create error with message only', () => {
    const error = new APIError('Something went wrong');
    expect(error.message).toBe('Something went wrong');
    expect(error.name).toBe('APIError');
    expect(error.status).toBeUndefined();
    expect(error.data).toBeUndefined();
    expect(error.headers).toBeUndefined();
  });

  it('should create error with status and data', () => {
    const error = new APIError('Not found', {
      status: 404,
      data: { code: 'NOT_FOUND', details: 'Resource not found' },
    });
    expect(error.message).toBe('Not found');
    expect(error.status).toBe(404);
    expect(error.data).toEqual({ code: 'NOT_FOUND', details: 'Resource not found' });
  });

  it('should create error with headers', () => {
    const headers = { 'x-request-id': '123', 'content-type': 'application/json' };
    const error = new APIError('Server error', { status: 500, headers });
    expect(error.headers).toEqual(headers);
  });

  it('should be instance of Error', () => {
    const error = new APIError('Test');
    expect(error instanceof Error).toBe(true);
    expect(error instanceof APIError).toBe(true);
  });
});

describe('retryAfter', () => {
  it.each([
    [{ 'retry-after': '30' }, 30],
    [{ 'Retry-After': '5' }, 5],
    [{ 'retry-after': 'soon' }, undefined],
    [undefined, undefined],
  ])('should read %j', (headers, expected) => {
    expect(new APIError('Rate limit exceeded', { status: 429, headers: headers as any }).retryAfter).toBe(expected);
  });
});

describe('errorMessage', () => {
  it.each([
    [{ error: 'Too Many Requests', message: 'Rate limit exceeded.' }, 'Rate limit exceeded.'],
    [[{ message: 'Session not found' }], 'Session not found'],
    [
      [
        { path: ['amount'], message: 'Too small' },
        { path: ['services', 0, 'name'], message: 'Required' },
      ],
      'amount: Too small; services.0.name: Required',
    ],
    [[], undefined],
    [[null, 'unexpected'], undefined],
    [{ message: null }, undefined],
    ['<html>Bad gateway</html>', undefined],
    [undefined, undefined],
  ])('should read %j', (body, expected) => {
    expect(errorMessage(body)).toBe(expected);
  });
});
