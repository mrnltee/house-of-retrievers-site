import test from "node:test";
import assert from "node:assert/strict";
import { packLineup } from "./packLineup.mjs";

const middle = (d) => d.left + d.width / 2;
const PAINTED_RIGHT = ["golden", "lab", "aspin", "shih", "beagle"];

for (const phone of [false, true]) {
  test(`every ${phone ? "phone" : "computer"} line-up follows the rules`, () => {
    const seen = new Set();
    for (let i = 0; i < 500; i++) {
      const pack = packLineup({ phone });
      assert.equal(pack.length, phone ? 5 : 9);
      assert.equal(new Set(pack.map((d) => d.dog)).size, pack.length, "no dog twice");
      for (const d of pack) {
        const onLeft = phone || middle(d) < 50;
        assert.equal(PAINTED_RIGHT.includes(d.dog) !== d.flip, onLeft, `${d.dog} faces the ball`);
      }
      const aspin = pack.find((d) => d.dog === "aspin");
      if (aspin) assert.ok(Math.abs(middle(aspin) - middle(pack.find((d) => d.dog === "shih"))) < 1.5, "the Shih Tzu sits in front of the Aspin");
      assert.ok(pack.some((d) => ["golden", "lab", "choc"].includes(d.dog)), "always a retriever");
      seen.add(pack.map((d) => `${d.dog}${Math.round(d.left)}`).join());
    }
    assert.ok(seen.size > 20, "they really swap places");
  });
}
