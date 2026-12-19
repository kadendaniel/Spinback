# Spinback

Spinback recommends what to listen to next based on an album you like and what
you liked about it. Search Apple’s album catalog to choose a specific release,
then Gemini finds wider-catalog recommendations and explains each match.

**Live demo:** [spinback-album-recommender.onrender.com](https://spinback-album-recommender.onrender.com)

## Run locally

1. Install Node.js 22 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add a Gemini API key to `GEMINI_API_KEY` in `.env`. Create one in
   [Google AI Studio](https://aistudio.google.com/apikey).
5. Add a Last.fm API key to `VITE_LASTFM_API_KEY` if you want extra tags for
   selected albums. Album search, artwork, and recommendations work without it.
6. Run `npm run dev` and open the local URL printed by Vite.

The Gemini key is read by the Node server only. Keep `.env` private; it is
ignored by Git. Never add the Gemini key to `.env.example` or a `VITE_`
variable. Album search terms and generated album title/artist pairs are sent
to Apple's public iTunes Search API for matching and artwork. The optional
Last.fm key is currently used client-side for extra album tags.

## Use on a phone

1. Connect the phone and development computer to the same Wi-Fi network.
2. Run `npm run dev:lan` on the computer.
3. Find the computer's Wi-Fi IPv4 address with `ipconfig`.
4. On the phone, open `http://<computer-ip>:5173` (use Vite's printed port if
   it selected a different one).

If Windows Firewall prompts, allow Node.js on private networks. Guest Wi-Fi or
router client isolation can block devices from reaching each other. Use a
trusted private network and stop the dev server with Ctrl+C when finished.
The API remains bound to the development computer; the phone reaches it through
Vite's proxy.

## How recommendations work

1. Search for an album or artist. Results show cover art, release year, and
   artist so you can select the exact release instead of relying on an
   autocorrected text lookup.
2. The browser sends the selected seed, your explanation, optional focus, and
   already-listened album names to `POST /api/recommendations`.
3. Gemini 3.5 Flash-Lite suggests five albums from its wider music knowledge.
   The server checks each exact title-and-artist pair against Apple's US album
   catalog and returns up to three verified matches with artwork and release
   details.
4. The UI shows why each verified album might fit and adapts its layout to the
   number of matches. Suggestions that cannot be matched to a real catalog
   entry are not displayed, so a request may return fewer than three albums.
5. Albums marked as listened are sent with the next request and excluded by
   title and artist. Open the listened count to review, undo, or clear those
   exclusions. The list lasts for the current page session and resets when
   the page is reloaded.

The previous rule-based recommender is still in `src/logic/recommend.js` as a
useful comparison point. It applied fixed artist, genre, vibe, and popularity
rules. The current UI instead asks Gemini to interpret natural-language taste;
Apple's catalog verifies the resulting album identities and provides artwork.
The earlier Last.fm version is preserved at the
[`lastfm-enrichment-checkpoint` tag](https://github.com/kadendaniel/Spinback/tree/lastfm-enrichment-checkpoint).

## Model, costs, and privacy

The server uses Google's stable Gemini Interactions API with
[`gemini-3.5-flash-lite`](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite). Google currently lists this model's standard input and
output as free of charge, subject to account availability and rate limits;
those terms can change. Requests do not use Google Search grounding.

The free tier's data-use terms may allow submitted prompts and responses to be
used to improve Google's products. Avoid entering sensitive personal
information. Review the current [pricing](https://ai.google.dev/gemini-api/docs/pricing)
and [terms](https://ai.google.dev/gemini-api/docs/terms) before deployment.

## Public demo on Render

The repository includes a Render Blueprint in `render.yaml`. Connect the
GitHub repository in Render, create a Blueprint from the `main` branch, and
provide `GEMINI_API_KEY` as a secret when prompted. The key stays in Render's
environment and is never part of the repository. The optional Last.fm key is
not required for the demo.

The free web service is suitable for a portfolio demo, not production. Render
spins it down after 15 minutes without traffic; the first request after that can
take about a minute while it wakes. The app does not require a database.
Free service hours are included, but excess build-pipeline minutes or outbound
bandwidth may incur charges if a payment method is attached; otherwise Render
may suspend builds or services at the limit. Check workspace usage and billing
before deploying if you need a strict zero-cost setup.
Recommendation requests are limited to five per client IP per 15 minutes in
process memory; those limits reset when the service restarts or wakes from
idle. This is a basic hobby-demo safeguard, not production-grade abuse
protection.

## Development and checks

- `npm run dev` starts the Node API and Vite frontend.
- `npm run dev:lan` starts the same services with Vite reachable on your local
  network for phone testing.
- `npm test` runs the focused Node tests.
- `npm run lint` checks the code.
- `npm run build` creates the production frontend in `dist`.
- Set `GEMINI_API_KEY` in the host's private environment and run `npm start` to
  serve both the built frontend and API from one Node process.
- The production server binds to `0.0.0.0` by default for hosted deployments;
  local development keeps the API bound to `127.0.0.1`.
- GitHub Actions runs tests, lint, and build on every push and pull request.
