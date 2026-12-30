# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2026-12-30

### Added
- Direct mode: `createSession({ mode: 'direct', mobileMoney })` sends the mobile money prompt to the customer's phone, without the checkout page
- `getProviders()`: the mobile money operators available now
- `mode` in session and payment responses

### Changed
- Creating a direct session waits up to 60 seconds by default, because it makes several gateway calls. Other calls still wait 15 seconds

## [0.2.0] - 2026-12-30

### Added
- `APIError.retryAfter`: seconds to wait, from the `Retry-After` header
- `PaymentCustomer` type, with the `name` returned by the API
- Requests identify the SDK and its version in the `User-Agent` header

### Changed
- **BREAKING (types):** `transactionId`, `callbackUrl`, `cancelUrl` and `successUrl` are required in `PaymentSessionRequest`, as the API already required them
- **BREAKING (types):** response fields the API can return as `null` are typed as such, and `status` accepts other gateway codes
- An unknown `environment` throws a clear error

### Fixed
- Errors returned as a list show the API's message and the field at fault instead of "Request failed with status code 400"
- Payment IDs are escaped in the request URL
- Documentation: amounts are in currency units, not cents

### Security
- Require axios 1.22.0 or later, which fixes known vulnerabilities in earlier versions

## [0.1.5] - 2025-12-16

### Added
- **serviceId**: Optional string field to categorize payments
  - Added `serviceId?: string` to `PaymentSessionRequest` interface
  - Enables payment categorization for better organization and reporting
  - Service IDs are obtained from the Acoriss dashboard (format: SV###)
  - Fully backward compatible - existing code continues to work unchanged
- Comprehensive test coverage for serviceId feature
- Documentation and examples for serviceId usage patterns

## [0.1.3] - 2025-12-09

### Fixed
- **BREAKING:** Fixed signature generation to properly use `HMAC-SHA256(body, apiSecret)` instead of incorrectly signing the secret itself
- Corrected `getPayment` endpoint from `/payments/:id` to `/sessions/:id`

## [0.1.0] - 2025-11-15

### Added
- Initial release of the Acoriss Payment Gateway SDK
- `createSession()` method to create payment sessions
- `getPayment()` method to retrieve payment status
- Support for sandbox and live environments
- HMAC-SHA256 signature generation for API requests
- Custom signer support for alternative signing algorithms
- Comprehensive error handling with `APIError` class
- TypeScript type definitions for all API requests and responses
- Complete test coverage (88%+) with Jest
- Pre-commit hooks with Husky and lint-staged
- GitHub repository integration

### Security
- Enforced js-yaml@^4.1.1 to address prototype pollution vulnerability (CVE)
