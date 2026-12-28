import { expect, test } from "bun:test";
import { previewLineAlbumPhoto } from "./linejs/albums";

const preview = (bytes: Uint8Array) => previewLineAlbumPhoto(
  { base: { moa: { getAlbums() {}, getPhotos() {}, downloadPhoto: async () => bytes } } } as never,
  { chatId: "c", albumId: "a", oid: "o" },
);

test("album preview errors tell empty apart from too large", async () => {
  await expect(preview(new Uint8Array())).rejects.toThrow("preview is empty");
  await expect(preview(new Uint8Array(11 * 1024 * 1024))).rejects.toThrow("11.0 MB");
});
