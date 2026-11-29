# Harbor & Key Properties (demo site)

**Live demo:** https://devsmarak972.github.io/realestate-demo-site/

![Desktop view](docs/desktop.png)

<img src="docs/mobile.png" alt="Mobile view" width="260">


A demo website for a fictional Dubai real estate agency. Built by Smarak Kanjilal to show small business owners what a site with lead capture and an automated assistant looks like.

The agency, its address, its phone number and all listings are made up. Every image is a generated illustration. No stock photos, no real brands.

## What it shows a business owner

- Visitors can find a home in a few taps on a phone: search by area, buy or rent, and budget.
- Every enquiry becomes a lead with name, number, property and preferred time. Nothing gets lost in a WhatsApp chat.
- Leads can go straight into your own tools (CRM, Google Sheet, WhatsApp alert) through an n8n webhook.
- An automated assistant answers the common questions from your own listings, at any hour. It always says it is automated.
- No monthly platform fee. It is a static site that runs free on GitHub Pages.

## Features

- Hero search (area, buy or rent, budget) that filters the listings
- 12 fictional listings in `data/listings.json` with filters (bedrooms, type), sorting and a detail view
- Mortgage calculator in AED using the standard amortization formula, with the 4% Land Department fee
- "Book a viewing" form with validation. Leads are saved in the browser and shown at `/admin.html`
- Optional webhook: each lead is also POSTed as JSON to a URL you choose
- Floating WhatsApp button with a prefilled message (placeholder number)
- Listings assistant: scripted and deterministic. Understands things like "2 bed in Marina under 2.5m", "studio to rent under 80k", "book a viewing", "are you a person". Optional hook to an AI model, off by default
- Plain HTML, CSS and JavaScript. No framework, no build step
- Semantic HTML, labelled fields, keyboard support, visible focus, reduced motion support, mobile first

## Run it locally

```
cd realestate-demo-site
python3 -m http.server 8000
```

Open http://localhost:8000. Opening `index.html` as a file will not load the listings, because browsers block `fetch` on `file://`.

The leads inbox is at http://localhost:8000/admin.html. It is not linked from the site.

Tests for the calculator, filters and assistant parser:

```
node tests/lib.test.js
```

## Connect the form to n8n

1. In n8n, create a workflow that starts with a **Webhook** node. Method `POST`, path for example `viewing-request`.
2. In the Webhook node options, set **Allowed Origins (CORS)** to your site address, for example `https://yourname.github.io`. Without this the browser blocks the request.
3. Add the next steps you want: append to Google Sheets, create a HubSpot contact, send yourself a WhatsApp or Telegram message.
4. Activate the workflow and copy the production URL.
5. Put the URL in `js/config.js` as `webhookUrl`, or paste it in the Webhook field on `/admin.html` (that setting is saved only in your browser, handy for testing). Use "Send test lead" to check it.

Each lead arrives as JSON:

```json
{
  "id": "Lmabc123", "createdAt": "2026-11-29T10:15:00.000Z", "source": "website-form",
  "listingId": "HK-101", "listingTitle": "Two bed on the 24th floor with a full marina view",
  "name": "Sara Ahmed", "phone": "+971 50 123 4567", "email": "",
  "date": "2026-12-02", "time": "Evening, 4pm to 7pm", "notes": "", "status": "new"
}
```

The lead is always saved locally first, so a failed webhook call does not lose it.

## Optional AI for the assistant

The scripted assistant needs no API. To let an AI model answer questions the script does not understand, set `ai` in `js/config.js`:

```js
ai: { enabled: true, endpoint: 'https://your-proxy.example.com/v1/chat/completions', model: 'your-model', apiKey: '' }
```

Any OpenAI-compatible chat completions endpoint works. Do not put a secret API key in this file on a public site, anyone can read it. Point `endpoint` at a small proxy you control (an n8n workflow with a Webhook node and an HTTP Request node is enough) that adds the key on the server. The system prompt tells the model it is automated and must never claim to be human, and the widget replaces any reply that says otherwise.

## Change the details

- WhatsApp number and message: `js/config.js`. The current number, 971500000000, is a placeholder.
- Listings: edit `data/listings.json`. `hue` sets the colour of the generated illustration.
- Colours and fonts: the variables at the top of `css/style.css`.

## Deploy on GitHub Pages

1. Create a new repository on GitHub and push this folder to it.
2. In the repository, open Settings, then Pages.
3. Under Source pick "Deploy from a branch", choose `main` and `/ (root)`, then Save.
4. The site appears at `https://<your-user>.github.io/<repo-name>/` after a minute or two.

All paths are relative, so it works from a subfolder. The `.nojekyll` file tells Pages to serve the files as they are.

## Limits

- Leads in the demo live in one browser's localStorage. Another device will not see them, and clearing site data deletes them. Use the webhook for anything real.
- `/admin.html` has no login. It is hidden, not protected. A real inbox belongs in a CRM or behind authentication.
- The assistant matches patterns. It handles listing searches and booking well, and says so when it does not understand something else.
- The mortgage figure is an estimate. It leaves out bank fees, insurance and agency commission.
- Fonts load from Google Fonts. Without them the site falls back to system fonts.

## License

MIT. See `LICENSE`.

## About the author

I'm Smarak Kanjilal, an ML and CUDA engineer (M.Tech CSE, IIT Kharagpur, former Applied Scientist intern at Amazon). I build GPU kernels, LLM systems and AI automation for clients, and this repo is one of my public demos.

- Freelancer: https://www.freelancer.com/u/smarakkanjilal
- Fiverr: https://www.fiverr.com/smarakkanjilal
- LinkedIn: https://www.linkedin.com/in/smarak-kanjilal-105474222/
- GitHub: https://github.com/devSmarak972
