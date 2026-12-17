'use strict';

// The registration page, with fake AWS clients: `node --test` in stack/ runs it offline.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const reg = require('../registration.js');

const SOURCE_PATH = path.join(__dirname, '..', 'registration.js');
const TOKEN = 'registration-token-' + 'x'.repeat(40);
const FORM_TOKEN = 'F'.repeat(43);
const ACCOUNT = '111122223333';
const LICENSE = 'arn:aws:license-manager::123456789012:license:l-0123456789abcdef0';
const AGREEMENT = 'agmt-0123456789abcdefghij';
const PRODUCT = 'prodcode0123456789example';
const NOW = '2026-12-17T01:00:00.000Z';

const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

function makeDeps(overrides = {}) {
  const calls = { resolve: [], notify: [], log: [], record: [], save: [] };
  const deps = {
    config: { productCode: PRODUCT },
    now: () => new Date(NOW),
    newFormToken: () => FORM_TOKEN,
    log: (entry) => calls.log.push(entry),
    resolveCustomer: async (token) => {
      calls.resolve.push(token);
      return { CustomerAWSAccountId: ACCOUNT, LicenseArn: LICENSE, ProductCode: PRODUCT, Metadata: { AgreementId: AGREEMENT } };
    },
    notify: async (subject, message) => {
      calls.notify.push({ subject, message });
    },
    store: {
      recordRegistration: async (r) => {
        calls.record.push(r);
        return { outcome: 'new' };
      },
      saveDetails: async (d) => {
        calls.save.push(d);
        return { saved: true, record: { licenseArn: LICENSE, agreementId: AGREEMENT } };
      },
    },
  };
  const merged = Object.assign(deps, overrides);
  return { handler: reg.createHandler(merged), calls };
}

// The shape a Lambda function URL hands the function (payload format 2.0).
function request(method, fields, opts = {}) {
  const event = { rawPath: opts.path || '/', requestContext: { http: { method } } };
  if (fields) {
    const text = typeof fields === 'string' ? fields : new URLSearchParams(fields).toString();
    const base64 = opts.base64 !== false;
    event.isBase64Encoded = base64;
    event.body = base64 ? Buffer.from(text, 'utf8').toString('base64') : text;
  }
  return event;
}

const registrationFields = (extra = {}) => Object.assign({ 'x-amzn-marketplace-token': TOKEN }, extra);
const detailsFields = (extra = {}) => Object.assign({
  account: ACCOUNT,
  form_token: FORM_TOKEN,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  company: 'Analytical Engines Ltd',
  use_case: 'Benchmark stopped trials in our indication',
}, extra);

function namedError(name) {
  const err = new Error(name + ' (test)');
  err.name = name;
  return err;
}

const RETRY = 'Return to the Set up your account page in AWS Marketplace and choose Set up your account again';

test('GET / serves the information page with every security header', async () => {
  const { handler } = makeDeps();
  const res = await handler(request('GET'));
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-frame-options'], 'DENY');
  assert.equal(res.headers['referrer-policy'], 'no-referrer');
  assert.match(res.headers['strict-transport-security'], /^max-age=\d+$/);
  const csp = res.headers['content-security-policy'];
  for (const directive of ["default-src 'none'", "form-action 'self'", "frame-ancestors 'none'", "base-uri 'none'"]) {
    assert.ok(csp.includes(directive), directive);
  }
  assert.ok(res.body.includes('Set up your account'));
});

test('every page carries the entity disclosure, the source and the use limits', async () => {
  const { handler } = makeDeps();
  const pages = [
    await handler(request('GET')),
    await handler(request('POST', registrationFields())),
    await handler(request('POST', { nothing: 'here' })),
    await handler(request('GET', null, { path: '/elsewhere' })),
  ];
  for (const res of pages) {
    assert.ok(res.body.includes(reg.internals.ENTITY_DISCLOSURE), 'entity disclosure');
    assert.ok(res.body.includes('ClinicalTrials.gov (U.S. NIH / NLM)'), 'source');
    assert.ok(res.body.includes('Not clinical decision support'), 'use limits');
    assert.ok(res.body.includes('trevor@trevorobeyinc.com'), 'contact');
  }
});

