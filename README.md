# Alias Post

Generate a different email alias for each website, such as `bookshop.k6m4t8p2qx@example.com`. Aliases and their labels are saved in your browser. Forwarding lets you receive signup messages in your normal inbox without entering your personal email on the signup form.

## Run locally

From this directory, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://localhost:8000](http://localhost:8000). Demo mode creates addresses at the reserved domain `example.com`. Those addresses can't receive email.

## Receive email

1. Enable inbound email routing on a domain you own. A dedicated alias domain keeps catch-all traffic separate from other mail.
2. Set the catch-all rule to forward to your verified inbox. Any address on that domain without its own routing rule will use the catch-all rule. [Cloudflare setup](https://developers.cloudflare.com/email-service/get-started/route-emails/) · [Catch-all rule](https://developers.cloudflare.com/email-service/configuration/email-routing-addresses/#catch-all-rule)
3. In **Mail forwarding settings**, save your routing domain. Generate an alias and send it a test message from a separate mailbox. Confirm that the message reaches your inbox before using it on a signup form.

Some websites may reject aliases or domains they don't recognize. The app generates addresses for incoming mail. Your mailbox may expose your personal address if you reply from it. Catch-all forwarding is configured at the mail provider and continues when this app is closed.
