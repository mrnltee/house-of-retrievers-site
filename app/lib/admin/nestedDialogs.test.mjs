import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// React hands a dialog's close and cancel events to every dialog around it, and a file picker's cancel bubbles too.
// The send and Add brand windows hold other dialogs, so they may only act on their own events.
for (const name of ["SendLetterModal", "AddBrandModal"]) {
  test(`${name} stays open when a dialog inside it closes`, () => {
    const source = readFileSync(new URL(`../../admin/(app)/${name}.jsx`, import.meta.url), "utf8");
    const tag = source.match(/<dialog[^\n]*/)[0];
    for (const event of ["onCancel", "onClose"]) {
      const handler = tag.slice(tag.indexOf(`${event}={`)).split(" on")[0];
      assert.match(handler, /e\.target [!=]== e\.currentTarget/, `${event} must ignore other dialogs`);
    }
  });
}
