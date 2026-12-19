import assert from "node:assert/strict";
import test from "node:test";
import { listenersToTier, normalizeExternalAlbum } from "./normalizeAlbum.js";

test("normalizes numeric Last.fm listener counts", () => {
  assert.equal(listenersToTier(300_000), "high");
  assert.equal(listenersToTier(40_000), "medium");
  assert.equal(listenersToTier(500), "low");
});

test("keeps the normalized primary genre as a string", () => {
  const album = normalizeExternalAlbum({
    enrichment: {
      id: "external-1",
      title: "Some Album",
      artist: "Some Artist",
      tags: ["indie", "warm"],
      listeners: "50,000",
    },
  });

  assert.equal(album.genre, "indie");
  assert.deepEqual(album.genres, ["indie"]);
  assert.equal(album.recognitionTier, "medium");
  assert.deepEqual(album.vibes, ["warm"]);
});

test("preserves verified album art and source metadata", () => {
  const album = normalizeExternalAlbum({
    sourceAlbum: {
      id: "itunes:123",
      title: "In Rainbows",
      artist: "Radiohead",
      artworkUrl: "https://example.test/cover.jpg",
      itunesUrl: "https://music.apple.com/album/123",
      releaseDate: "2007-10-10T07:00:00Z",
      genre: "Alternative",
    },
    enrichment: { source: "lastfm" },
  });

  assert.equal(album.id, "itunes:123");
  assert.equal(album.artworkUrl, "https://example.test/cover.jpg");
  assert.equal(album.itunesUrl, "https://music.apple.com/album/123");
  assert.equal(album.year, "2007");
});
