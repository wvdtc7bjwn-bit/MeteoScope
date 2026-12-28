import assert from 'node:assert/strict';
import config from '../vite.config.js';

let onProxyRequest;
config.server.proxy['/api'].configure({ on(event, handler) {
  if (event === 'proxyReq') onProxyRequest = handler;
} });
assert.equal(typeof onProxyRequest, 'function');

function forwardedOrigin({ origin, host = 'localhost:5173', address = '::1' }) {
  const headers = new Map();
  onProxyRequest({ setHeader: (name, value) => headers.set(name, value) }, {
    headers: { host, origin }, socket: { remoteAddress: address }
  });
  return headers.get('Origin');
}

assert.equal(forwardedOrigin({ origin: 'http://localhost:5173' }), new URL(config.server.proxy['/api'].target).origin);
assert.equal(forwardedOrigin({ origin: 'https://other.example' }), undefined);
assert.equal(forwardedOrigin({ origin: 'http://localhost:5173', address: '203.0.113.1' }), undefined);
assert.equal(forwardedOrigin({ origin: 'http://localhost:5173', host: 'example.com' }), undefined);
console.log('Local admin proxy accepts only same-origin loopback requests.');
