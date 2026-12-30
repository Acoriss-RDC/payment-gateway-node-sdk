import axios, { AxiosInstance } from 'axios';
import * as crypto from 'crypto';
import { APIError, errorMessage } from './errors';
import {
  ClientConfig,
  DirectSessionRequest,
  DirectSessionResponse,
  Environment,
  MobileMoneyProvider,
  PaymentSessionRequest,
  PaymentSessionResponse,
  RetrievePaymentResponse,
  Signer,
} from './types';

// Not imported: package.json is outside rootDir, but always ships next to dist
const { version } = require('../package.json') as { version: string };

const BASE_URLS: Record<Environment, string> = {
  sandbox: 'https://sandbox.checkout.rdcard.net/api/v1',
  live: 'https://checkout.rdcard.net/api/v1',
};

const DEFAULT_TIMEOUT_MS = 15000;
// A direct session makes several gateway calls before it answers
const DIRECT_TIMEOUT_MS = 60000;

class HmacSha256Signer implements Signer {
  constructor(private readonly secret: string) { }
  sign(body: string): string {
    return crypto.createHmac('sha256', this.secret).update(body, 'utf8').digest('hex');
  }
}

export class PaymentGatewayClient {
  private readonly http: AxiosInstance;
  private readonly apiKey: string;
  private readonly signer?: Signer;
  private readonly directTimeoutMs: number;

  constructor(config: ClientConfig) {
    const environment: Environment = config.environment ?? 'sandbox';
    const baseURL = config.baseURL ?? BASE_URLS[environment];
    if (!baseURL) {
      throw new Error(`Unknown environment '${environment}'. Use 'sandbox' or 'live'.`);
    }

    this.apiKey = config.apiKey;
    this.signer = config.signer ?? (config.apiSecret ? new HmacSha256Signer(config.apiSecret) : undefined);

    this.directTimeoutMs = config.timeoutMs ?? DIRECT_TIMEOUT_MS;

    this.http = axios.create({
      baseURL,
      timeout: config.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': `acoriss-payment-gateway-node/${version}`,
      },
    });
  }

  /**
   * Creates a payment session.
   * With `mode: 'direct'`, the mobile money prompt is sent to the customer's phone and there is no checkout page.
   * X-SIGNATURE is HMAC-SHA256(request body, apiSecret), or comes from the custom signer.
   */
  async createSession(payload: DirectSessionRequest, opts?: { signatureOverride?: string }): Promise<DirectSessionResponse>;
  async createSession(payload: PaymentSessionRequest, opts?: { signatureOverride?: string }): Promise<PaymentSessionResponse>;
  async createSession(
    payload: PaymentSessionRequest | DirectSessionRequest,
    opts?: { signatureOverride?: string }
  ): Promise<PaymentSessionResponse | DirectSessionResponse> {
    const rawBody = JSON.stringify(payload);
    const headers = this.authHeaders(rawBody, opts?.signatureOverride);

    try {
      const res = await this.http.post<PaymentSessionResponse | DirectSessionResponse>('/sessions', rawBody, {
        headers,
        ...(payload.mode === 'direct' && { timeout: this.directTimeoutMs }),
      });
      return res.data;
    } catch (err) {
      throw toAPIError(err);
    }
  }

  /**
   * Retrieves a payment session by ID.
   * X-SIGNATURE is HMAC-SHA256(paymentId, apiSecret), or comes from the custom signer.
   */
  async getPayment(paymentId: string, opts?: { signatureOverride?: string }): Promise<RetrievePaymentResponse> {
    const headers = this.authHeaders(paymentId, opts?.signatureOverride);

    try {
      const res = await this.http.get<RetrievePaymentResponse>(`/sessions/${encodeURIComponent(paymentId)}`, { headers });
      return res.data;
    } catch (err) {
      throw toAPIError(err);
    }
  }

  /**
   * Lists the mobile money operators available now, to let the customer pick one for a direct session.
   * X-SIGNATURE is HMAC-SHA256("providers", apiSecret), or comes from the custom signer.
   */
  async getProviders(opts?: { signatureOverride?: string }): Promise<MobileMoneyProvider[]> {
    const headers = this.authHeaders('providers', opts?.signatureOverride);

    try {
      const res = await this.http.get<MobileMoneyProvider[]>('/providers', { headers });
      return res.data;
    } catch (err) {
      throw toAPIError(err);
    }
  }

  private authHeaders(data: string, signatureOverride?: string): Record<string, string> {
    const signature = signatureOverride || this.signer?.sign(data);
    if (signature === undefined) {
      throw new Error(
        'No signature available. Provide apiSecret at client init, a custom signer, or pass signatureOverride.'
      );
    }

    return {
      'X-API-KEY': this.apiKey,
      'X-SIGNATURE': signature,
      'X-TIMESTAMP': Math.floor(Date.now() / 1000).toString(),
    };
  }
}

function toAPIError(err: unknown): unknown {
  if (!axios.isAxiosError(err)) return err;

  return new APIError(errorMessage(err.response?.data) || err.message || 'Request failed', {
    status: err.response?.status,
    data: err.response?.data,
    headers: err.response?.headers as Record<string, string | string[]> | undefined,
  });
}
