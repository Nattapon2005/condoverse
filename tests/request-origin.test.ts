import { test } from "node:test";
import assert from "node:assert/strict";
import { isAllowedRequestOrigin } from "../src/lib/request-origin";

test("accepts localhost and loopback IP on the same protocol and port", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
    assert.equal(isAllowedRequestOrigin(`http://${host}:3000`, "http://localhost:3000/api/account/favorites", "http://localhost:3000"), true);
    assert.equal(isAllowedRequestOrigin("http://localhost:3000", `http://${host}:3000/api/account/favorites`, `http://${host}:3000`), true);
  }
});
test("rejects other sites, ports, protocols and misleading local hostnames", () => {
  for (const origin of ["https://untrusted.invalid", "http://localhost:4000", "https://127.0.0.1:3000", "http://localhost.evil.test:3000", "http://127.0.0.2:3000", "null", "invalid", "http://localhost:3000/path", "http://user@localhost:3000"]) {
    assert.equal(isAllowedRequestOrigin(origin, "http://127.0.0.1:3000/api/account/favorites", "http://localhost:3000"), false, origin);
  }
});
test("does not allow local aliases when either configured or incoming server is remote", () => {
  assert.equal(isAllowedRequestOrigin("http://127.0.0.1:3000", "https://condo.example/api/account/favorites", "http://localhost:3000"), false);
  assert.equal(isAllowedRequestOrigin("http://127.0.0.1:3000", "http://localhost:3000/api/account/favorites", "https://condo.example"), false);
  assert.equal(isAllowedRequestOrigin("https://condo.example", "http://internal:3000/api/account/favorites", "https://condo.example"), true);
  assert.equal(isAllowedRequestOrigin("https://evil.example", "http://internal:3000/api/account/favorites", "https://condo.example"), false);
});
test("falls back to request origin without a configured URL", () => {
  assert.equal(isAllowedRequestOrigin("https://condo.example", "https://condo.example/api/account/favorites"), true);
  assert.equal(isAllowedRequestOrigin("https://evil.example", "https://condo.example/api/account/favorites"), false);
});
