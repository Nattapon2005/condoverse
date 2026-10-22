import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_VISIBLE_PHOTOS, photoCardStyle, photoWindow } from "../src/components/project/gallery-motion";

test("gallery rendering stays bounded even for large albums", () => {
  for (const count of [1, 2, 6, 8, 12, 100, 10000]) {
    for (const position of [-1001, -1, 0, 1, count - 1, count, count + 1]) {
      const window = photoWindow(position, count);
      assert.equal(window.length, Math.min(count, MAX_VISIBLE_PHOTOS));
      assert.equal(new Set(window.map(card => card.index)).size, window.length);
      assert.ok(window.every(card => card.index >= 0 && card.index < count));
      assert.ok(window.some(card => card.slot === position));
    }
  }
});

test("virtualized neighbours wrap correctly in either direction", () => {
  const previous = photoWindow(-1, 12);
  const next = photoWindow(12, 12);
  assert.equal(previous.find(card => card.slot === -1)?.index, 11);
  assert.equal(next.find(card => card.slot === 12)?.index, 0);
  assert.deepEqual(photoWindow(0, 0), []);
});

test("recycled cards are invisible and cannot intercept input at the window boundary", () => {
  for (const distance of [-3.5, -3, 3, 3.5]) {
    const style = photoCardStyle(distance);
    assert.equal(style.opacity, 0);
    assert.equal(style.pointerEvents, "none");
  }
  const centre = photoCardStyle(0);
  assert.equal(centre.opacity, 1);
  assert.equal(centre.pointerEvents, "auto");
  assert.ok(Number(centre.zIndex) > Number(photoCardStyle(1).zIndex));
});

test("small categories hide recycled cards before they cross the back of the gallery", () => {
  for (const count of [2, 3, 4, 5, 6]) {
    const edge = count / 2;
    assert.equal(photoCardStyle(edge, count).opacity, 0);
    assert.equal(photoCardStyle(-edge, count).opacity, 0);
    assert.equal(photoCardStyle(0, count).opacity, 1);
  }
});
