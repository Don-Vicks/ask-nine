import assert from "node:assert/strict";
import { test } from "node:test";
import { MADE_UP } from "./example.ts";
import type { Terms } from "./market.ts";
import { stockPhoto } from "./photos.ts";
import { picture, SHARE } from "./share.ts";

const terms = (part: Partial<Terms> = {}) => ({ item: "Ankara two-piece", shop: "Temi’s", answer_secs: 86_400n, ...part }) as Terms;
const ours = terms({ shop: MADE_UP[1] });

test("a shop's own photo comes first, even on one of our examples", () => {
  const url = "/api/preorders/7/photo?ab12";
  assert.deepEqual(picture(7n, terms(), { photo: "ab12" }), { images: [{ url, alt: "Ankara two-piece" }], example: false });
  assert.deepEqual(picture(7n, ours, { photo: "ab12" }).images[0].url, url);
});

test("our own examples and practice show the photo their page shows, and say it's an example", () => {
  for (const t of [...MADE_UP.map((shop) => terms({ shop })), terms({ answer_secs: 90n })]) {
    const { images, example } = picture(7n, t, { photo: null });
    assert.equal(images[0].url, stockPhoto(t.item, 1200));
    assert.match(images[0].alt, /an example photo$/);
    assert.equal(example, true);
  }
});

test("a real shop never gets one of our photos, and neither does an item we have none for", () => {
  assert.deepEqual(picture(7n, terms(), { photo: null }), { images: SHARE, example: false });
  assert.deepEqual(picture(7n, { ...ours, item: "Clay pot" }, { photo: null }).images, SHARE);
});

test("if we couldn't find out whether the shop added a photo, it's the usual card", () => {
  assert.deepEqual(picture(7n, ours, null), { images: SHARE, example: false });
  // Nobody can add one to a practice preorder, so there's nothing to find out.
  assert.equal(picture(7n, terms({ answer_secs: 90n }), null).example, true);
});