test('the style hash in the CSP matches the inline style, and no page has a script or a style attribute', async () => {
  const { handler } = makeDeps();
  const res = await handler(request('POST', registrationFields()));
  const css = res.body.match(/<style>([\s\S]*?)<\/style>/)[1];
  const hash = crypto.createHash('sha256').update(css, 'utf8').digest('base64');
  assert.ok(res.headers['content-security-policy'].includes("style-src 'sha256-" + hash + "'"));
  assert.ok(!/<script/i.test(res.body));
  assert.ok(!/\sstyle=/i.test(res.body));
});

test('HEAD answers with headers and no body; other paths are 404; other methods are 405', async () => {
  const { handler } = makeDeps();
  const head = await handler(request('HEAD'));
  assert.equal(head.statusCode, 200);
  assert.equal(head.body, '');
  const missing = await handler(request('GET', null, { path: '/favicon.ico' }));
  assert.equal(missing.statusCode, 404);
  const put = await handler(request('PUT', registrationFields()));
  assert.equal(put.statusCode, 405);
  assert.equal(put.headers.allow, 'GET, HEAD, POST');
});

test('a POST without a token gets the retry page and never calls AWS', async () => {
  const { handler, calls } = makeDeps();
  const res = await handler(request('POST', { 'x-amzn-marketplace-agreement-id': AGREEMENT }));
  assert.equal(res.statusCode, 400);
  assert.ok(res.body.includes(RETRY));
  assert.equal(calls.resolve.length, 0);
});

test('registration is refused while ProductCode is empty, before any AWS call', async () => {
  const { handler, calls } = makeDeps({ config: { productCode: '' } });
  const res = await handler(request('POST', registrationFields()));
  assert.equal(res.statusCode, 403);
  assert.ok(res.body.includes('not open yet'));
  assert.equal(calls.resolve.length, 0);
  assert.equal(calls.record.length, 0);
});

test('an overlong token is refused without calling AWS', async () => {
  const { handler, calls } = makeDeps();
  const res = await handler(request('POST', { 'x-amzn-marketplace-token': 'x'.repeat(reg.internals.LIMITS.token + 1) }));
  assert.equal(res.statusCode, 400);
  assert.ok(res.body.includes(RETRY));
  assert.equal(calls.resolve.length, 0);
});

test('ResolveCustomer errors map to the right page, and only unexpected ones alert', async () => {
  const cases = [
    ['InvalidTokenException', 400, false, 'not valid'],
    ['ExpiredTokenException', 400, false, 'expired or already used'],
    ['ThrottlingException', 503, false, 'Temporary problem'],
    ['InternalServiceErrorException', 503, false, 'Temporary problem'],
    ['DisabledApiException', 500, true, 'Something went wrong'],
    ['Error', 500, true, 'Something went wrong'],
  ];
  for (const [name, status, alerts, text] of cases) {
    const { handler, calls } = makeDeps({
      resolveCustomer: async () => {
        throw namedError(name);
      },
    });
    const res = await handler(request('POST', registrationFields()));
    assert.equal(res.statusCode, status, name);
    assert.ok(res.body.includes(text), name + ' page text');
    assert.ok(res.body.includes(RETRY), name + ' retry text');
    assert.equal(calls.notify.length, alerts ? 1 : 0, name + ' alert');
    if (alerts) {
      assert.equal(calls.notify[0].subject, 'DaaS registration page error');
      assert.ok(calls.notify[0].message.includes('Error: ' + name));
    }
    assert.equal(calls.record.length, 0, name + ' record');
  }
});

