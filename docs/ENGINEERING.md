# Engineering and verification

## Frontend

The root component orchestrates UI state. REST transport is in an injectable
adapter; pure data transformations and demo state are independent of Angular
and tested using Node's test runner. Read-only result/dashboard components own
their display logic. Strict TypeScript and template checking are enabled.

Public Pages builds are explicitly browser-only demonstrations using synthetic
data. They must never contain real users, credentials or production secrets.
For full-stack verification, CI starts a disposable loopback-only Docker
Compose environment, exercises the HTTP API, and drives the real UI with
Playwright. The public demo is separately covered by browser scenarios.

## Repeatable checks

From the repository root, `bash mvnw verify` runs the Java test suite and
generates the JaCoCo report in `target/site/jacoco/index.html`.
From `frontend/`, run:

```sh
npm ci
npm run lint
npm run format:check
npm test
npm run build
npx playwright install chromium
npx playwright test
npm audit --omit=dev --audit-level=high
```

The Node coverage summary covers the pure modules included in unit tests,
not every Angular line. The Java report measures instrumented classes exercised
by Maven tests. CI archives the Java report, checks an initial bundle budget,
and runs axe automated WCAG rules on the demo landing screen. None of these
checks alone establishes full accessibility, security, or production readiness.

Before merging, require the GitHub Actions checks to pass. Browser tests against
the real API are intentionally limited to disposable test environments.

## Remaining production considerations

Production hosting, backups and recovery, threat modelling, broader security
verification, load testing, full accessibility review, and operational monitoring
are outside this portfolio release. No external SonarQube service or secret is
configured. The automated checks use local tooling and GitHub Actions.
