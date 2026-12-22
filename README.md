# ServePlus Capital

Website for servepluscapital.com, a commercial mortgage brokerage.

Static pages (`index.html`, `privacy.html`) plus a small Cloudflare Worker, `src/worker.js`, that emails contact form submissions. Pushing to `main` deploys the site.

The form sends to the address in the Worker's `LEAD_TO` secret, which must be a verified destination address in Cloudflare Email Routing.

Photos: Gautam Krishnan, Phil Desforges, Claus Pescha and Bernd Dittrich on Unsplash (Unsplash License).
