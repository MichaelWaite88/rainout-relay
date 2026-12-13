# Private service guide

Use the private service with fictional members. The downloadable preview and the static Amplify target share browser storage between their demo roles. They have no live accounts. Only the separate Node process enforces account permissions and coordinates sessions. Keep it on loopback for this review.

## Local review

1. Use Node 24. Inside the source directory run `npm ci --ignore-scripts`, `npm run build`, then `npm start`. Keep the terminal private. Open http://127.0.0.1:4180 on this computer. The first launch prints a private operator pass once. Save it separately. Stop the service before rotating the pass with `npm start -- --rotate-operator`.
2. As operator use **Access** to issue a separate pass for each test account. Open each in a separate browser profile. Tabs in one profile share cookies. The sessions last up to eight hours and end on restart. Existing passes survive restarts. Account changes or pass replacement require renewed delivery consent. A pass must never go into an article, a link or a chat.
3. Under **Park QR**, enable the visitor link to create a unique read-only address. It works on the local computer. The address persists across edits and restarts of this instance. Disabling it retires the address. Changing parks retires it as well. The shared view refreshes every minute. It shows names of the park and spaces, closure windows, times and sport. Anyone with the link can see those details. Avoid identifying labels. The separately saved visitor HTML includes titles and visitor notices. Check them before sharing.
4. **U.S. weather alerts** sends a chosen coordinate pair to [weather.gov](https://www.weather.gov/documentation/services-web-api). The demo defaults to a public point near Brentwood, Tennessee. Select the real park's point before enabling a future pilot. Monitoring continues while this server runs, on a five-minute interval, until stopped. The operator can see the latest check and feed timestamps. Older data or a failed request warrants an independent check. This covers active advisories only. It cannot detect every local hazard or replace a site's safety procedures.
5. As the coach, move an assigned booking. The schedule and open conversation views check about every three seconds while visible. An open editing form keeps its original revision. Close it and refresh if another change wins the race. The calendar follows park wall time. The visitor page uses America/Chicago unless RELAY_TIME_ZONE is set to a different IANA zone. Set the host and test browsers to the same timezone during the review.

## Data and operations

Use one process per park and a private writable directory selected by RELAY_PRIVATE_DIR. The default is ~/.rainout-relay-v3. The storage file contains membership, messages, pass hashes, browser subscriptions and schedule history. The machine administrator can read it. Restrict access, encrypt the disk and keep the directory outside the repository and web root. Do not reuse the v2 directory. For a clean migration, back up the old data privately, export a calendar and import it into a new instance, then recreate memberships and passes. The calendar export includes staff labels. It excludes messages, credentials and subscriptions. Replacing a calendar resets memberships, conversations, delivery preferences, the board link and monitoring.

A multi-device pilot needs an approved, access-restricted HTTPS reverse proxy on the same machine forwarding to the loopback port with the original Host header. Configure RELAY_PUBLIC_ORIGIN as the exact HTTPS origin with no trailing slash. The service checks the host and request origin and sets secure cookies in this mode. Keep the proxy private. Use a dedicated origin, TLS and a persistent private volume. Before any wider use review account recovery, identity verification, child privacy, abuse reporting, retention, backups, capacity and incident response. The static hosting configuration never starts this service.

## Optional external alerts

Leave RELAY_DELIVERY unset for review. In-app alerts still work. For a future authorized test, supply secrets through the server environment outside Git. No credential belongs in the browser or the static build.

| Channel | Server configuration | Enrollment |
| --- | --- | --- |
| [Twilio SMS](https://www.twilio.com/docs/messaging/api/message-resource) | TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM | An approved sender and a verified opt-in number in international format |
| [Resend email](https://resend.com/docs/api-reference/emails/send-email) | RESEND_API_KEY and RELAY_FROM | Verified sender and recipient address |
| [Web Push](https://github.com/web-push-libs/web-push) | VAPID_SUBJECT, VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY | Generate one persistent VAPID key pair. Use an operator contact URI for the subject. The member consents in the browser. |

For SMS and email, set RELAY_CONTACTS_FILE to an absolute path outside the project. Use a private JSON object mapping account IDs to verified contact data. Access shows the ID on the edit screen. A fictional example follows.

```json
{
  "parent": {"email": "parent@example.invalid", "sms": "+12025550110"}
}
```

Confirm identity, opt-in, provider sender registration and opt-out processing before enabling live traffic. The service trusts this file. It does not verify addresses itself. Review the provider's opt-out and suppression settings. Never use real contacts with the demonstration park. Restart after editing the contact file. A contact change invalidates the matching consent. Only set RELAY_DELIVERY to live after configuring the HTTPS origin and obtaining explicit permission for the intended test. Each member must select their own channels under **Alerts**. On supported iPhones, use the [installed Home Screen web app](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/). This build accepts recognized Google, Mozilla and Apple push endpoints and stores one browser subscription per account.

The server compares the schedule visible to each account before and after a change. Each affected account gets a single in-app update per save. The latest 20 remain available. Details resolve against the current schedule and permissions. The counter indicates retained updates. A move off an assigned field can leave a generic update with no visible destination. Membership reassignments can clear earlier notices. External alerts contain a generic sign-in prompt. Chat messages and raw weather advisories do not trigger delivery.

A private queue records attempts. Jobs are checked again before sending. Opting out cancels pending sends for that channel. A request already in flight may still finish. Provider acceptance gives no proof of receipt. Failed attempts and interrupted sends marked unknown need manual review. No automatic retry occurs. Check for delivery in the provider dashboard and on consenting test devices before relying on a channel. No live sender has been configured for this package.

## Repeat the checks

Run `npm test` for the 43 local tests. For optional end-to-end verification use a Python virtual environment with Playwright, Pillow and zxing-cpp. Run `python -m playwright install chromium`, then `python tests/browser.py` after building. Port 4228 must be free. CHROME_BIN can point to an existing Chromium executable. Set CHECK_WEATHER to yes to include a live check of the public sample coordinate. This browser test uses a temporary database and disables external delivery.
