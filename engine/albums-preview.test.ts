import { expect, test } from "bun:test";
import { listLineAlbumPhotos, previewLineAlbumPhoto } from "./linejs/albums";

const preview = (bytes: Uint8Array) => previewLineAlbumPhoto(
  { base: { moa: { getAlbums() {}, getPhotos() {}, downloadPhoto: async () => bytes } } } as never,
  { chatId: "c", albumId: "a", oid: "o" },
);

test("album preview errors tell empty apart from too large", async () => {
  await expect(preview(new Uint8Array())).rejects.toThrow("preview is empty");
  await expect(preview(new Uint8Array(11 * 1024 * 1024))).rejects.toThrow("11.0 MB");
});

test("an empty album/a download falls back to the photo's own storage location", async () => {
  const urls: string[] = [];
  let body = new Uint8Array([0xff, 0xd8, 0xff, 0]);
  const client = { base: {
    endpoint: "host",
    config: { timeout: 1000 },
    request: { getHeader: () => ({}) },
    fetch: async (url: string) => { urls.push(url); return new Response(body); },
    moa: {
      getAlbums() {},
      getPhotos: async () => ({ result: { photos: [{ oid: "other", resourceType: "IMAGE", obsResourceId: { svc: "talk", sid: "m" } }] } }),
      downloadPhoto: async () => new Uint8Array(),
      getAlbumChannelToken: async () => "token",
    },
  } } as never;
  await listLineAlbumPhotos(client, { chatId: "c", albumId: "a" });
  const open = () => previewLineAlbumPhoto(client, { chatId: "c", albumId: "a", oid: "other" });
  expect((await open()).bytes).toBe(4);
  expect(urls).toEqual(["https://host/oa/r/talk/m/other"]);
  body = new Uint8Array();
  await expect(open()).rejects.toThrow("preview is empty (talk/m, IMAGE)");
});
