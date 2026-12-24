import assert from "node:assert/strict";
import { test } from "node:test";
import { contactLink, contactProblem, readContact } from "./contact.ts";

test("a number or an Instagram name, however it's typed", () => {
  for (const typed of ["+234 801 234 5678", "00234 (801) 234-5678", "0801 234 5678", "2348012345678", "https://wa.me/2348012345678", "wa.me/2348012345678?text=hi"]) {
    assert.equal(readContact(typed), "+2348012345678", typed);
  }
  for (const typed of ["palmgrove.lagos", "@PalmGrove.Lagos", " https://www.instagram.com/palmgrove.lagos/?hl=en "]) {
    assert.equal(readContact(typed), "@palmgrove.lagos", typed);
  }
  assert.equal(readContact("  "), "");
  assert.equal(contactLink("+2348012345678")?.href, "https://wa.me/2348012345678");
  assert.equal(contactLink("@palmgrove.lagos")?.href, "https://www.instagram.com/palmgrove.lagos/");
});

test("a message can be written ready to send, but only on WhatsApp", () => {
  assert.equal(contactLink("+2348012345678", "Hi & hello")?.href, "https://wa.me/2348012345678?text=Hi%20%26%20hello");
  assert.equal(contactLink("@palmgrove", "Hi")?.href, "https://www.instagram.com/palmgrove/");
});

test("anything else gets a reason, and never a link", () => {
  assert.match(contactProblem(readContact("0301 234 5678")), /country code/);
  assert.match(contactProblem(readContact("+234")), /country code/);
  for (const typed of ["my shop", "javascript:alert(1)", "https://bad.example/x", "a/../../b", "x@mail.example", "@a..b", "a".repeat(31)]) {
    assert.match(contactProblem(readContact(typed)), /WhatsApp number or an Instagram name/, typed);
    assert.equal(contactLink(readContact(typed)), null);
  }
  assert.equal(contactProblem(""), "");
});
