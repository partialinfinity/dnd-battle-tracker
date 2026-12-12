/* eslint-disable import/no-extraneous-dependencies */
const JSDOMEnvironment = require('jest-environment-jsdom').default;
const { Blob, File } = require('node:buffer');

class JSDOMEnvironmentExtended extends JSDOMEnvironment {
  constructor(...args) {
    super(...args);

    this.global.ReadableStream = ReadableStream;
    this.global.TextDecoder = TextDecoder;
    this.global.TextEncoder = TextEncoder;

    this.global.Blob = Blob;
    this.global.File = File;
    this.global.Headers = Headers;
    this.global.FormData = FormData;
    this.global.Request = Request;
    this.global.Response = Response;
    this.global.Request = Request;
    this.global.Response = Response;
    this.global.fetch = fetch;
    // Node's fetch rejects jsdom's AbortSignal (Node 24+), so share Node's.
    this.global.AbortController = AbortController;
    this.global.AbortSignal = AbortSignal;
    this.global.structuredClone = structuredClone;
  }
}

module.exports = JSDOMEnvironmentExtended;
