export type Environment = 'sandbox' | 'live';

export interface ClientConfig {
  apiKey: string;
  /**
   * Optional API secret used to sign requests. If omitted, you must provide a custom signer
   * or explicit signature per request.
   */
  apiSecret?: string;
  environment?: Environment;
  /**
   * Override base URL (advanced). If provided, environment is ignored.
   */
  baseURL?: string;
  /**
   * Optional custom signer. If provided, it will be used to compute the X-SIGNATURE header.
   */
  signer?: Signer;
  /**
   * Request timeout in milliseconds (default: 15000)
   */
  timeoutMs?: number;
}

export interface Signer {
  sign: (body: string) => string;
}

export interface CustomerInfo {
  email: string;
  name: string;
  phone?: string;
}

export interface ServiceItem {
  name: string;
  price: number; // in currency units: 12.5 is 12.50 USD
  description?: string;
  quantity?: number; // default 1
}

export interface PaymentSessionRequest {
  amount: number; // in currency units: 5000 is 5,000 USD
  currency: string; // e.g., "USD"
  customer: CustomerInfo;
  description?: string;
  /** Webhook URL. The three URLs must be public: localhost and private addresses are rejected. */
  callbackUrl: string;
  cancelUrl: string;
  successUrl: string;
  transactionId: string; // merchant reference: unique, at most 50 characters
  serviceId?: string; // optional service identifier to categorize payments
  services?: ServiceItem[];
  // Allow extra fields for forward-compatibility
  [key: string]: unknown;
}

/** Customer information in API responses. */
export interface PaymentCustomer {
  email: string | null;
  name: string | null;
  phone: string | null;
}

export interface PaymentSessionResponse {
  id: string;
  amount: number; // in currency units
  currency: string;
  description: string | null;
  serviceId: string | null;
  checkoutUrl: string;
  customer: PaymentCustomer;
  createdAt: string; // ISO
}

export type PaymentStatus = 'P' | 'S' | 'C'; // P = Pending, S = Succeeded, C = Canceled

export interface PaymentService {
  id: string;
  name: string;
  description: string | null;
  quantity: number | null;
  price: number | null; // in currency units
  currency: string | null; // ISO 4217 or null
  sessionId: string;
  createdAt: string; // ISO date string
}

export interface RetrievePaymentResponse {
  id: string;
  amount: number; // in currency units
  currency: string; // ISO 4217
  description: string | null;
  serviceId: string | null;
  transactionId: string;
  customer: PaymentCustomer;
  createdAt: string; // ISO date string
  expired: boolean;
  services: PaymentService[];
  /** Usually 'P', 'S' or 'C'. Other gateway codes are passed through: treat them as not paid. */
  status: PaymentStatus | (string & {});
}
