# Pulling Expected and Defaulters from Hope every 30 minutes

`jobs/hope-pull.mjs` reads two feeds in Hope and hands the rows to `POST /api/ingest`
(`docs/API-INGEST.md`), the same code as the Upload page. Times are Tanzania's.

| When | What |
|---|---|
| 06:00, once a day | Expected Initial, Defaulters Initial |
| 06:00 to 20:00, every 30 minutes | Expected Today, Defaulters Current |
| 20:00 | Expected Tomorrow |

If the 06:00 run fails, the next one before 10:00 takes the Initial reports. After 10:00 they are no longer
taken, because they would hide the morning's recovery; upload them by Excel.

## Setting it up on our own server

Hope must be running the version with `/pmo/expected` and `/pmo/defaulters`, with its `PMO_API_KEY` set.

1. In `/etc/hope-pmo.env` add `INGEST_API_KEY` (make it with `openssl rand -hex 32`) and restart the site.
2. Create `/etc/hope-pull.env`, owned by root, mode `600`:
   ```
   HOPE_FEED_URL=https://<Hope's API address>
   HOPE_FEED_KEY=<Hope's PMO_API_KEY>
   PMO_URL=http://127.0.0.1:8080
   INGEST_API_KEY=<the key from step 1>
   ```
   `PMO_URL` decides which site is fed. The two sites are two books (`docs/DEPLOY.md` section 7).
3. Install and try it once:
   ```bash
   sudo cp /srv/hope-pmo/jobs/hope-pull.{service,timer} /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl start hope-pull && journalctl -u hope-pull -n 30
   ```
4. Compare the totals with Hope's own Excel, then: `sudo systemctl enable --now hope-pull.timer`

## Living with it

- **After the timer file changes**, a deploy does not install it. Copy it by hand and restart the timer:
  `sudo cp /srv/hope-pmo/jobs/hope-pull.timer /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl restart hope-pull.timer`
- **Before phones use the site this feeds:** every pull moves `DATA_VERSION`, so each phone asks for its figures
  again, up to 29 times a day. Measure that first (CLAUDE.md section 1), or go back to every two hours.

- **Did it work?** The Upload page says when each report last came, and says so when one is late.
  `journalctl -u hope-pull` has the reason.
- **Uploading by Excel instead:** first `sudo systemctl stop hope-pull.timer`, or the next pull
  replaces the file. Afterwards `sudo systemctl start hope-pull.timer`.
- **"HELD":** Defaulters fell by more than 30% since the last pull, so it was not sent. Check Hope. If it
  is right, run the command below.
  ```bash
  sudo systemd-run --pty -p User=deploy -p WorkingDirectory=/srv/hope-pmo -p EnvironmentFile=/etc/hope-pull.env \
    -p StateDirectory=hope-pull node jobs/hope-pull.mjs --only defaulters-current --accept-drop
  ```
- **Nobody is messaged when a pull fails.** The Upload page and the journal are where it shows.
