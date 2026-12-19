import assert from "node:assert/strict";
import test from "node:test";
import {
  findExactAlbumMatch,
  mapItunesAlbum,
  MusicCatalogError,
  rankItunesAlbums,
  searchItunesAlbums,
} from "./itunes.js";

const itunesResult = {
  wrapperType: "collection",
  collectionType: "Album",
  collectionId: 123,
  collectionName: "In Rainbows",
  artistName: "Radiohead",
  primaryGenreName: "Alternative",
  releaseDate: "2007-10-10T07:00:00Z",
  trackCount: 10,
  artworkUrl100: "https://is1-ssl.mzstatic.com/image/100x100bb.jpg",
  collectionViewUrl: "https://music.apple.com/us/album/in-rainbows/123",
};

test("maps verified iTunes album metadata and requests a larger artwork size", () => {
  const album = mapItunesAlbum(itunesResult);

  assert.equal(album.id, "itunes:123");
  assert.equal(album.title, "In Rainbows");
  assert.equal(album.year, "2007");
  assert.equal(album.artworkUrl, "https://is1-ssl.mzstatic.com/image/600x600bb.jpg");
  assert.equal(mapItunesAlbum({ ...itunesResult, collectionType: "Artist" }), null);
});

test("matches album title and artist together, ignoring accents and punctuation", () => {
  const albums = [
    { title: "Smile", artist: "Peter White" },
    { title: "In Rainbows", artist: "Radiohead" },
  ];

  assert.equal(
    findExactAlbumMatch(albums, { title: "In Rainbows", artist: "Radiohead" }),
    albums[1]
  );
  assert.equal(
    findExactAlbumMatch(albums, { title: "In Rainbows", artist: "Vitamin String Quartet" }),
    undefined
  );
  assert.equal(
    findExactAlbumMatch(
      [{ title: "Debut", artist: "Björk" }],
      { title: "Debút", artist: "Bjork" }
    )?.title,
    "Debut"
  );
});

test("ranks relevant title and artist matches ahead of unrelated catalog results", () => {
  const albums = [
    { title: "OK Computer", artist: "Radiohead" },
    { title: "In Rainbows", artist: "Radiohead" },
    { title: "Vitamin String Quartet Performs Radiohead's In Rainbows", artist: "Vitamin String Quartet" },
  ];

  assert.deepEqual(
    rankItunesAlbums("Radiohead In Rainbows", albums),
    [albums[1], albums[2]]
  );
});

test("queries iTunes for album entities and returns only usable albums", async () => {
  let requestedUrl;
  const albums = await searchItunesAlbums("Radiohead In Rainbows", {
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return {
        ok: true,
        json: async () => ({
          results: [
            itunesResult,
            { ...itunesResult, wrapperType: "artist" },
            { ...itunesResult, collectionName: "Unrelated", artistName: "Someone Else" },
          ],
        }),
      };
    },
  });

  assert.equal(requestedUrl.searchParams.get("entity"), "album");
  assert.equal(albums.length, 1);
  assert.equal(albums[0].id, "itunes:123");
});

test("reports catalog service errors instead of returning empty success results", async () => {
  await assert.rejects(
    searchItunesAlbums("Radiohead", {
      fetchImpl: async () => ({ ok: false, status: 503 }),
    }),
    (error) => error instanceof MusicCatalogError && error.statusCode === 502
  );
});
