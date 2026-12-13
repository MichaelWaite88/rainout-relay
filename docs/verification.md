# Rainout Relay 3.1 verification

December 13, 2026

## Run the checks

Use Node 24. Install with `npm ci --ignore-scripts`. Run `npm run build` and `npm run benchmark`. To export all 1,722 cases, run `node tests/benchmark.cjs --csv > scenarios.csv`. Each row gives the outdoor venues, local starting minute from midnight, closure length, affected count, placements and combined delay in both policies. Positive minutesDifference means switching venues reduced delay.

The reference day is the fictional Riverside schedule for December 12, 2026. Each scenario starts fresh. Take all seven nonempty subsets of the three outdoor spaces, 41 starts from 8 a.m. through 6 p.m. at 15-minute intervals, and six durations of 30, 60, 90, 120, 180 or 240 minutes. Run each of the four policies. Each result is checked for count, sport, operating hours, duration, closures, incompatible simultaneous assignments, unchanged unaffected bookings and delay arithmetic. The independent overlap check uses the final booking list. It does not assume the scheduler found the global optimum.

| Observed outcome | Count |
| --- | ---: |
| Closure scenarios | 1,722 |
| Plans checked | 6,888 |
| No booking affected | 368 |
| One or more bookings affected | 1,354 |
| Lower combined delay with Earliest openings than Same spaces | 1,034 |
| Equal delay among affected cases | 320 |
| Higher delay in this sample | 0 |
| Excluded due to unequal or incomplete placement | 0 |

These cases share one calendar. They are correlated, synthetic inputs. The comparisons exclude the 368 cases with no affected bookings. Delay is the sum of changes in scheduled starts, one per booking, with later dates counted in 24-hour days. It does not measure attendance, travel, safety, operator labor, delivery or adoption. The greedy algorithm can miss better arrangements on other schedules.

## Review the user journeys

Use a Python environment with `playwright`, `Pillow` and `zxing-cpp`. Run `python -m playwright install chromium webkit`. Port 4298 is the default for the local static server. Set QA_PORT to select another available port. CHROME_BIN can point to a local Chromium binary. Run the following commands from the project root after building.

```sh
python tests/journeys.py chromium 390
python tests/journeys.py chromium 1366
python tests/journeys.py webkit 390
python tests/journeys.py webkit 768
python tests/browser.py
```

The four configurations passed all 25 journeys each. WebKit used touch emulation, not physical Apple hardware. The 25 journeys cover calendar navigation, favorites, search, editing and recurrence, standby, closure and recovery, an offline calculation in a loaded page, a simulated weather alert and network failure, undo, member permissions, discussions, saved drafts, downloads, requests, backups, tournament mode, shared pages, date boundaries and conflicting tabs. WebKit checks the manual-copy fallback for tournament links. Chromium checks clipboard copying.

Separate private-service sessions verified QR decoding, role-specific updates, visitor link withdrawal, messages, draft retention, restored assignments, revocation and sign-out. No real messages were sent. Automated accessibility checks using axe-core 4.14.1 reported no violations in 56 screen checks at two widths under the chosen WCAG A/AA rules. This does not certify accessibility. Physical devices, a staffed field pilot and real provider delivery remain unverified.

## What changed

- **Try a rainout** opens the comparison without changing the calendar. The shortcut appears on the example park’s opening day before a closure. The original Weather path is still available.
- An interruption that begins after a game ends no longer rebooks that game during cleanup. Turnover still separates bookings and must fit inside operating hours.
- Undo restores canceled games to their existing teams and leagues. Access changes and park replacement clear undo history. Replacing the park still clears members and discussions.
- Refreshing a conversation keeps an unsent draft with its intended recipient. A stale calendar tab reports a conflict instead of overwriting a more recent edit.
- Keyboard users can review the scrollable changes, and narrow screens can clear incompatible filters. Transient messages allow taps to reach underlying controls.
- The date picker rejects unsupported dates. The tournament planner also respects the end of the supported calendar.

The public preview simulates roles in a single browser. Use fictional data only. The narrated video shows version 3.0, whose build ran 35 tests. Version 3.1 adds eight regressions for a total of 43.
