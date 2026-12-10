# Alias Post

Generate a Gmail plus alias without entering your own email. Alias Post reads verification emails from a dedicated Gmail account and shows them in a private browser inbox.

## Run and test locally

Use Node.js 24 and run:

```sh
npm ci
npm test
npm run dev
```

Open [http://127.0.0.1:8001](http://127.0.0.1:8001). Tests simulate Gmail and verify that a browser can read only the messages delivered to its own alias.

## Connect the dedicated Gmail account

1. Sign in to a Gmail account reserved for Alias Post. Enable the Gmail API in a Google Cloud project and configure its OAuth consent screen.
2. Create a web OAuth client with `https://developers.google.com/oauthplayground` as an authorized redirect URI. In [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/), select **Use your own OAuth credentials**, enter the client credentials, and authorize `https://www.googleapis.com/auth/gmail.readonly` while signed in as the dedicated Gmail account. Exchange the authorization code and keep the refresh token. [Google OAuth setup](https://developers.google.com/workspace/gmail/api/auth/web-server)
3. Set these server-side variables in [Vercel project settings](https://vercel.com/uttam-chaudharys-projects/alias/settings/environment-variables). For local development, use a gitignored `.env.local` file following `.env.example`.

   | Variable | Value |
   | --- | --- |
   | `GMAIL_INBOX_ADDRESS` | Full dedicated Gmail address |
   | `GMAIL_CLIENT_ID` | Google OAuth client ID |
   | `GMAIL_CLIENT_SECRET` | Google OAuth client secret |
   | `GMAIL_REFRESH_TOKEN` | Refresh token issued to the dedicated account |
   | `INBOX_SESSION_SECRET` | Random signing secret, generated with `openssl rand -hex 32` |

4. Redeploy. Generate an address and send a test verification email to it from a separate inbox. Open the app in a second browser profile to confirm the message is visible only in the profile that generated the address.

Google classifies `gmail.readonly` as a restricted OAuth scope. Confirm Google's verification and security requirements for the intended release before enabling Gmail in production. [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)

## Inbox behavior

An inbox lasts 24 hours and is linked to the browser that generated it. The app displays up to 10 recent messages as text and polls every 12 seconds for five minutes while the tab is visible. **Refresh inbox** checks immediately and resumes automatic checks. Messages remain in the dedicated Gmail mailbox after browser access expires. The Gmail account operator can read mail delivered there. Some sites reject addresses with a plus tag.

The [original provider alias tool](https://alias-taupe.vercel.app/provider-aliases.html) is still available for an inbox you already own.