test('a registration stores the account and a hash of a new form token, then shows the form', async () => {
  const { handler, calls } = makeDeps();
  // The two unverified form fields AWS sends alongside the token must not be trusted.
  const res = await handler(request('POST', registrationFields({
    'x-amzn-marketplace-product-id': 'prod-forged',
    'x-amzn-marketplace-agreement-id': 'agmt-forged',
  })));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls.resolve, [TOKEN]);
  assert.equal(calls.record.length, 1);
  const r = calls.record[0];
  assert.equal(r.account, ACCOUNT);
  assert.equal(r.licenseArn, LICENSE);
  assert.equal(r.productCode, PRODUCT);
  assert.equal(r.agreementId, AGREEMENT);
  assert.equal(r.formTokenHash, sha256(FORM_TOKEN));
  assert.equal(r.nowIso, NOW);
  assert.equal(r.formExpiresAt, '2026-12-18T01:00:00.000Z');
  assert.ok(!JSON.stringify(r).includes(TOKEN), 'the registration token is never stored');
  assert.ok(res.body.includes('name="form_token" value="' + FORM_TOKEN + '"'));
  assert.ok(res.body.includes('name="account" value="' + ACCOUNT + '"'));
  for (const field of ['name="name"', 'name="email"', 'name="company"', 'name="use_case"']) {
    assert.ok(res.body.includes(field), field);
  }
  assert.ok(res.body.includes('autocomplete="email"'));
  assert.equal(calls.notify.length, 1);
  assert.equal(calls.notify[0].subject, 'DaaS registration: new buyer ' + ACCOUNT);
  for (const value of [ACCOUNT, LICENSE, AGREEMENT, PRODUCT, 'License Updated - Manufacturer']) {
    assert.ok(calls.notify[0].message.includes(value), value);
  }
});

test('a plain-text body is read as well as a base64 one', async () => {
  const { handler, calls } = makeDeps();
  const res = await handler(request('POST', registrationFields(), { base64: false }));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls.resolve, [TOKEN]);
});

test('a body over the size cap is refused before it is parsed', async () => {
  const { handler, calls } = makeDeps();
  const res = await handler(request('POST', 'x-amzn-marketplace-token=' + 'a'.repeat(reg.internals.LIMITS.bodyBytes)));
  assert.equal(res.statusCode, 413);
  assert.equal(calls.resolve.length, 0);
});

test('a product code that is not ours is refused and alerted, and nothing is stored', async () => {
  const { handler, calls } = makeDeps({
    resolveCustomer: async () => ({ CustomerAWSAccountId: ACCOUNT, LicenseArn: LICENSE, ProductCode: 'someotherproduct', Metadata: {} }),
  });
  const res = await handler(request('POST', registrationFields()));
  assert.equal(res.statusCode, 403);
  assert.equal(calls.record.length, 0);
  assert.equal(calls.notify.length, 1);
  assert.equal(calls.notify[0].subject, 'DaaS registration refused: product code mismatch');
  assert.ok(calls.notify[0].message.includes('someotherproduct'));
});

test('an answer without a 12-digit account or a license is refused and alerted', async () => {
  const answers = [
    { CustomerAWSAccountId: '1234', LicenseArn: LICENSE, ProductCode: PRODUCT },
    { CustomerAWSAccountId: ACCOUNT, ProductCode: PRODUCT },
  ];
  for (const answer of answers) {
    const { handler, calls } = makeDeps({ resolveCustomer: async () => answer });
    const res = await handler(request('POST', registrationFields()));
    assert.equal(res.statusCode, 500);
    assert.equal(calls.record.length, 0);
    assert.equal(calls.notify.length, 1);
    assert.equal(calls.notify[0].subject, 'DaaS registration page error');
  }
});

test('a repeat visit says the registration is on file', async () => {
  const { handler, calls } = makeDeps({
    store: { recordRegistration: async () => ({ outcome: 'repeat' }), saveDetails: async () => ({ saved: true }) },
  });
  const res = await handler(request('POST', registrationFields()));
  assert.equal(res.statusCode, 200);
  assert.ok(res.body.includes('already on file'));
  assert.equal(calls.notify[0].subject, 'DaaS registration: repeat visit ' + ACCOUNT);
  assert.ok(calls.notify[0].message.includes('Next: nothing.'));
});

test('a new agreement names the license it replaced', async () => {
  const { handler, calls } = makeDeps({
    store: {
      recordRegistration: async () => ({ outcome: 'new-agreement', previousLicenseArn: 'arn:aws:license-manager::1:license:l-old' }),
      saveDetails: async () => ({ saved: true }),
    },
  });
  const res = await handler(request('POST', registrationFields()));
  assert.equal(res.statusCode, 200);
  assert.equal(calls.notify[0].subject, 'DaaS registration: new agreement ' + ACCOUNT);
  assert.ok(calls.notify[0].message.includes('arn:aws:license-manager::1:license:l-old'));
});

test('an alert that fails never breaks the buyer\'s page', async () => {
  const { handler, calls } = makeDeps({
    notify: async () => {
      throw namedError('AuthorizationErrorException');
    },
  });
  const res = await handler(request('POST', registrationFields()));
  assert.equal(res.statusCode, 200);
  assert.ok(calls.log.some((e) => e.event === 'alert_failed' && e.error === 'AuthorizationErrorException'));
});

