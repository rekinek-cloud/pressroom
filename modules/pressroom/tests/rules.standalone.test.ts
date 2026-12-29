// Numbers must come from the source; the sentence "why is this here".
import assert from "node:assert/strict";
import { test } from "node:test";
import { inventedNumbers } from "../backend/numbers.ts";

test("the same number written in another language is not invented", () => {
  assert.deepEqual(inventedNumbers("Spółka pozyskała 1,5 mld dolarów.", "The company raised $1.5 billion."), []);
  assert.deepEqual(inventedNumbers("Spółka pozyskała 1,5 mld dolarów.", "公司融资15亿美元"), []);
  assert.deepEqual(inventedNumbers("Zatrudni 10 000 osób.", "It will hire 10,000 people."), []);
  assert.deepEqual(inventedNumbers("Trzy, czyli 3 modele od 5 grudnia.", "Three models, available December 5."), []);
});

test("a number that is not in the source is caught", () => {
  assert.deepEqual(inventedNumbers("Spółka pozyskała 2 mld dolarów.", "The company raised $1.5 billion."), ["2"]);
  assert.deepEqual(inventedNumbers("Wzrost o 40%.", "Sales grew strongly."), ["40"]);
  assert.deepEqual(inventedNumbers("Kwota 15 mln zł.", "Kwota 15 mld zł."), ["15"]);
});
