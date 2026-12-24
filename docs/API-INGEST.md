# Sending Expected and Defaulters from another application

`POST /api/ingest` takes the same data as the Excel upload, as JSON. Both use the same import code.

## Switching it on

1. Make a key: `openssl rand -hex 32`
2. Set it as `INGEST_API_KEY` where this system runs (`/etc/hope-pmo.env` on our own server, the
   environment settings on Vercel or App Runner), then restart or redeploy.
3. Give the same key to the other application. Keep it on that application's **server**: never in
   a web page, a phone app or git. To replace it, change it in both places.

Until the key is set, the endpoint answers 503 and stores nothing.

## The request

```bash
curl -X POST https://YOUR-SITE/api/ingest \
  -H "Authorization: Bearer $INGEST_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "expected-today",
    "date": "2026-12-23",
    "batch": "5b0c7c0e-3f0e-4c55-9d3e-0a4f3f0f7a11",
    "rows": [
      { "REF#": "2-209-72865", "FULLNAME": "CUSTOMER NAME", "TEAM": "TEAM1",
        "DUE SUMMARY": "3/6", "PAYMENT EXPECTED": 50000, "TODAYS STATUS": "UNPAID" }
    ]
  }'
```

| Field | Meaning |
|---|---|
| `type` | `expected-today`, `expected-tomorrow`, `expected-yesterday`, `expected-initial`, `defaulters-current` or `defaulters-initial` |
| `date` | The report's date, `yyyy-mm-dd`. Defaulters take their weekday from it |
| `batch` | A new uuid for each report, version 7 if you can (it begins with the clock, and the database writes it faster). **Keep the same one for every part and every retry** |
| `rows` | Up to 2,000 rows, each an object of column name to value |
| `part`, `parts`, `totalRows` | Only for a report over 2,000 rows: this part (from 1), how many parts, and the rows in the whole report |

**Long reports:** send the parts one after another, waiting for each answer. The last part is refused
with 409 until the others are in. Send them without a break: screens can show a report that is
only partly in.

**A correction** is the whole report again with a **new** `batch`. The newest one counts.

## Columns

Required for Expected: `REF#`, `FULLNAME`, `TEAM`, `PAYMENT EXPECTED`.
Also read: `DOCKET#`, `CONTACT#`, `GUARANTOR NAME`, `GUARANTOR CONTACT`, `DISB DATE`, `DUE DATE`,
`FIRST SCHEDULE DATE`, `LAST SCHEDULE DATE`, `LAST TRANS DATE`, `DUE SUMMARY`, `N.C`,
`INITIAL INST`, `OTHER INST`, `TODAY'S PAYMENT`, `TODAYS STATUS`, `ARREAS`, `TOTAL AMOUNT`,
`BALANCE`, `BRANCH`, `ZONE`.
`TODAYS STATUS` is `PAID`, `OVERPAID`, `UNDERPAID` or `UNPAID`; the collected amount is worked out from it.

Required for Defaulters: `REF#`, `FULLNAME`, `TEAM`, `STATUS`, `ARREAS`.
Also read: `DOCKET#`, `CONTACT#`, `GUARANTOR NAME`, `GUARANTOR CONTACT`, `DISB DATE`, `EXPIRE DATE`,
`CHRONIC DATE`, `DUE DATE`, `LAST TRANS DATE`, `D.S`, `D.C`, `DAYS ELAPSED`, `INITIAL INST`,
`OTHER INST`, `PAYMENT EXP.`, `T.PAYMENT`, `BALANCE`, `BRANCH`, `ZONE`, `NEAREST LANDMARK`.

- Dates `yyyy-mm-dd`; amounts as plain numbers; `D.S` and `DUE SUMMARY` as text (`"3/6"`).
- Each `REF#` once in a report.
- A team name this system does not know **creates a new team**; `message` in the answer names it.
- **`defaulters-current` must be every defaulter in every team.** Anyone not in it comes off the
  officers' list.

## The answer

```json
{ "ok": true, "batch": "5b0c...", "part": 1, "parts": 1, "complete": true,
  "received": 1, "stored": 1, "alreadyStored": 0 }
```

`withoutTeam` counts customers with an empty `TEAM`: they are stored, but no officer sees them.
Log it, `message`, `ignoredColumns` (columns this system does not read) and `deferred` (tidying left
for the next upload) when they are there.

| Status | What to do |
|---|---|
| 200 | Done |
| 400, 413 | The data is wrong; `error` says where. Nothing in the request was stored. Fix it, do not retry as it is |
| 401 | Wrong or missing key |
| 409 | An earlier part is missing. Send it, then the last part again |
| 500, 502, 503, 504, no answer | Send the **same** request again with the **same** `batch`, after a pause. Rows already in are not stored twice |
