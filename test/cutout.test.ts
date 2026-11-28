import test from "node:test";
import assert from "node:assert/strict";
import { shouldPublishCutout } from "../src/marketplace_cutout.ts";

test("a listing can move to buyer handoff only as a PNG cutout", () => {
  assert.equal(shouldPublishCutout("png"), true);
  assert.equal(shouldPublishCutout("jpg"), false);
});
