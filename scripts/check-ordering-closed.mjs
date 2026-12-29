import assert from 'node:assert/strict';

const base = new URL(process.env.LEVIEN_CHECK_BASE_URL || 'https://leviencafe.com').origin;
// Empty input cannot create an order, even if the gate is mistakenly open.
const response = await fetch(`${base}/api/orders`, {
  method: 'POST',
  headers: { Origin: base, 'Content-Type': 'application/json' },
  body: '{}',
  signal: AbortSignal.timeout(20000),
});
const data = await response.json();
assert.equal(response.status, 503, 'Online ordering must stay Closed');
assert.match(data.error || '', /online ordering is currently closed/i);
console.log('PASS: online ordering is Closed; empty order request rejected without creating an order.');
