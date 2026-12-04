# Google Maps Platform (D-119)

## Project and billing

One Google Cloud project per environment (`veryheard-maps-staging`, `veryheard-maps-prod`), billing account with
**budget alerts** at 50/80/100 % and quotas per API (daily caps) so a bug cannot run up cost.

## APIs enabled

Places API (New), Geocoding API, Maps JavaScript API, Maps SDK for Android, Maps SDK for iOS, Maps Static API.
Nothing else.

## Keys (one per platform and environment)

| Key | Application restriction | API restriction |
|---|---|---|
| Server (Django) | None possible on Vercel (no static IP) → keep secret, rotate quarterly | Places (New), Geocoding, Static |
| Browser (web apps) | HTTP referrers: the app domains only | Maps JavaScript, Places (New) autocomplete if used client-side |
| Android | Package name + SHA-1 of the Play signing key (and upload key for internal builds) | Maps SDK for Android |
| iOS | Bundle id | Maps SDK for iOS |

## Rules in code

Field masks on every Places request; Autocomplete session tokens; 300 ms debounce; no storage of Places content
except `place_id` (coordinates ≤ 30 days); attribution where Places content shows without a Google map;
location from devices only with a search request, rounded, never stored (D-095).

## When quota or the API fails

The integration returns `UPSTREAM_UNAVAILABLE`; clients fall back to manual address entry and our own search;
Veryheard AI says it could not look the business up and asks the customer.
