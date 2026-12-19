# Tajeer Plus routes the WELM app now calls

The app calls these Bearer routes under `/api/welm/*`. None of them exist on
Tajeer Plus `main` yet. Until a route is deployed the app degrades as listed
and shows no invented data. Error bodies follow the existing shape
`{ "error": string, "code"?: string }`.

| Route | Request | Response | App behaviour while missing (404) |
| --- | --- | --- | --- |
| `POST /api/welm/profile/check-uniqueness` | `{ field, value }`, `field` one of `national_id_number`, `resident_id_number`, `gcc_id_number`, `license_number`, `passport_number` | `{ isUnique: boolean, message?: string }` | No early hint under the field. `PATCH /api/welm/profile` still rejects a duplicate on save. |
| `GET /api/welm/vehicles/:id/extras` | — | `{ extras: [{ code, name, nameAr?, description?, descriptionAr?, amount, unit: "per_day" \| "per_rental" }] }` (amounts before VAT) | Extras step says the car has no extras. |
| `POST /api/welm/bookings/quote` | `{ vehicleId, startAt, endAt, extras: string[] }` (extra codes) | `{ quote: { quotedDays, quotedDailyRate, quotedExtrasTotal, quotedSubtotal, quotedVat, quotedTotal, currency } }` | Review shows the app's estimate, labelled as an estimate. |
| `GET /api/welm/vehicles/:id/branches` | — | `{ branches: [{ id, name, city, latitude?, longitude? }] }` — branches of the car's company that accept returns | "Different return location" is hidden; the car returns to its pickup branch. |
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
- Cancel rule the app mirrors: `pending`, or `approved` with no `contractId`.
  It should send the same single cancel push as the staff cancel.

## Favorites

Favorites are stored on the device per account (`AsyncStorage`). They do not
sync between phones. A `GET/PUT /api/welm/favorites` pair would let them.
