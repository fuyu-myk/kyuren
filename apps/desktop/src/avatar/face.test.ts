import assert from "node:assert/strict";
import { test } from "node:test";
import { faceMorphs, mixFace, PLAIN } from "./face.ts";

test("a plain face moves nothing but her blink and her voice", () => {
  const morphs = faceMorphs(PLAIN, 0.5, { あ: 0.3, お: 0.2 });
  assert.equal(morphs.まばたき, 0.5);
  assert.equal(morphs.あ, 0.3);
  assert.equal(morphs.お, 0.2);
  for (const name of ["にこり", "笑い", "びっくり", "上", "キリッ", "真面目", "ウィンク"]) assert.equal(morphs[name], 0, name);
});

test("laughing or winking, her eyes are not blinked shut a second time", () => {
  const laughing = faceMorphs({ ...PLAIN, laugh: 1 }, 1, {});
  assert.equal(laughing.笑い, 1);
  assert.equal(laughing.まばたき, 0);
  assert.ok(Math.abs(faceMorphs({ ...PLAIN, wink: 0.6 }, 1, {}).まばたき! - 0.4) < 1e-9);
});

test("her mouth is as open as the wider of her face and her voice", () => {
  assert.equal(faceMorphs({ ...PLAIN, open: 0.5 }, 0, { あ: 0.3 }).あ, 0.5);
  assert.equal(faceMorphs({ ...PLAIN, open: 0.5 }, 0, { あ: 0.8 }).あ, 0.8);
});

test("letting out a breath, her brows ease and her lips purse, no less than her voice has them", () => {
  const morphs = faceMorphs({ ...PLAIN, relief: 0.8 }, 0, { う: 0.3 });
  assert.equal(morphs.困る, 0.8);
  assert.equal(morphs.う, 0.8);
  assert.equal(faceMorphs({ ...PLAIN, relief: 0.2 }, 0, { う: 0.5 }).う, 0.5);
  assert.equal(faceMorphs(PLAIN, 0, {}).困る, 0);
  assert.equal(morphs.まばたき, 0.8, "her eyes shut with it");
  assert.equal(faceMorphs({ ...PLAIN, relief: 0.4 }, 1, {}).まばたき, 1, "no less than a blink shuts them");
  assert.equal(faceMorphs({ ...PLAIN, relief: 1, laugh: 1 }, 0, {}).まばたき, 0, "not while a laugh has them shut");
});

test("how strongly she shows it scales her face, not her blink or her voice, and never past full", () => {
  const morphs = faceMorphs({ ...PLAIN, smile: 0.5, surprise: 0.8 }, 0.4, { あ: 0.2 }, 1.5);
  assert.equal(morphs.にこり, 0.75);
  assert.equal(morphs.びっくり, 1);
  assert.equal(morphs.まばたき, 0.4);
  assert.equal(morphs.あ, 0.2);
  assert.equal(faceMorphs({ ...PLAIN, smile: 1 }, 0, {}, 0).にこり, 0);
});

test("one face gives way to another a share at a time", () => {
  const half = mixFace({ ...PLAIN, smile: 1 }, { ...PLAIN, laugh: 1 }, 0.5);
  assert.deepEqual(half, { ...PLAIN, smile: 0.5, laugh: 0.5 });
});
