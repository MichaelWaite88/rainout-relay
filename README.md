# Rainout Relay 3.1

**“Do we turn around?”** When rain closes the fields, a family needs a time and a place. Rainout Relay lets park staff compare four recovery plans and prepare an update for each group.

[Try the app](https://rainout-relay-source.amplify.app/) · [Watch the narrated demo](https://youtu.be/OjEIf8F-HXA) · [Reproduce the results](docs/verification.md) · [Amplify build record](docs/toolkit.md)

Open the fictional Riverside calendar and choose **Try a rainout**. You can also use **Weather → Compare recovery plans**. Toggle **Same spaces** and **Earliest openings**. Two groups can keep their original times on Birch Court. All five affected bookings fit on the same day, with 280 minutes of combined delay instead of 505. These are simulated bookings.

**AWS Amplify Your Ideas** · #workplace-efficiency

## Run the demonstration

Use Node 24 with npm. In this folder run `npm ci --ignore-scripts`, `npm run build` and `npm run preview`. Open http://127.0.0.1:4180. The build runs 43 tests. Use `npm run benchmark` for 1,722 simulated closures. See [Verify the example](#verify-the-example) for a two-minute walkthrough. Stop the preview before starting the private service on the same port.

## Choose a mode

**Single-file preview.** Open dist/index.html after building. Try roles switches between fictional accounts in the same browser. All data in this preview is accessible to whoever opens it. Use only synthetic examples. Static hosting also runs the preview. Use the preview with fictional data only. Duplicate tabs can show different calendar states. Reload if a stale-tab warning appears.

**Private local service.** Install Node 24 and npm, then run the following commands inside this repository.

```sh
npm ci --ignore-scripts
npm run build
npm start
```

Open http://127.0.0.1:4180 on the same computer. Save the operator pass displayed on the first launch. The server stores a hash and cannot display the original again. To rotate a lost pass, stop the process and use `npm start -- --rotate-operator`. Keep the service on loopback. Use separate browser profiles or a private window for different accounts. Shared browser tabs share a session.

1. In **Access**, use **New group** to create a team or league and assign its bookings. Field and court groups follow the bookings on those spaces. Assign new bookings to any relevant teams or leagues in Access.
2. Use **Add member** to enter a unique adult display name, role and explicit memberships. Use the selected member's private pass button to generate a pass. Passes remain valid until replaced or revoked. Passes are displayed once. This service never delivers them. Sample members have no usable credentials until a pass is issued.
3. Sign in as a different test member in a separate browser profile. Use Messages to choose a group. Group comments are visible to current members, including new members who receive access later, and the park operator. Direct messages require an eligible parent or coach in that group. Visible schedules and conversations check for updates every three seconds. Conflicting saves require refresh.
4. Use Access to edit assignments or revoke access. Issuing a replacement pass, updating a member or revoking access invalidates their existing sessions. Removed members lose access to the service. A previously downloaded file or displayed information cannot be recalled. Revoking a member removes their posts and associated direct threads.

| Role | Schedule | Communication |
| --- | --- | --- |
| Operator | Facility setup, access grants, booking creation and cancellation, weather and all schedule changes | All group comments and moderation. Direct threads are excluded from the operator interface. |
| Admin | Change date, time and eligible space for assigned team or league bookings. Field-only authority requires both source and destination assignments. | Comments within assigned groups |
| Coach | Change date, time and compatible space for assigned team bookings only. League or field membership alone grants no editing rights. | Group comments and direct messages with parents and coaches in a shared group |
| Parent | Read-only bookings in explicitly assigned teams, leagues and field groups | Group comments and direct messages with parents and coaches in a shared group |

Assignment checks run on the private server for each action. Authorized moves preserve title, sport, duration, tags, recurrence and participant details. Confirming a valid time for a pending booking resolves that instance. A coach or admin cannot change operating hours, close fields, modify accounts or cancel bookings. Members may remove their own posts. Blocking prevents direct messages between two accounts but preserves group comments.

The server is a single-process review build. A local private file stores schedule data, membership and message text under the service user's home directory, in .rainout-relay-v3/private.json. The optional RELAY_PRIVATE_DIR setting selects a dedicated folder. Direct messages have application-level access control. They are readable by the machine or database administrator. There is no end-to-end encryption. Use fictional data. Do not expose this service publicly. Production operation needs hardened identity, secure transport, data retention and moderation procedures, reliable storage and a deployment review. Keep private data outside the repository. A JSON calendar backup excludes sign-ins and conversations. Replacing a park resets those accounts and conversations. Schedule Undo cannot restore them.

## Version 3 features

- **Alerts** groups changes by affected account. An approved correction creates another update. The private service supports opt-in SMS, email and browser push adapters. External delivery is off by default. The single-file preview simulates preferences. No real recipients are included.
- **U.S. weather alerts** looks up active advisories at the coordinates an operator chooses. Single-file checks are on demand. The private service can monitor a location every five minutes. Weather information never changes a booking without approval. A quiet feed cannot establish safe play.
- **Park QR** saves a scannable daily status snapshot in the preview. The service can issue a stable, revocable visitor URL with status, times and sports. Loopback links work on the host computer only.
- See the [private service guide](docs/private-service.md) for local testing, the opt-in model, optional provider configuration, multi-device prerequisites, data handling and verification. The QR encoder is qrcode-generator, distributed with its [MIT notice](app/QR-LICENSE.txt). Web Push uses the web-push Node package.

## Everyday scheduling

- **Find a time** searches for a matching space within a seven-day period. Filter by sport, indoor or outdoor space, or favorites. Use the star by a space or under Manage spaces. Select the result and save a named booking.
- **New booking** supports minute-level starts and variable durations. The day, hour and minute wheels account for turnover, field closures and matching team or staff tags. Separate tags with commas. Weekly repeats preview conflicts. A series can skip blocked dates with explicit approval. Cancellations support one occurrence or the current and later dates.
- **Requests** includes unplaced makeups and standby requests. **Visitor view** saves a standalone page with that day's booking titles, openings and notices. Visitors can prepare a request file for manual return. Open that file in Requests to check live availability on this calendar. Only operator approval creates a booking. A saved page remains a snapshot. Do not include personal information in public labels. The calendar file uses local wall times and is a one-time import.
- **Weather** takes an operator-specified time window. Outdoor spaces start selected. An interrupted activity needs a full new slot. A closure during post-game turnover leaves the finished game in place. Earliest openings, same spaces, same start times and manual hold are separate choices. Review changes, apply one plan and filter the resulting text for a particular booking. An applied plan updates the assigned accounts. In the private service, it also queues alerts for members with configured delivery consent. The algorithm scans for the earliest fitting windows in order over the event day and seven later days. This is a heuristic. External calendars, safety decisions, travel times, other parks and daylight saving changes are outside its scope.
- **Start a new park** replaces the active facility. One calendar per private service or local preview is supported. Export a backup first. Replacing a park clears undo history, permissions and conversations. Use the menu to import a prior tournament JSON backup. This converts its proposed schedule to fields in a replacement facility. Check hours, tags, sports and memberships.

## Verify the example

Choose Weather on the example park's opening date. Leave outdoor spaces and 9–11 AM selected. Five bookings move. Keeping original spaces leads to 505 minutes of total delay. Two indoor moves reduce this to 280. The 225-minute difference measures booking start changes on the example only. Apply Earliest openings, close the message and select Try roles → Riley → Alerts. The first Falcons booking now starts at 11 AM. A parent can comment or contact a teammate’s parent or coach, but only an authorized staff member can move the game. Run `npm test` to repeat the scheduler, access, routing, weather and adapter checks.

## Previous tournament planner

The original tournament tool remains in the single-file preview under Park tools. It has a separate local board and supports the original recovery example. Its share links open the earlier snapshot format. Use only the private service for access-controlled accounts.


## Try the example

Riverside Cup is a fictional ten-game tournament. Oak field has closed. Choose Original to see the before view, then Proposed to see two games recovered. The Comets cannot take the last open slot because the Blue staff tag is already assigned at noon.

1. Turn on **Allow one extra move**. Tigers vs Wolves moves to noon on Cedar. Comets vs Otters now fits at 11. Six games stay unchanged.
2. Select **Review updates** and choose Comets. Preview their read-only schedule or copy the message. No message goes out automatically.
3. To start from the unmodified lineup, select Oak, Reopen all, then Apply field changes. Choose any other closures. Undo restores recent edits within the tab.

## Scroll to reschedule a game

Select **Reschedule game**. Pick a fixture and a field. Scroll the day, hour and minute columns, tap a valid row or focus a column and use the arrow keys. A gray day or hour has no available start for that field in that period. Gray minutes are unavailable. The app explains blocked starts, disables saving them and offers **Next available**. A pending game starts with a suggested time. No change is applied until you save.

The automatic proposal works on the original day's grid. Manual starts are precise to the minute on the original date or the following 90 days. The entire slot, including any buffer, must fit by midnight. Two games may touch at their end and start. The planner checks field closures and other games on this board, including teams and shared staff across fields. It has no outside reservations, operating hours, daylight saving transitions or weather feed. Confirm those separately. Dates use venue wall time.

Selected times appear above the proposed schedule. Select one to change it or release it to automatic scheduling. Manual changes can trigger a fresh proposal for the remaining games. Closing a field removes any overlapping manual choices on that field and recalculates the proposal. Review all changes before sharing. Event date edits shift manual selections by the same number of days. Team updates and JSON backups include manual times. Use version 1.1 or newer to open these backups and snapshot links.

## Original planner data

Choose New schedule and enter a single day of up to four interchangeable fields and ten equal rounds. Set slot length to include any breaks, travel and turnover. Add games on the original grid. Consistent spelling identifies each team. Use matching comma-separated labels such as Blue for staff or resources shared across games. A lock pins a fixture to its original location. A locked fixture on a closed field goes pending. Lock played games and mark unused past slots closed before rescheduling.

Only one board is stored in this browser. Export a JSON backup before starting another event. Backups include staff tags. A team link contains a readable snapshot in its URL fragment, without staff tags. Anyone with the link can read or alter that copy. It is unencrypted and captures one point in time. Never include personal data. The app does not collect player rosters or decide when a field is safe.

## Original planner design

- app/engine.js models occupancy, time and shared resources. A bounded depth-first search tries the most constrained games first. The objective is to save the most displaced games, disturb the fewest additional games, minimize total delayed rounds, then minimize field switches. Games free of closures and manual conflicts keep their places unless the extra move is enabled. No kickoff moves earlier.
- The one-move option enumerates eligible unaffected games individually, always preserving a no-extra-move baseline. It permits at most one extra move, only when more games can be saved. A search limit of 65,000 visited nodes bounds UI work. A visible warning identifies incomplete searches. This tool does not promise an optimal solution for arbitrary schedules.
- app/ui.js renders both views and validates imported snapshots. app/index.html contains the original stadium illustration. The build embeds locally licensed fonts and a script digest in one document. The tournament mode needs no external API calls. The facility mode can check the U.S. weather service on demand. The static demo needs no sign-in.
- scripts/build.cjs runs the tests before producing the Amplify static target. The MIT license covers original software. The subsetted Barlow Condensed and DM Sans fonts retain the SIL Open Font License. Notices are in app/fonts and the generated HTML.

## Static Amplify target

[Toolkit installation and build record](docs/toolkit.md) · [CLI transcript](docs/install.txt)

The Amplify configuration builds the self-contained demonstration only. It does not run the Node service or host private account data. Review hosting and identity requirements before using any public deployment. The deployment configuration runs npm ci and npm run build, and serves only dist/index.html. Keep the private service and all its data off this target. After an approved deployment, confirm the root URL opens without sign-in and verify the example above on a fresh device.

## Build credits

The project was developed with Codex and the AWS Agent Toolkit for Amplify. The park, bookings and member names are fictional. Locally embedded fonts include their license notices.
