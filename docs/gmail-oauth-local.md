# Gmail OAuth in the local DSH Desktop checkout

1. In Google Cloud, enable the Gmail API, configure the OAuth consent screen, and create an OAuth client of type **Desktop app**. If the audience is **External** and the project is in **Testing**, add the Gmail account as a test user. Download the Desktop client's JSON, not a Web client JSON.
2. In the standard DSH Desktop profile on macOS, install the downloaded file locally with private permissions (replace the source filename):

   ```sh
   install -m 600 "$HOME/Downloads/client_secret_REPLACE_ME.json" "$HOME/.dsh/bot/gmail-oauth-client.json"
   ```

   The destination is `gmail-oauth-client.json` in the active DS Bot data directory. A complete `DS_BOT_GOOGLE_OAUTH_CLIENT_ID` / `DS_BOT_GOOGLE_OAUTH_CLIENT_SECRET` pair, if set for the host, takes precedence. Do not copy the JSON into a workspace or repository or send it in chat.
3. Restart DSH Desktop to load the updated host code, then open **Settings → Connection → Connectors → Mail** and choose **Sign in with Google**. Complete Google's consent in a browser on the same Mac. The callback listens only on `127.0.0.1`; there is no public port or router configuration.
4. Check that the mailbox appears in the connector. The success page is shown only after the Gmail profile has been read over HTTPS and the account has been saved. A successful Google consent screen alone is not enough. The connector requests `gmail.modify`; this is not read-only access.
