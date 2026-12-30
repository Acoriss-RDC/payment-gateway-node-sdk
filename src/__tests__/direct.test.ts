import nock = require('nock');
import * as crypto from 'crypto';
import { PaymentGatewayClient } from '../client';
import { APIError } from '../errors';
import { DirectSessionRequest, PaymentSessionRequest } from '../types';

const BASE = 'https://sandbox.checkout.rdcard.net/api/v1';
const hmac = (data: string) => crypto.createHmac('sha256', 'secret').update(data).digest('hex');
const client = new PaymentGatewayClient({ apiKey: 'key', apiSecret: 'secret' });

const direct: DirectSessionRequest = {
  mode: 'direct',
  mobileMoney: { phoneNumber: '+243812345678', providerId: 'p1' },
  amount: 10,
  currency: 'USD',
  customer: { email: 'a@example.com', name: 'A' },
  callbackUrl: 'https://example.com/callback',
  transactionId: 'order_1',
};

describe('direct mobile money', () => {
  afterEach(() => nock.cleanAll());

  it('lists the providers with a signed request', async () => {
    const providers = [{ providerId: 'p1', providerName: 'M-Pesa', country: 'CD', image: null }];
    nock(BASE)
      .get('/providers')
      .matchHeader('X-API-KEY', 'key')
      .matchHeader('X-SIGNATURE', hmac('providers'))
      .reply(200, providers);

    expect(await client.getProviders()).toEqual(providers);
  });

  it('creates a direct session without redirect URLs', async () => {
    nock(BASE)
      .post('/sessions', direct as any)
      .matchHeader('X-SIGNATURE', hmac(JSON.stringify(direct)))
      .reply(200, { id: 's1', mode: 'direct', status: 'P', checkoutUrl: null });

    const session = await client.createSession(direct);
    const noPage: null = session.checkoutUrl; // compile-time check of the overload
    expect(noPage).toBeNull();
    expect(session.status).toBe('P');
  });

  it('exposes the session id of a refused payment', async () => {
    nock(BASE).post('/sessions').reply(502, [{ message: 'Mobile money request refused', sessionId: 's1' }]);

    const err = await client.createSession(direct).catch((e) => e);
    expect(err).toBeInstanceOf(APIError);
    expect(err.status).toBe(502);
    expect(err.data[0].sessionId).toBe('s1');
  });

  it('waits longer for direct sessions unless timeoutMs is set', async () => {
    const timeouts = async (c: PaymentGatewayClient) => {
      const post = jest.spyOn((c as any).http, 'post').mockResolvedValue({ data: {} });
      await c.createSession(direct);
      const redirect: PaymentSessionRequest = {
        amount: 10,
        currency: 'USD',
        customer: direct.customer,
        callbackUrl: direct.callbackUrl,
        cancelUrl: 'https://example.com/cancel',
        successUrl: 'https://example.com/success',
        transactionId: 'order_2',
      };
      const url: string = (await c.createSession(redirect)).checkoutUrl; // still a string
      void url;
      return post.mock.calls.map((call: any[]) => call[2].timeout);
    };

    expect(await timeouts(new PaymentGatewayClient({ apiKey: 'k', apiSecret: 's' }))).toEqual([60000, undefined]);
    expect(await timeouts(new PaymentGatewayClient({ apiKey: 'k', apiSecret: 's', timeoutMs: 5000 }))).toEqual([5000, undefined]);
  });
});
