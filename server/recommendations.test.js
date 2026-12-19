import assert from "node:assert/strict";
import test from "node:test";
import {
  createRecommendations,
  GEMINI_MODEL,
  RecommendationError,
  validateRecommendationInput,
} from "./recommendations.js";

const seedAlbum = {
  id: "seed",
  title: "Seed Record",
  artist: "Seed Artist",
  genre: "indie rock",
  vibes: ["warm"],
};

const modelPicks = [
  { title: "First Pick", artist: "Artist One", reason: "Its warm guitar sound fits your preference." },
  { title: "Second Pick", artist: "Artist Two", reason: "Its close vocal style matches what you described." },
  { title: "Third Pick", artist: "Artist Three", reason: "Its slow build offers the same emotional release." },
  { title: "Fourth Pick", artist: "Artist Four", reason: "Its intimate production matches your taste." },
  { title: "Fifth Pick", artist: "Artist Five", reason: "Its melodic approach suits the mood you enjoy." },
];

function makeInteractionResponse(recommendations = modelPicks) {
  return {
    ok: true,
    json: async () => ({
      output: [
        {
          type: "message",
          content: [
            {
              type: "text",
              text: JSON.stringify({ recommendations }),
            },
          ],
        },
      ],
    }),
  };
}

function makeMusicCatalogAlbum(title, artist) {
  return {
    id: `itunes:${title.replaceAll(" ", "-")}`,
    title,
    artist,
    genre: "Alternative",
    year: "2020",
    artworkUrl: "https://example.test/cover.jpg",
    itunesUrl: "https://music.apple.com/album/example",
  };
}

test("validates the listener explanation and album details", () => {
  assert.throws(
    () => validateRecommendationInput({ seedAlbum, reason: "ok" }),
    (error) =>
      error instanceof RecommendationError &&
      error.statusCode === 400 &&
      /at least 3 characters/.test(error.message)
  );

  assert.throws(
    () =>
      validateRecommendationInput({
        seedAlbum,
        reason: "I like the quiet production.",
        listenedAlbums: [{ title: "Missing artist" }],
      }),
    (error) =>
      error instanceof RecommendationError &&
      error.statusCode === 400 &&
      /Listened album details/.test(error.message)
  );
});

test("generates wider-catalog picks and verifies them against album and artist", async () => {
  let requestBody;
  const searchTerms = [];
  const result = await createRecommendations(
    {
      seedAlbum,
      reason: "I like the warm guitar textures and intimate vocals.",
      preference: "vibe",
      listenedAlbums: [{ title: "Already Heard", artist: "Other Artist" }],
    },
    {
      apiKey: "test-key",
      fetchImpl: async (url, options) => {
        assert.equal(url, "https://generativelanguage.googleapis.com/v1/interactions");
        assert.equal(options.headers["x-goog-api-key"], "test-key");
        requestBody = JSON.parse(options.body);
        return makeInteractionResponse();
      },
      searchAlbums: async (term) => {
        searchTerms.push(term);
        const pick = modelPicks.find(
          ({ title, artist }) => term === `${title} ${artist}`
        );
        return pick ? [makeMusicCatalogAlbum(pick.title, pick.artist)] : [];
      },
    }
  );

  assert.equal(requestBody.model, GEMINI_MODEL);
  assert.equal(JSON.parse(requestBody.input).additionalFocus, "vibe");
  assert.equal(searchTerms.length, 5);
  assert.equal(result.recommendations.length, 3);
  assert.deepEqual(
    result.recommendations.map(({ title }) => title),
    ["First Pick", "Second Pick", "Third Pick"]
  );
  assert.ok(result.recommendations.every(({ reason, artworkUrl, itunesUrl }) =>
    reason.length > 0 && artworkUrl && itunesUrl
  ));
});

test("does not display model suggestions that do not exactly match the catalog artist and title", async () => {
  await assert.rejects(
    createRecommendations(
      { seedAlbum, reason: "I like the warm guitar textures." },
      {
        apiKey: "test-key",
        fetchImpl: async () => makeInteractionResponse(),
        searchAlbums: async () => [
          makeMusicCatalogAlbum("A Different Album", "A Different Artist"),
        ],
      }
    ),
    (error) =>
      error instanceof RecommendationError &&
      error.statusCode === 502 &&
      /could not be verified/.test(error.message)
  );
});

test("excludes the seed and albums already heard before looking them up", async () => {
  const recommendations = [
    { title: seedAlbum.title, artist: seedAlbum.artist, reason: "Seed." },
    { title: "Already Heard", artist: "Other Artist", reason: "Already heard." },
    ...modelPicks.slice(0, 3),
  ];
  const searched = [];

  const result = await createRecommendations(
    {
      seedAlbum,
      reason: "I like the warm guitar textures.",
      listenedAlbums: [{ title: "Already Heard", artist: "Other Artist" }],
    },
    {
      apiKey: "test-key",
      fetchImpl: async () => makeInteractionResponse(recommendations),
      searchAlbums: async (term) => {
        searched.push(term);
        const pick = modelPicks.find(
          ({ title, artist }) => term === `${title} ${artist}`
        );
        return pick ? [makeMusicCatalogAlbum(pick.title, pick.artist)] : [];
      },
    }
  );

  assert.equal(searched.length, 3);
  assert.equal(result.recommendations.length, 3);
  assert.ok(
    result.recommendations.every(
      ({ title, artist }) =>
        !(title === seedAlbum.title && artist === seedAlbum.artist) &&
        !(title === "Already Heard" && artist === "Other Artist")
    )
  );
});

test("requires a server-side Gemini key before calling providers", async () => {
  let called = false;
  await assert.rejects(
    createRecommendations(
      { seedAlbum, reason: "I like the quiet production." },
      {
        apiKey: "",
        fetchImpl: async () => {
          called = true;
        },
        searchAlbums: async () => {
          called = true;
        },
      }
    ),
    (error) => error instanceof RecommendationError && error.statusCode === 503
  );
  assert.equal(called, false);
});
