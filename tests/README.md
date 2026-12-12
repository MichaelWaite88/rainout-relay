# Scheduling and access tests

Run `npm test` from the repository root after installing dependencies.

- [Facility calendar](park.test.cjs) checks minute-level availability, turnover, weekly repeats and weather recovery.
- [Tournament planner](engine.test.cjs) compares small tournament plans with exhaustive searches.
- [Permissions](access.test.cjs) covers team assignments, schedule changes and messages.
- [Notifications](live.test.cjs) checks alert routing, weather data and simulated delivery.
