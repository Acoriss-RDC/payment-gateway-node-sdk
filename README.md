# Acoriss Payment Gateway SDK (Node.js / TypeScript)

A lightweight TypeScript SDK to create payment sessions with the Acoriss payment gateway.

## Install

Uses yarn:

```bash
yarn add @acoriss/payment-gateway
```

## Quick start

```ts
import { PaymentGatewayClient } from '@acoriss/payment-gateway';

const client = new PaymentGatewayClient({
  apiKey: process.env.PG_API_KEY!,
  // Option 1: provide `apiSecret` to use default HMAC-SHA256(body, secret) signature
  apiSecret: process.env.PG_API_SECRET!,
  // or Option 2: provide a custom signer via { signer } or per-call signatureOverride
  environment: 'sandbox', // or 'live'
});

const session = await client.createSession({
  amount: 5000, // 5,000 USD, not cents
  currency: 'USD',
  customer: { email: 'john@example.com', name: 'John Doe', phone: '+1234567890' },
  description: 'Payment for Order #1234',
  serviceId: 'your-service-id', // Optional: categorize the payment
  callbackUrl: 'https://example.com/api/callback',
  cancelUrl: 'https://example.com/cancel',
  successUrl: 'https://example.com/success',
  transactionId: 'order_1234', // unique for each session
  services: [
    { name: 'express_delivery', price: 1500, description: 'Express delivery service', quantity: 1 },
  ],
});

console.log('Checkout URL:', session.checkoutUrl);
```

`transactionId` and the three URLs are required by the API. The URLs must be public: `localhost` and private addresses are rejected.

### Direct mobile money (no checkout page)

Send the confirmation prompt straight to the customer's phone. Let the customer pick an operator first:

```ts
const providers = await client.getProviders();
// [{ providerId, providerName, country, image }]

const session = await client.createSession({
  mode: 'direct',
  mobileMoney: { phoneNumber: '+243812345678', providerId: chosenProviderId },
  amount: 10,
  currency: 'USD',
  customer: { email: 'john@example.com', name: 'John Doe' },
  callbackUrl: 'https://example.com/api/callback',
  transactionId: 'order_1235',
});

console.log(session.status); // 'P': waiting for the customer to confirm
```

- Provider IDs can change: call `getProviders` each time, never hardcode or store them.
- Only DR Congo numbers (+243) are accepted.
- `cancelUrl` and `successUrl` are optional, and `checkoutUrl` is `null`.
- The result arrives by webhook. You can also call `getPayment(session.id)`.
- 400: a field is wrong and nothing was saved. Fix it and reuse the `transactionId`.
- 429: more than 3 prompts to the same number in a minute.
- 502 with a `sessionId` in `err.data[0]`: the payment was refused. Retry with a new `transactionId`.
- If the call times out, the prompt may have been sent. Wait for the webhook before charging again.

### Retrieve Payment Status

```ts
const payment = await client.getPayment(session.id);

console.log('Payment Status:', payment.status); // 'P' | 'S' | 'C'
console.log('Amount:', payment.amount);
console.log('Expired:', payment.expired);
console.log('Services:', payment.services);
```

Payment status values:
- `'P'` - Pending: Payment is awaiting completion
- `'S'` - Succeeded: Payment was successful
- `'C'` - Canceled: Payment was canceled or failed
- `'F'` - Failed: The gateway refused a direct payment

The gateway's status is passed through as is, so handle unknown values as not paid.

### Confirm webhooks

Webhooks are not signed. When you receive one, confirm the payment with `getPayment` before fulfilling the order.

## Service Categorization

You can optionally categorize payments using the `serviceId` field. The `serviceId` is obtained from your Acoriss dashboard:

```ts
const session = await client.createSession({
  amount: 25,
  currency: 'USD',
  customer: { email: 'jane@example.com', name: 'Jane Smith' },
  serviceId: 'your-service-id', // From your dashboard
  description: 'Premium subscription renewal',
  callbackUrl: 'https://example.com/api/callback',
  cancelUrl: 'https://example.com/cancel',
  successUrl: 'https://example.com/success',
  transactionId: 'renewal_567',
});

// The serviceId is included in the response
console.log('Service ID:', session.serviceId);

// And also when retrieving the payment later
const payment = await client.getPayment(session.id);
console.log('Service ID:', payment.serviceId);
```

