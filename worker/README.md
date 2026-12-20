# Desk Docket sync Worker

A tiny Cloudflare Worker + KV store that lets the Desk Docket site send today's task list to your phone widget.

- `PUT /push` is the site writing. It needs `Authorization: Bearer <WRITE_TOKEN>`.
- `GET /today` is the widget reading. It is public and read-only, and returns only today's task names, tags and ticks. Anyone who knows your Worker address can read that list, so keep sensitive things out of today's tasks.
- `POST /tick` is the widget ticking a task off. It needs a tick code that `/today` hands out with each of today's tasks: the code works for that one task, can only tick or untick it, and runs out after 24 hours. It is signed with `WRITE_TOKEN`, which never leaves the Worker.
- `GET /ticks` is the site collecting widget ticks. It needs the bearer token. The site applies ticks and unticks, then acknowledges them on its next push.
- Nothing is logged or kept beyond the current task list. The free KV tier allows about 1,000 writes a day, and the Worker skips writes when nothing changed.

## Deploy (dashboard, no command line needed)

1. Sign up at <https://dash.cloudflare.com> (free).
2. **Storage & databases > KV > Create a namespace**, name it `desk-docket`.
3. **Workers & Pages > Create > Hello World**, name it `desk-docket-sync`, Deploy, then **Edit code**, replace everything with `index.js` from this folder, and Deploy.
4. Worker **Settings > Bindings > Add > KV namespace**: variable name `DOCKET`, pick the namespace.
5. Worker **Settings > Variables and secrets > Add**, type **Secret**, for `WRITE_TOKEN`. Generate it on your own machine and keep it out of chats, screenshots and git:

   ```bash
   openssl rand -hex 24
   ```

6. In Desk Docket: **Settings > Phone widget sync**, paste your `https://desk-docket-sync.<you>.workers.dev` address and the `WRITE_TOKEN`, then **Save & Sync**.

The write token is stored only in your browser's localStorage and is left out of Export Backup.

## Rotating

Change `WRITE_TOKEN` in the Worker settings at any time. The old token stops working immediately, then update it in the site's Settings.