test('a table failure shows the error page and alerts', async () => {
  const { handler, calls } = makeDeps({
    store: {
      recordRegistration: async () => {
        throw namedError('ProvisionedThroughputExceededException');
      },
      saveDetails: async () => ({ saved: true }),
    },
  });
  const res = await handler(request('POST', registrationFields()));
  assert.equal(res.statusCode, 500);
  assert.ok(res.body.includes(RETRY));
  assert.equal(calls.notify.length, 1);
  assert.equal(calls.notify[0].subject, 'DaaS registration page error');
  assert.ok(calls.notify[0].message.includes('ProvisionedThroughputExceededException'));
});

test('the contact form saves cleaned values against the token hash and shows the done page', async () => {
  const { handler, calls } = makeDeps();
  const res = await handler(request('POST', detailsFields({
    name: '  Ada\u0000 Lovelace‮ ',
    use_case: 'Stopped-trial\r\nanalysis',
  })));
  assert.equal(res.statusCode, 200);
  assert.equal(calls.save.length, 1);
  const d = calls.save[0];
  assert.equal(d.account, ACCOUNT);
  assert.equal(d.formTokenHash, sha256(FORM_TOKEN));
  assert.equal(d.nowIso, NOW);
  assert.deepEqual(d.details, {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    company: 'Analytical Engines Ltd',
    useCase: 'Stopped-trial\nanalysis',
  });
  assert.ok(res.body.includes('within one business day'));
  assert.ok(res.body.includes('ada@example.com'));
  assert.equal(calls.notify.length, 1);
  assert.equal(calls.notify[0].subject, 'DaaS contact details: ' + ACCOUNT);
  for (const value of ['Ada Lovelace', 'ada@example.com', 'Analytical Engines Ltd', 'Stopped-trial', LICENSE]) {
    assert.ok(calls.notify[0].message.includes(value), value);
  }
});

test('alert subjects never carry buyer-written text', async () => {
  const { handler, calls } = makeDeps();
  await handler(request('POST', detailsFields({ company: 'Subject Injection Inc' })));
  assert.equal(calls.notify.length, 1);
  assert.ok(!calls.notify[0].subject.includes('Subject Injection'));
  assert.match(calls.notify[0].subject, /^[\x20-\x7e]{1,99}$/);
});

test('an expired or already-used form gets the form-expired page', async () => {
  const { handler, calls } = makeDeps({
    store: { recordRegistration: async () => ({ outcome: 'new' }), saveDetails: async () => ({ saved: false }) },
  });
  const res = await handler(request('POST', detailsFields()));
  assert.equal(res.statusCode, 409);
  assert.ok(res.body.includes('expired or was already sent'));
  assert.equal(calls.notify.length, 0);
});

test('a malformed form token or account never reaches the table', async () => {
  for (const extra of [{ form_token: 'short' }, { form_token: FORM_TOKEN.slice(0, 42) + '!' }, { account: '11112222333X' }]) {
    const { handler, calls } = makeDeps();
    const res = await handler(request('POST', detailsFields(extra)));
    assert.equal(res.statusCode, 409, JSON.stringify(extra));
    assert.equal(calls.save.length, 0, JSON.stringify(extra));
  }
});

