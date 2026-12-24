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

## 3. Run setup

1. At the top of the editor, pick **setup** in the function list and click **Run**.
   Approve again if asked.
2. When it finishes, the log shows your **connect link**. It is also saved in
   the **Setup** tab of the new "Daily Desk data" Sheet in your Drive.

## 4. Connect the app

- **iPhone:** copy the connect link, open Daily Desk **from your Home Screen**,
  go to **More → Settings → Data source**, paste it and tap **Connect**. (Opening
  the link in Safari connects Safari, not the Home Screen app.)
- **Computer:** just open the connect link.

The first sync takes up to a minute. After that the script refreshes every hour
on its own, and the app pulls the latest when you open it.

## Good to know

- **To-do groups are your Google Tasks lists.** Create lists called Home, Money,
  Family, Health and Errands in Google Tasks if you want those groups.
- **Revoke access:** run `rotateKey` (old links stop working), or remove "Daily
  Desk" at <https://myaccount.google.com/permissions>.
- **Updating the script:** paste the new `Code.gs`, then **Deploy → Manage
  deployments → edit (pencil) → Version: New version → Deploy**. The URL stays
  the same, so you don't need a new connect link.
- Keep the connect link private: anyone with it can read what Daily Desk shows.
