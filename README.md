# Alias Post

Create site-specific aliases for an inbox you already own. The available domains are `gmail.com`, `hotmail.com`, `yahoo.com`, `outlook.com`, `live.com`, and `msn.com`. Alias Post runs in your browser and saves your aliases there.

## Run locally

From this directory, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://localhost:8000](http://localhost:8000).

## Receive email

- **Gmail and Microsoft**. Select the provider and enter the username from your existing mailbox. The app adds a unique plus tag, such as `yourname+bookshopk6m4t8p2@gmail.com`. Messages go to your existing inbox. The alias shows your username, and some sites reject plus addressing. [Gmail aliases](https://support.google.com/mail/answer/22370?hl=en) · [Microsoft site-specific addresses](https://support.microsoft.com/en-au/outlook/send-email-from-a-different-address-in-outlook-com#using-site-specific-email-addresses-in-outlookcom)
- **Yahoo Mail**. Use the disposable nickname from Yahoo Mail settings. Alias Post suggests a keyword and the matching disposable address. Add that keyword to **Settings → Mailboxes → Disposable email addresses** in Yahoo Mail before using the address. Availability depends on your Yahoo account and region. [Yahoo Mail disposable addresses](https://help.yahoo.com/kb/new-yahoo-mail/create-edit-delete-temporary-email-addresses-yahoo-mail-sln36718.html)