test('invalid details re-render the form with the errors, and every value is escaped', async () => {
  const { handler, calls } = makeDeps();
  const res = await handler(request('POST', detailsFields({
    name: '"><script>alert(1)</script>',
    email: 'not-an-email',
    company: '',
  })));
  assert.equal(res.statusCode, 400);
  assert.equal(calls.save.length, 0);
  assert.ok(!res.body.includes('<script>alert(1)</script>'));
  assert.ok(res.body.includes('&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(res.body.includes('Enter your company.'));
  assert.ok(res.body.includes('Enter an email address such as name@company.com.'));
  assert.ok(res.body.includes('aria-invalid="true" aria-describedby="email-error"'));
  assert.ok(res.body.includes('role="alert"'));
  assert.ok(res.body.includes('name="form_token" value="' + FORM_TOKEN + '"'), 'the form can be sent again');
});

test('the email check accepts ordinary addresses and refuses broken ones', () => {
  const { validateDetails } = reg.internals;
  const check = (email) => validateDetails(new URLSearchParams({ name: 'A', company: 'B', email })).errors.email;
  for (const good of ['ada@example.com', 'first.last+tag@sub.example.co.uk', 'x@y.io']) {
    assert.equal(check(good), undefined, good);
  }
  for (const bad of ['', 'ada', 'ada@', '@example.com', 'ada@example', 'ada@example.c', 'a b@example.com', 'ada@exa mple.com', '<a>@example.com']) {
    assert.ok(check(bad), JSON.stringify(bad));
  }
  assert.ok(check('a'.repeat(250) + '@example.com'), 'over 254 characters');
});

test('the logs never carry the registration token, the form token or contact details', async () => {
  const { handler, calls } = makeDeps();
  await handler(request('POST', registrationFields()));
  await handler(request('POST', detailsFields()));
  await handler(request('POST', detailsFields({ email: 'broken' })));
  const logged = JSON.stringify(calls.log);
  for (const secret of [TOKEN, FORM_TOKEN, sha256(FORM_TOKEN), 'Ada Lovelace', 'ada@example.com', 'Analytical Engines']) {
    assert.ok(!logged.includes(secret), secret);
  }
  assert.ok(calls.log.some((e) => e.event === 'registered'));
  assert.ok(calls.log.some((e) => e.event === 'details_saved'));
});

test('cleanLine and cleanText strip control and bidirectional characters', () => {
  const { cleanLine, cleanText } = reg.internals;
  assert.equal(cleanLine('a\u0007b‮c⁦d\u007fe'), 'abcde');
  assert.equal(cleanLine(' one\ttwo\r\nthree '), 'one two three');
  assert.equal(cleanText('one\r\ntwo\rthree\u0000'), 'one\ntwo\nthree');
});

test('a missing environment gives the temporary page, not a crash', async () => {
  const saved = { TABLE_NAME: process.env.TABLE_NAME, TOPIC_ARN: process.env.TOPIC_ARN };
  delete process.env.TABLE_NAME;
  delete process.env.TOPIC_ARN;
  const lines = [];
  const original = console.log;
  console.log = (line) => lines.push(line);
  try {
    const res = await reg.handler(request('POST', registrationFields()));
    assert.equal(res.statusCode, 503);
    assert.ok(res.body.includes('Temporary problem'));
    assert.deepEqual(lines.map((line) => JSON.parse(line).event), ['startup_failed']);
  } finally {
    console.log = original;
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('the source stays ASCII, because the template carries it verbatim', () => {
  const source = fs.readFileSync(SOURCE_PATH, 'utf8');
  assert.match(source, /^[\x00-\x7f]*$/);
});

// ---------------------------------------------------------------------------------------------
// The DynamoDB store, with a fake client
// ---------------------------------------------------------------------------------------------

class FakeUpdateItemCommand {
  constructor(input) {
    this.input = input;
  }
}

function storeWith(responses) {
  const sent = [];
  const store = reg.createDynamoStore({
    tableName: 'trinc-daas-registrations',
    UpdateItemCommand: FakeUpdateItemCommand,
    send: async (command) => {
      assert.ok(command instanceof FakeUpdateItemCommand);
      sent.push(command.input);
      const next = responses.shift();
      if (next instanceof Error) throw next;
      return next || {};
    },
  });
  return { store, sent };
}

const REGISTRATION = {
  account: ACCOUNT,
  licenseArn: LICENSE,
  agreementId: AGREEMENT,
  productCode: PRODUCT,
  formTokenHash: sha256(FORM_TOKEN),
  formExpiresAt: '2026-12-18T01:00:00.000Z',
  nowIso: NOW,
};

const DETAILS = {
  account: ACCOUNT,
  formTokenHash: sha256(FORM_TOKEN),
  nowIso: NOW,
  details: { name: 'Ada Lovelace', email: 'ada@example.com', company: 'Analytical Engines Ltd', useCase: '' },
};

test('store: the same license is one conditional update, outcome repeat', async () => {
  const { store, sent } = storeWith([{}]);
  assert.deepEqual(await store.recordRegistration(REGISTRATION), { outcome: 'repeat' });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].TableName, 'trinc-daas-registrations');
  assert.deepEqual(sent[0].Key, { customer_account_id: { S: ACCOUNT } });
  assert.equal(sent[0].ConditionExpression, 'license_arn = :lic');
  assert.deepEqual(sent[0].ExpressionAttributeValues[':lic'], { S: LICENSE });
});

test('store: no record yet falls through to the second update, outcome new', async () => {
  const { store, sent } = storeWith([namedError('ConditionalCheckFailedException'), {}]);
  assert.deepEqual(await store.recordRegistration(REGISTRATION), { outcome: 'new' });
  assert.equal(sent.length, 2);
  assert.equal(sent[1].ConditionExpression, undefined);
  assert.equal(sent[1].ReturnValues, 'UPDATED_OLD');
  assert.ok(sent[1].UpdateExpression.includes('first_registered_at = if_not_exists(first_registered_at, :now)'));
});

test('store: a different license is a new agreement and names the old one', async () => {
  const old = 'arn:aws:license-manager::1:license:l-old';
  const { store } = storeWith([namedError('ConditionalCheckFailedException'), { Attributes: { license_arn: { S: old } } }]);
  assert.deepEqual(await store.recordRegistration(REGISTRATION), { outcome: 'new-agreement', previousLicenseArn: old });
});

test('store: the same license reaching the second step (a race) is still a repeat', async () => {
  const { store } = storeWith([namedError('ConditionalCheckFailedException'), { Attributes: { license_arn: { S: LICENSE } } }]);
  assert.deepEqual(await store.recordRegistration(REGISTRATION), { outcome: 'repeat' });
});

test('store: any other error propagates', async () => {
  const { store } = storeWith([namedError('ResourceNotFoundException')]);
  await assert.rejects(store.recordRegistration(REGISTRATION), { name: 'ResourceNotFoundException' });
  const second = storeWith([namedError('ResourceNotFoundException')]);
  await assert.rejects(second.store.saveDetails(DETAILS), { name: 'ResourceNotFoundException' });
});

test('store: details are saved only against an unexpired token hash, which they remove', async () => {
  const { store, sent } = storeWith([{ Attributes: { license_arn: { S: LICENSE }, agreement_id: { S: AGREEMENT } } }]);
  assert.deepEqual(await store.saveDetails(DETAILS), { saved: true, record: { licenseArn: LICENSE, agreementId: AGREEMENT } });
  assert.equal(sent[0].ConditionExpression, 'form_token_sha256 = :h AND form_expires_at > :now');
  assert.match(sent[0].UpdateExpression, /REMOVE form_token_sha256, form_expires_at$/);
  assert.deepEqual(sent[0].ExpressionAttributeValues[':h'], { S: sha256(FORM_TOKEN) });
  assert.deepEqual(sent[0].ExpressionAttributeValues[':u'], { S: '' });
});

test('store: a failed condition on the details is saved: false', async () => {
  const { store } = storeWith([namedError('ConditionalCheckFailedException')]);
  assert.deepEqual(await store.saveDetails(DETAILS), { saved: false });
});

test('store: every expression value is used and every placeholder has a value', async () => {
  // DynamoDB refuses a request with an unused or a missing ExpressionAttributeValues entry, so a
  // mismatch would only show up on the first real registration.
  const inputs = [];
  for (const responses of [[{}], [namedError('ConditionalCheckFailedException'), {}]]) {
    const { store, sent } = storeWith(responses);
    await store.recordRegistration(REGISTRATION);
    inputs.push(...sent);
  }
  const details = storeWith([{}]);
  await details.store.saveDetails(DETAILS);
  inputs.push(...details.sent);
  assert.equal(inputs.length, 4);
  for (const input of inputs) {
    const expressions = [input.UpdateExpression, input.ConditionExpression || ''].join(' ');
    const used = new Set(expressions.match(/:[a-z]+/g));
    assert.deepEqual([...used].sort(), Object.keys(input.ExpressionAttributeValues).sort(), input.UpdateExpression);
  }
});

test('store: no attribute name is a DynamoDB reserved word', () => {
  // Reserved words are single plain words, so a name with an underscore is never one.
  const text = Object.values(reg.internals.EXPRESSIONS).join(' ').replace(/:[a-z]+/g, ' ');
  const words = text.match(/\b[a-z][a-z0-9_]*\b/g);
  assert.ok(words.length >= 14);
  for (const word of words) assert.ok(word.includes('_'), word);
});
