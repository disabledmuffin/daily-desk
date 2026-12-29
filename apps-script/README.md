# Daily Desk: connect your Google account (about 10 minutes, once)

Daily Desk's back end is a small Google Apps Script that lives in **your own
Google account**. It reads Gmail, Calendar and Google Tasks every hour and keeps
a private Sheet called "Daily Desk data" in your Drive. No other server, no new
sign-ups, free.

It never sends email: there is no sending code in `Code.gs`. Calendar events and
Gmail drafts are only made when you tap the button in the app.

## 1. Create the script

1. On a computer, go to <https://script.google.com> and click **New project**.
2. Click "Untitled project" at the top and rename it **Daily Desk**.
3. Delete everything in `Code.gs` and paste in the whole of
   [`Code.gs`](./Code.gs) from this folder (use the copy button on GitHub's
   "Raw" view). Press **Ctrl/Cmd + S** to save.
4. On the left, next to **Services**, click **+**, choose **Google Tasks API**,
   and click **Add**.

   **If the + shows nothing:** click the gear (**Project Settings**) and tick
   **Show "appsscript.json" manifest file in editor**. Back in the editor, open
   `appsscript.json`, note the `timeZone` line it already has (for example
   `"timeZone": "America/New_York",`), replace the file with
   [`appsscript.json`](./appsscript.json) from this folder, add your `timeZone`
   line back at the top, and save. This turns on the same Google Tasks API.

## 2. Deploy it as a web app

1. Click **Deploy → New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**, then click **Deploy**.
   ("Anyone" is needed because the app can't send your Google login with its
   requests. Instead every request must carry a long private key that only your
   connect link has; anything without it is refused.)
4. Click **Authorize access** and pick your account. Google shows "Google hasn't
   verified this app" because it's your own script: click **Advanced → Go to
   Daily Desk (unsafe)**, then **Allow**.

## 3. Tell the script its web app address

1. Click **Deploy → Manage deployments** and copy the **Web app URL**. It ends
   in **/exec**. (Don't use the "Test deployments" address ending in /dev: it
   only works inside the editor.)
2. Click the gear (**Project Settings**), scroll to **Script properties**, click
   **Add script property**, set **Property** to `WEB_APP_URL` and **Value** to
   the URL you copied, and click **Save script properties**.

Because this lives in Script properties, pasting a newer `Code.gs` later keeps it.

## 4. (Optional) Receipts folder

To use **Save receipt** in the Inbox, add another script property named
`RECEIPTS_FOLDER` with the folder's path from My Drive, using `/` between
folders (for example `Expenses/Receipts`). The folder must already exist.

## 5. Run setup

1. At the top of the editor, pick **setup** in the function list and click **Run**.
   Approve again if asked.
2. When it finishes, the log shows your **connect link**. It is also saved in
   the **Setup** tab of the new "Daily Desk data" Sheet in your Drive.

## 6. Connect the app

- **iPhone:** copy the connect link, open Daily Desk **from your Home Screen**,
  go to **More → Settings → Data source**, paste it and tap **Connect**. (Opening
  the link in Safari connects Safari, not the Home Screen app.)
- **Computer:** just open the connect link.

The first sync takes up to a minute. After that the script refreshes every hour
on its own, and the app pulls the latest when you open it.

## 7. (Optional) Finances from YNAB

Shows net assets (bank accounts, less credit cards, plus investment accounts),
where each month's income went, and upcoming bills. The script only reads YNAB.

1. In YNAB on the web, open **Account Settings → Developer Settings** and click
   **New Token**. Copy the token right away: YNAB shows it once. It works like a
   password for your YNAB account, so only paste it in the next step.
2. In the script, open **Project Settings → Script properties** and add
   `YNAB_TOKEN` with the token as its value. The token stays in your script and
   is never sent to the app.
3. In the editor, pick **hourlySync** and click **Run** once. Google asks you to
   approve "Connect to an external service". Then deploy a new version (see
   "Updating the script" below).

- Charts begin in January 2027 (`FINANCE_START` in `Code.gs`). Each month is kept
  in the **Finances** tab of your Sheet, so it survives a YNAB Fresh Start.
- The income chart follows your YNAB groups (Bills, Needs, Wants and any you add).
  To move a category to a different subcategory, type its name in the **Show
  under** column of your Sheet's **Money groups** tab. New categories are added
  to that tab by themselves.
- Investment accounts are YNAB tracking accounts of type **Asset**. YNAB doesn't
  follow the market, so once a month open each one, choose **Reconcile** and
  enter its value. Daily Desk reminds you.
- The script uses your most recently changed plan that isn't archived. To name
  one instead, add a `YNAB_PLAN` script property.

## Good to know

- **To-do groups are your Google Tasks lists.** Create lists called Home, Money,
  Family, Health and Errands in Google Tasks if you want those groups.
- **Revoke access:** run `rotateKey` (old links stop working), or remove "Daily
  Desk" at <https://myaccount.google.com/permissions>.
- **Updating the script:** paste the new `Code.gs`, then **Deploy → Manage
  deployments → edit (pencil) → Version: New version → Deploy**. The URL stays
  the same, so you don't need a new connect link. If the new version needs a new
  permission (Save receipt needs Google Drive, YNAB needs external connections), pick any function such as
  `hourlySync` and click **Run** once to approve it.
- Keep the connect link private: anyone with it can read what Daily Desk shows.
