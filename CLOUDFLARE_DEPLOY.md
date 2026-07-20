# Free Cloudflare deployment

This Worker uses a Cloudflare KV namespace to keep DIY dishes and orders shared across every visitor.

1. In Cloudflare, open **Workers & Pages** → **KV** → **Create namespace** and name it `mori-table-data`.
2. In Cloudflare, open **Workers & Pages** → **Create application** → **Workers** → **Import a repository**.
3. Select `yushaoaurorasc/mori-table`, set the build command to `node scripts/build-cloudflare-worker.js`, and deploy.
4. In the Worker's **Settings** → **Variables and Secrets** → **Bindings**, add a KV binding named `MORI_DATA` and select `mori-table-data`.
5. Redeploy. Cloudflare will show a permanent `*.workers.dev` address.

Cloudflare KV is eventually consistent. It is well suited to this small shared menu; simultaneous edits can take a few seconds to appear to another visitor.
