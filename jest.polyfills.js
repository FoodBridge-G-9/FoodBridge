// jsdom lacks TextEncoder / Web Crypto, which react-router and password hashing need.
const { TextEncoder, TextDecoder } = require("node:util");
const { webcrypto } = require("node:crypto");

Object.assign(globalThis, { TextEncoder, TextDecoder });
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}
