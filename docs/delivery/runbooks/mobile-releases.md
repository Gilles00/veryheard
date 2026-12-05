# Mobile releases (Flutter)

## Flavours

| Flavour | Bundle / application id | Backend | Distribution |
|---|---|---|---|
| `dev` | `com.veryheard.app.dev` | dev project + local API | Simulators, developer devices |
| `staging` | `com.veryheard.app.staging` | staging | TestFlight, Play internal testing |
| `prod` | `com.veryheard.app` | production | App Store, Google Play |

Confirm ids before the first store upload (D-062); they cannot change afterwards.

## Signing and secrets (GitHub Environment `mobile-release`)

Android upload keystore + passwords; Play service account JSON; App Store Connect API key (issuer id, key id,
`.p8`); iOS distribution certificate and provisioning profiles (or automatic signing with the API key). Never in
the repository.

## Release steps

1. Version: `pubspec.yaml` `version: <semver>+<build>`; build numbers only increase.
2. `mobile-release.yml` with `flavor=staging` → TestFlight and Play internal; smoke test on one iPhone and one Android.
3. Store listings (first release): privacy nutrition labels (App Store) and Data safety (Play) matching
   `docs/features/privacy-and-data-rights/README.md`; account-deletion URL `veryheard.com/account/delete`; age
   rating; screenshots; review notes with a test account; no prices or purchase links (D-132).
4. `flavor=prod` → production tracks with staged rollout (Play 10 % → 50 % → 100 %; App Store phased release).
5. After both stores show the new version as live, raise `app_config.min_app_version_<platform>` only if needed
   (D-060).

## Required behaviours checked before each release

Sign in with Apple present and not less prominent than other buttons (D-094); in-app account deletion; push
permission primer; work-mode cache wipe; deep links (Universal Links / App Links) verified; obfuscation and Sentry
symbols uploaded; TalkBack/VoiceOver pass.