**How to get Service IDs:**
1. Log into your [Acoriss dashboard](https://backoffice.rdcard.net)
2. Navigate to Services or Payment Categories
3. Copy the Service ID (it starts with `SV`) for the service you want to associate with the payment

This allows you to categorize payments for better organization, reporting, and analysis in your dashboard.

## Signature

By default the SDK computes `X-SIGNATURE` as `HMAC-SHA256(body, apiSecret)` if you provide `apiSecret`.

If your gateway uses a different signing algorithm, you can:

- Provide a custom signer:

```ts
const client = new PaymentGatewayClient({
  apiKey: '...',
  signer: { sign: (raw) => myCustomSignature(raw) },
});
```

- Or override per call:

```ts
client.createSession(payload, { signatureOverride: 'precomputed-signature' });
```

## Configuration

- apiKey: string (required)
- apiSecret?: string (optional; enables default HMAC-SHA256 signature)
- signer?: { sign(body: string): string } (optional; custom signer)
- environment?: 'sandbox' | 'live' (default: sandbox)
- baseURL?: string (optional override of base URL)
- timeoutMs?: number (default: 15000, or 60000 to create a direct session)

## API

### Methods

#### `createSession(payload, opts?)`

Creates a new payment session.

**Parameters:**
- `payload: PaymentSessionRequest` - Session details (amount, currency, customer, etc.)
- `opts?: { signatureOverride?: string }` - Optional signature override

**Returns:** `Promise<PaymentSessionResponse>` - Session details with checkout URL, or `Promise<DirectSessionResponse>` with `mode: 'direct'`

#### `getPayment(paymentId, opts?)`

Retrieves payment status and details by payment ID.

**Parameters:**
- `paymentId: string` - The session ID returned by `createSession`
- `opts?: { signatureOverride?: string }` - Optional signature override

**Returns:** `Promise<RetrievePaymentResponse>` - Payment details including status, services, and customer info

#### `getProviders(opts?)`

Lists the mobile money operators available now, for direct sessions.

**Returns:** `Promise<MobileMoneyProvider[]>`

## Types

See TypeScript declarations for `PaymentSessionRequest` and `PaymentSessionResponse` in `src/types.ts`.

## Error handling

Errors throw `APIError` with `status`, `data`, and `headers` from the HTTP response when available. The message includes the field at fault, for example `amount: Too small`.

```ts
import { APIError } from '@acoriss/payment-gateway';

try {
  await client.createSession(payload);
} catch (err) {
  if (err instanceof APIError) {
    console.error(err.status, err.message);
    console.error(err.retryAfter); // seconds, on 429 responses
  }
}
```

## Development

```bash
# install deps
yarn

# run tests
yarn test

# run tests in watch mode
yarn test:watch

# run tests with coverage
yarn test:coverage

# type-check
yarn typecheck

# build to dist/
yarn build
```

### Pre-commit Hooks

This project uses Husky and lint-staged to ensure code quality before commits:

- **lint-staged**: Runs typecheck and tests on staged TypeScript files
- **pre-commit hook**: Runs the full test suite, type checking, and build

The pre-commit hook will automatically run when you commit changes. If any check fails, the commit will be blocked until the issues are fixed.

To bypass the pre-commit hook (not recommended), use:
```bash
git commit --no-verify
```

### Testing

The project uses Jest with ts-jest for testing. Tests are located in `src/__tests__/` and cover:

- **client.test.ts**: Client initialization, signature generation, session creation, error handling
- **errors.test.ts**: APIError class functionality
- **types.test.ts**: TypeScript type definitions and interfaces

Coverage threshold is set to 80% for branches, functions, lines, and statements.

### Releasing

1. Update `version` in `package.json` and `CHANGELOG.md`, then merge to `main`.
2. Publish a GitHub release whose tag is that version, for example `0.2.0`. GitHub Actions then publishes it to npm.

npm accepts the release through [trusted publishing](https://docs.npmjs.com/trusted-publishers), set up in the package settings on npmjs.com for the workflow `publish.yml`.
