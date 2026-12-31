# Sites Worker ESM starter

Use this starter for a static microsite, click counter, or simple internal UI whose state is browser-scoped. It has no dependencies and needs no install.

Edit `worker/index.js`, then publish through the Sites hosting workflow with this starter's build and validation in `commands`.

The build copies only `worker/index.js` and `.openai/hosting.json`. Do not add standalone asset files. Embed any essential raster bytes in `worker/index.js` and serve or reference them as a data URL.

Pass these argument arrays as `commands`:

```json
[
  ["bash", "scripts/build.sh"],
  ["node", "scripts/validate-artifact.mjs"]
]
```

The deterministic build produces:

```text
dist/
├── .openai/
│   └── hosting.json
└── server/
    └── index.js
```

`dist/server/index.js` is an ES module with a default export containing `fetch(request, env, ctx)`. Edit `worker/index.js`, not the generated file under `dist/`.

## Panchami Sarees email

- Incoming mail to orders@panchamisarees.com forwards through ImprovMX to panchamisarees.hyd@gmail.com. The alias is orders only. There is no catch-all.
- GoDaddy manages the following MX records for panchamisarees.com.

| Host | Priority | Destination |
| --- | --- | --- |
| @ | 10 | mx1.improvmx.com |
| @ | 20 | mx2.improvmx.com |

- Resend handles outgoing customer emails. Keep its DNS records separate from the incoming MX records. Keep Gmail connected for admin recovery and restock processing.
- To verify forwarding, send a uniquely titled message from a different mailbox to orders@panchamisarees.com and check the business Gmail inbox and spam folder.

The live forwarding rule and DNS records are managed outside Git. Deploying this repository does not create them.
