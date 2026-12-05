# Maps and location (Google Maps Platform, D-119)

## 1. Where maps and places are used

| Use | Who | API | Stored |
|---|---|---|---|
| Branch and company address entry | Company admins (A00, A15) | Places Autocomplete (New) with session tokens, Place Details (field mask: address components, location, place id) | Address text, `place_id`, coordinates (refreshed within 30 days or dropped) |
| Business lookup during intake (D-075) | Veryheard AI `web_lookup` | Places Text Search + Place Details (name, address, phone, website, business status) | `place_id` only; phone/website shown live with source "Google Maps" and attribution; stored as a contact point only after confirmation (customer says "Yes, that's them" **and** a later independent check — claim, verification or a reply from the business) |
| Unclaimed company creation | Customer via AI | As above | Name and area the customer confirmed, `place_id` |
| "Near me" sorting in search | Customer | Device location sent with the request; distance computed server-side | Nothing (D-095) |
| Map on a company profile / branch | Customers | Maps JavaScript API (web), `google_maps_flutter`, Static Maps for small previews | — |
| Directions to a field task (technician visits) | Staff in work mode | Opens the device's maps app with a `geo:` / Apple Maps / Google Maps URL | — |

## 2. Rules

- **Location privacy** (D-095): the app asks for location permission only when the customer taps *Nearby*
  or sorts by distance, explains why in the primer, and sends a rounded location (3 decimal places,
  ~100 m) **DEFAULT** with that one request. Never stored, never logged, never sent to AI providers.
- **Terms**: follow Google Maps Platform terms — no caching of Places content beyond `place_id` (and
  coordinates up to 30 days); show "Google Maps" attribution where Places content appears without a Google
  map; no use of Places data to build a separate directory.
- **Cost control**: field masks on every request; session tokens for Autocomplete; debounce typing (300 ms);
  quotas per key and budget alerts; server-side cache of results by `place_id` for at most the session.
- **Keys**: per platform and environment with application and API restrictions (`docs/delivery/runbooks/google-maps.md`).
- **Failure**: if Places is unavailable or the quota is reached, fall back to manual address entry and to our
  own search; Veryheard AI says it could not look the business up and asks the customer.
- **Markets**: available where Google Maps Platform is available; the address form follows the market's
  format (`app.market_settings`).
