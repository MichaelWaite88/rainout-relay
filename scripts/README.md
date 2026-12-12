# Build and preview

From the repository root, use Node 24 and run `npm ci --ignore-scripts`.

- `npm run build` runs the tests and generates `dist/index.html`.
- `npm run preview` serves the static demo locally.
- `npm start` runs the private review service. Stop the static preview first.

Keep the private service local. See the [service guide](../docs/private-service.md) before testing notifications.
