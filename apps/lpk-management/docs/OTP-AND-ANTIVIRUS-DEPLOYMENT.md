# LPK OTP and document-scanning deployment

## Email and phone OTP

The public registration page now requires both email and phone verification before it creates an application record. OTPs are six digits, expire after ten minutes, are stored only as keyed hashes, and are limited to five confirmation attempts per verification ID. A resend is rate-limited for 60 seconds per email/phone pair.

Configure these environment variables on the application host:

- `LPK_EMAIL_OTP_WEBHOOK`: HTTPS endpoint for the email delivery adapter.
- `LPK_SMS_OTP_WEBHOOK`: HTTPS endpoint for the SMS/WhatsApp delivery adapter.
- `LPK_OTP_WEBHOOK_TOKEN`: bearer token shared with both delivery adapters.
- `LPK_OTP_PEPPER`: long random secret used when hashing OTP values.

Each endpoint receives a POST JSON body:
```json
{"to":"recipient","code":"123456","expiresInSeconds":600,"template":"lpk-applicant-verification"}
```
The adapter must return a 2xx response only after it has accepted the message for delivery. It must not log OTP values. Use HTTPS, restrict endpoint access, and rotate credentials. The LPK app fails closed with HTTP 503 if either provider is missing or rejects the request; it does not create a registration or disclose OTP values in the API response.

The repository does not contain provider credentials or a provider account. Before production, configure real email and SMS/WhatsApp delivery services and run delivery, failure, expiry, replay, cooldown and attempt-limit tests.

## Password recovery

The login page supports email-based password recovery through the same configured email webhook. The delivery template is `lpk-password-reset`; the webhook receives a six-digit code with a ten-minute expiry. Codes are stored as keyed hashes, limited to five attempts, consumed once, and successful reset invalidates every active session for that account. Unknown email addresses receive the same generic API response as known accounts.

The production deployment must set `LPK_OTP_PEPPER` and use the secured email webhook above. Test recovery after deployment, including unknown-account response, expiry, invalid-code throttling, single-use replay rejection and existing-session revocation.

## ClamAV document scanning

Configure `LPK_CLAMSCAN_PATH` only if ClamAV's `clamscan` executable is installed and available to the application account. Otherwise the default command name `clamscan` is used.

- Scanner exit 0: file marked `clean`.
- Scanner exit 1: infected file rejected and removed.
- Missing scanner, timeout, or any other scanner error: file remains `not_scanned` and quarantined; downloads and document verification remain blocked.

Install and regularly update ClamAV signatures on the host. Test the EICAR anti-malware test file in a controlled non-production environment. Do not disable fail-closed behavior to make uploads appear successful.

## Public application status

Applicants can query status only when the application number, email and phone all match. The endpoint returns a generic 404 for mismatches and applies IP-based rate limiting. Only status, program name and submission timestamp are returned; no personal address or uploaded documents are exposed.

## Release checklist

- [ ] Real email provider configured and verified over HTTPS.
- [ ] Real SMS/WhatsApp provider configured and verified over HTTPS.
- [ ] OTP secret and pepper stored in deployment secret manager, not source control.
- [ ] Real ClamAV installed, signature updates automated, EICAR rejection verified.
- [ ] Reverse proxy, HTTPS, request limits and monitoring configured.
- [ ] Provider outages and scanner outages tested; all must fail closed.
