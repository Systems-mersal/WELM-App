# Tajeer Plus routes the WELM app now calls

The app calls these Bearer routes under `/api/welm/*`. They are on Tajeer
Plus `dev` but not yet on `main`. Until a route is deployed the app degrades
as listed and shows no invented data. Error bodies follow the existing shape
`{ "error": string, "code"?: string }`.

| Route | Request | Response | App behaviour while missing (404) |
| --- | --- | --- | --- |
| `POST /api/welm/profile/check-uniqueness` | `{ field, value }`, `field` one of `national_id_number`, `resident_id_number`, `gcc_id_number`, `license_number`, `passport_number` | `{ isUnique: boolean, message?: string }` | No early hint under the field. `PATCH /api/welm/profile` still rejects a duplicate on save. |
| `GET /api/welm/vehicles/:id/extras` | — | `{ extras: [{ code, name, nameAr?, description?, descriptionAr?, amount, unit: "per_day" \| "per_rental" }] }` (amounts before VAT) | Extras step says the car has no extras. |
| `POST /api/welm/bookings/quote` | `{ vehicleId, startAt, endAt, extras: string[] }` (extra codes) | `{ quote: { quotedDays, quotedDailyRate, quotedExtrasTotal, quotedSubtotal, quotedVat, quotedTotal, currency } }` | Review shows the app's estimate, labelled as an estimate. |
| `GET /api/welm/vehicles/:id/branches` | — | `{ branches: [{ id, name, city, latitude?, longitude? }] }` — branches of the car's company that accept returns | "Different return location" is hidden; the car returns to its pickup branch. |
| `GET /api/welm/vehicles/:id/delivery-area` | — | `{ branchId, deliveryArea }`, `deliveryArea` a GeoJSON `Polygon` / `MultiPolygon` ([longitude, latitude]) or `null` when the branch does not deliver. Tajeer Plus branch `feat/welm-branch-delivery-area`. | "Deliver the car to me" is hidden; the customer collects the car at the branch. |
| `POST /api/welm/bookings/:id/cancel` | — | `{ booking }` | Cancel button explains that the customer must contact the rental company. |
| `GET /api/welm/profile/documents` | — | `{ documents: [{ type: "driving_license" \| "national_id" \| "passport", number, expiryDate, status: "verified" \| "pending" \| "rejected" \| "unverified", uploadedAt, fileUrl }] }` | Documents shows the ID and license saved on the device at sign-up, marked "On file". |
| `POST /api/welm/profile/documents` | multipart `type`, `file` (image) | `{ document }` | Upload reports that it is not available yet. |
| `POST /api/welm/auth/password/change` | `{ currentPassword, newPassword }` | `200`. Codes: `invalid_current_password`, `password_too_short`, `no_password` | Screen points the customer to "Forgot password". |
| `DELETE /api/welm/auth/account` | — | `200`. Code `active_booking` when a rental is running | Delete account reports that it is not available yet. **App Store review needs this route live.** |

## Changes to existing routes

- `POST /api/welm/bookings` now also receives `pickupBranchId` and
  `returnBranchId`, and each extra as `{ code, name, amount }`. The server
  should price extras from its own catalog by `code` and ignore the client
  `amount` (today it sums the client amounts).
- `POST /api/welm/bookings` also receives `withoutDeposit: boolean` (the
  customer's choice on the review step, `false` when the switch is off).
  Tajeer Plus branch `feat/welm-booking-without-deposit` stores it in
  `booking_requests.without_deposit` (needs its migration), returns it as
  `withoutDeposit`, shows it on the staff request page, and copies it to the
  Draft contract's `tajeer_metadata.without_deposit`. The Draft itself is
  always created with `deposit: 0` (Phase 1). Until that branch is deployed
  the server ignores the field and the "No deposit" label does not show.
- `GET /api/welm/vehicles` no longer gets `radiusKm` from the app. Each
  branch has a fixed `welm_radius_km` set in Tajeer Plus, and the server keeps
  only cars whose branch reaches the customer's `latitude` / `longitude`. Each
  car's `branch.radiusKm` is shown as a circle on the Home map (Tajeer Plus
  branch `feat/welm-branch-radius`). Until it is deployed the server uses its
  old default radius and no circle is drawn.
- `POST /api/welm/bookings` also receives `deliveryLocation:
  { latitude, longitude, address? }` when the customer asked for delivery.
  The app only lets the customer confirm a point inside the branch's area;
  the server checks again and answers 400 `delivery_outside_area` or
  `delivery_not_available`, which the review step explains. Bookings come
  back with `deliveryLocation`, shown on the request card.
- `dailyRate` / `monthlyRate` of a car are the WELM price set in Tajeer Plus
  (the car's own price, then its WELM price group, then its normal rental
  rate), and the quote and the booking use the same price. A car the company
  hides from WELM is left out of the list and answers 404 on its detail
  (Tajeer Plus branch `feat/welm-price-per-car-or-group`). No change in the
  app.
- A `deliveryLocation` that is not a `{ latitude, longitude }` point answers
  400 `invalid_delivery_location`.
- Cancel rule the app mirrors: `pending`, or `approved` with no `contractId`.
  It should send the same single cancel push as the staff cancel.

## Favorites

Favorites are stored on the device per account (`AsyncStorage`). They do not
sync between phones. A `GET/PUT /api/welm/favorites` pair would let them.
