# Deploy these files

Your branded diagnostic is a static app: three files, no server, no build step.

1. Put **index.html**, **engine.js** and **config.js** in the same folder on any static host.
2. To change the firm name, color, tagline, contact email or disclaimer, edit **config.js**.

Deploy options:
- **Netlify / Vercel / Cloudflare Pages** — drag-and-drop the folder; no code changes.
- **GitHub Pages** — commit the three files to a repo and enable Pages on the main branch.
- **Your own site / WordPress** — upload the files to a subfolder, or put them behind an iframe.

The "Email this result" button appears only when a contact email is set in config.js.
The result is generated entirely in the visitor's browser; nothing is sent to a server.
