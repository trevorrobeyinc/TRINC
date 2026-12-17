'use strict';

/*
 * The registration page for the Trial Graveyard Feed on AWS Marketplace (Data as a Service).
 *
 * AWS Marketplace sends each buyer's browser here with an HTTP POST that carries a registration
 * token (form field x-amzn-marketplace-token). This handler resolves the token with ResolveCustomer,
 * keeps one record per buyer AWS account, emails the operator, and asks the buyer who to contact.
 * It never grants access itself: the operator adds the account to the stack's BuyerAccountIds
 * parameter after AWS's "License Updated" event (../RUNBOOK.md).
 *
 * render-stack.js inlines this file into the CloudFormation template as index.js (CommonJS) for the
 * nodejs24.x runtime, so it may require only Node built-ins and the AWS SDK v3 clients that runtime
 * ships. The SDK loads lazily, so the tests run offline with fakes (createHandler).
 *
 * Never log the registration token, the form token or a buyer's contact details. Keep this file
 * ASCII: the template carries it verbatim.
 */

const crypto = require('node:crypto');

const PRODUCT_NAME = 'Trial Graveyard Feed';
const WORDMARK = 'Trevor Robey, INC.';
const CONTACT_EMAIL = 'trevor@trevorobeyinc.com';
const ENTITY_DISCLOSURE = 'Trevor Robey, INC. is the wordmark of Trevor Robey Intelligence Network Citations LLC, a California limited liability company.';
const SOURCE_LINE = 'Source data: ClinicalTrials.gov (U.S. NIH / NLM), public domain.';
const USE_LINE = 'Research and informational use only. Not clinical decision support.';
// The access-time promise is the operator's decision (../decision-sheet.md, item 9).
const ACCESS_PROMISE = 'within one business day';

const LIMITS = Object.freeze({
  bodyBytes: 16 * 1024,
  token: 4096,
  name: 200,
  email: 254,
  company: 200,
  useCase: 2000,
  logValue: 64,
});
const FORM_TTL_MS = 24 * 60 * 60 * 1000;
const ACCOUNT_RE = /^\d{12}$/;
const FORM_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;
// C0 controls other than tab, newline and carriage return; DEL; and the bidirectional overrides
// (U+202A to U+202E, U+2066 to U+2069), built from char codes so this file stays ASCII.
const BIDI_RANGES = String.fromCharCode(0x202a) + '-' + String.fromCharCode(0x202e) +
  String.fromCharCode(0x2066) + '-' + String.fromCharCode(0x2069);
const UNSAFE_CHARS_RE = new RegExp('[\\x00-\\x08\\x0b\\x0c\\x0e-\\x1f\\x7f' + BIDI_RANGES + ']', 'g');

// The brand's tokens and font stacks (01-brand-system/brand-system.md), as the website's intake form
// uses them. The page loads no web font (its CSP allows none), so IBM Plex shows where it is installed.
// One deviation: a field's edge must reach 3:1 against the page (WCAG 1.4.11), and the brand's
// hairline colour #1e1e2a is 1.2:1, so inputs take the muted text colour #8888a0 (5.7:1).
const CSS = [
  ':root{color-scheme:dark}',
  'body{margin:0;background:#0a0a0f;color:#e8e8ec;font:16px/1.55 "IBM Plex Sans",Inter,"Helvetica Neue",Arial,sans-serif}',
  'main{max-width:40rem;margin:0 auto;padding:2.5rem 1.25rem}',
  'header{border-bottom:1px solid #1e1e2a;padding-bottom:1rem;margin-bottom:1.5rem}',
  'header p{margin:0}',
  '.mark{font-weight:600;letter-spacing:.02em}',
  '.sub{color:#8888a0;font-size:.9rem}',
  'h1{font-size:1.5rem;margin:0 0 1rem}',
  'p{margin:0 0 1rem}',
  '.id{font-family:"IBM Plex Mono","JetBrains Mono","SF Mono","Fira Code",Consolas,monospace}',
  'a{color:#4a90d9}',
  'a:hover{color:#5da0e9}',
  'label{display:block;font-weight:600;margin:1rem 0 .35rem}',
  'input,textarea{box-sizing:border-box;width:100%;background:#12121a;color:#e8e8ec;border:1px solid #8888a0;border-radius:0;padding:.6rem;font:inherit}',
  'input[aria-invalid="true"],textarea[aria-invalid="true"]{border-color:#e74c3c}',
  'textarea{min-height:7rem}',
  'input:focus,textarea:focus,button:focus{outline:2px solid #4a90d9;outline-offset:2px}',
  'button{margin-top:1.25rem;background:#4a90d9;color:#0a0a0f;border:0;border-radius:0;padding:.7rem 1.4rem;font:inherit;font-weight:600;cursor:pointer}',
  'button:hover{background:#5da0e9}',
  '.hint{color:#8888a0;font-size:.9rem;margin:.75rem 0 0}',
  '.error{color:#e74c3c;font-size:.95rem;margin:.35rem 0 0}',
  '.alert{border:1px solid #e74c3c;padding:.75rem 1rem;margin:0 0 1rem}',
  '.alert p{margin:0}',
  'footer{border-top:1px solid #1e1e2a;margin-top:2.5rem;padding-top:1rem;color:#8888a0;font-size:.85rem}',
  'footer p{margin:0 0 .5rem}',
].join('');
const STYLE_SOURCE = "'sha256-" + crypto.createHash('sha256').update(CSS, 'utf8').digest('base64') + "'";
const CSP = [
  "default-src 'none'",
  'style-src ' + STYLE_SOURCE,
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join('; ');

const BASE_HEADERS = Object.freeze({
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'content-security-policy': CSP,
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=31536000',
});

const HTML_ESCAPES = Object.freeze({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' });

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

function cleanLine(value) {
  return String(value == null ? '' : value).replace(UNSAFE_CHARS_RE, '').replace(/[\t\r\n]+/g, ' ').trim();
}

function cleanText(value) {
  return String(value == null ? '' : value).replace(UNSAFE_CHARS_RE, '').replace(/\r\n?/g, '\n').trim();
}

function errorName(err) {
  const name = err && (err.name || err.code);
  return String(name || 'Error').slice(0, LIMITS.logValue);
}

function sha256Hex(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

function newFormToken() {
  return crypto.randomBytes(32).toString('base64url');
}

// ---------------------------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------------------------

function layout(title, body) {
  return [
    '<!DOCTYPE html>',
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex, nofollow">',
    '<title>' + escapeHtml(title) + ' &middot; ' + escapeHtml(WORDMARK) + '</title>',
    '<style>' + CSS + '</style>',
    '</head><body><main>',
    '<header><p class="mark">' + escapeHtml(WORDMARK) + '</p>',
    '<p class="sub">' + escapeHtml(PRODUCT_NAME) + ' &middot; AWS Marketplace</p></header>',
    body,
    '<footer>',
    '<p>' + escapeHtml(SOURCE_LINE) + '</p>',
    '<p>' + escapeHtml(USE_LINE) + '</p>',
    '<p>Questions: <a href="mailto:' + CONTACT_EMAIL + '">' + CONTACT_EMAIL + '</a></p>',
    '<p>' + escapeHtml(ENTITY_DISCLOSURE) + '</p>',
    '</footer></main></body></html>',
    '',
  ].join('\n');
}

function infoPage() {
  return layout('Registration', [
    '<h1>Registration for the ' + escapeHtml(PRODUCT_NAME) + '</h1>',
    '<p>This page completes a subscription made in AWS Marketplace. To register, subscribe to the ' +
      escapeHtml(PRODUCT_NAME) + ' in AWS Marketplace, then choose <strong>Set up your account</strong>. ' +
      'AWS Marketplace brings you back here.</p>',
  ].join('\n'));
}

function textField(f) {
  const errorId = f.id + '-error';
  return [
    '<label for="' + f.id + '">' + escapeHtml(f.label) + '</label>',
    '<input id="' + f.id + '" name="' + f.id + '" type="' + f.type + '" autocomplete="' + f.autocomplete +
      '" maxlength="' + f.max + '" required value="' + escapeHtml(f.value || '') + '"' +
      (f.error ? ' aria-invalid="true" aria-describedby="' + errorId + '"' : '') + '>',
    f.error ? '<p class="error" id="' + errorId + '">' + escapeHtml(f.error) + '</p>' : '',
  ].join('\n');
}

function areaField(f) {
  const errorId = f.id + '-error';
  return [
    '<label for="' + f.id + '">' + escapeHtml(f.label) + '</label>',
    '<textarea id="' + f.id + '" name="' + f.id + '" maxlength="' + f.max + '"' +
      (f.error ? ' aria-invalid="true" aria-describedby="' + errorId + '"' : '') + '>' +
      escapeHtml(f.value || '') + '</textarea>',
    f.error ? '<p class="error" id="' + errorId + '">' + escapeHtml(f.error) + '</p>' : '',
  ].join('\n');
}

function formPage(opts) {
  const values = opts.values || {};
  const errors = opts.errors || {};
  return layout('Set up your access', [
    '<h1>Set up your access</h1>',
    opts.notice ? '<p>' + escapeHtml(opts.notice) + '</p>' : '',
    '<p>AWS Marketplace identified your AWS account as <span class="id">' + escapeHtml(opts.account) +
      '</span>. Tell us who to contact. Once AWS Marketplace confirms your subscription&#39;s license, we will ' +
      'give that account read access to the feed&#39;s Amazon S3 bucket.</p>',
    Object.keys(errors).length > 0
      ? '<div class="alert" role="alert"><p>Please correct the fields marked below.</p></div>'
      : '',
    '<form method="post">',
    '<input type="hidden" name="account" value="' + escapeHtml(opts.account) + '">',
    '<input type="hidden" name="form_token" value="' + escapeHtml(opts.formToken) + '">',
    textField({ id: 'name', label: 'Your name', type: 'text', autocomplete: 'name', max: LIMITS.name,
      value: values.name, error: errors.name }),
    textField({ id: 'email', label: 'Work email', type: 'email', autocomplete: 'email', max: LIMITS.email,
      value: values.email, error: errors.email }),
    textField({ id: 'company', label: 'Company', type: 'text', autocomplete: 'organization', max: LIMITS.company,
      value: values.company, error: errors.company }),
    areaField({ id: 'use_case', label: 'How you plan to use the data (optional)', max: LIMITS.useCase,
      value: values.useCase, error: errors.useCase }),
    '<p class="hint">We use these details only to set up your access and to contact you about this subscription.</p>',
    '<button type="submit">Send</button>',
    '</form>',
  ].join('\n'));
}

function donePage(email) {
  return layout('Registration received', [
    '<h1>Thank you</h1>',
    '<p>We will give your AWS account read access ' + escapeHtml(ACCESS_PROMISE) + ', once AWS Marketplace ' +
      'confirms your subscription&#39;s license. We will email <span class="id">' + escapeHtml(email) +
      '</span> when it is ready, with the bucket name and how to read it.</p>',
  ].join('\n'));
}

const RETRY_TEXT = 'Return to the Set up your account page in AWS Marketplace and choose Set up your account ' +
  'again to get a new link.';

const ERROR_PAGES = Object.freeze({
  'missing-token': { status: 400, retry: true, title: 'Registration link incomplete',
    text: 'This page did not receive a registration token from AWS Marketplace.' },
  'invalid-token': { status: 400, retry: true, title: 'Registration link not valid',
    text: 'AWS Marketplace did not accept this registration link.' },
  'expired-token': { status: 400, retry: true, title: 'Registration link expired or already used',
    text: 'A registration link works once and expires after four hours. If you already sent the contact form, ' +
      'there is nothing more to do.' },
  temporary: { status: 503, retry: true, title: 'Temporary problem',
    text: 'AWS Marketplace could not process this registration just now. Please try again in a few minutes.' },
  'not-open': { status: 403, retry: false, title: 'Registration not open yet',
    text: 'Registration for the ' + PRODUCT_NAME + ' is not open yet.' },
  'wrong-product': { status: 403, retry: false, title: 'A different product',
    text: 'This page registers subscriptions to the ' + PRODUCT_NAME + ' only.' },
  'form-expired': { status: 409, retry: true, title: 'Form expired or already sent',
    text: 'This form has expired or was already sent. If you already sent it, there is nothing more to do.' },
  'too-large': { status: 413, retry: true, title: 'Form too large',
    text: 'The form was larger than this page accepts.' },
  internal: { status: 500, retry: true, title: 'Something went wrong',
    text: 'Your registration could not be completed.' },
});

function htmlResponse(status, html, method, extraHeaders) {
  return {
    statusCode: status,
    headers: Object.assign({}, BASE_HEADERS, extraHeaders || {}),
    body: method === 'HEAD' ? '' : html,
  };
}

function errorResponse(kind, method) {
  const page = ERROR_PAGES[kind] || ERROR_PAGES.internal;
  const body = [
    '<h1>' + escapeHtml(page.title) + '</h1>',
    '<p>' + escapeHtml(page.text) + '</p>',
    page.retry ? '<p>' + escapeHtml(RETRY_TEXT) + '</p>' : '',
    '<p>If this keeps happening, email the address below.</p>',
  ].join('\n');
  return htmlResponse(page.status, layout(page.title, body), method);
}

// ---------------------------------------------------------------------------------------------
// Request handling
// ---------------------------------------------------------------------------------------------

function readBody(event) {
  const raw = event && event.body;
  if (raw == null || raw === '') return { ok: true, text: '' };
  const encoded = String(raw);
  if (encoded.length > LIMITS.bodyBytes * 2) return { ok: false, kind: 'too-large' };
  const bytes = event.isBase64Encoded ? Buffer.from(encoded, 'base64') : Buffer.from(encoded, 'utf8');
  if (bytes.length > LIMITS.bodyBytes) return { ok: false, kind: 'too-large' };
  return { ok: true, text: bytes.toString('utf8') };
}

function classifyResolveError(err) {
  switch (errorName(err)) {
    case 'InvalidTokenException':
      return 'invalid-token';
    case 'ExpiredTokenException':
      return 'expired-token';
    case 'ThrottlingException':
    case 'InternalServiceErrorException':
    case 'TimeoutError':
      return 'temporary';
    default:
      return 'internal';
  }
}

function validateDetails(fields) {
  const values = {
    name: cleanLine(fields.get('name')),
    email: cleanLine(fields.get('email')),
    company: cleanLine(fields.get('company')),
    useCase: cleanText(fields.get('use_case')),
  };
  const errors = {};
  if (!values.name) errors.name = 'Enter your name.';
  else if (values.name.length > LIMITS.name) errors.name = 'Use at most ' + LIMITS.name + ' characters.';
  if (!values.email) errors.email = 'Enter your work email.';
  else if (values.email.length > LIMITS.email || !EMAIL_RE.test(values.email)) {
    errors.email = 'Enter an email address such as name@company.com.';
  }
  if (!values.company) errors.company = 'Enter your company.';
  else if (values.company.length > LIMITS.company) errors.company = 'Use at most ' + LIMITS.company + ' characters.';
  if (values.useCase.length > LIMITS.useCase) errors.useCase = 'Use at most ' + LIMITS.useCase + ' characters.';
  return { values, errors };
}

function registrationAlert(r) {
  const lines = {
    new: {
      subject: 'DaaS registration: new buyer ' + r.account,
      what: 'First registration for this AWS account.',
    },
    repeat: {
      subject: 'DaaS registration: repeat visit ' + r.account,
      what: 'A repeat visit with the same license. Nothing to do unless their contact details or access change.',
    },
    'new-agreement': {
      subject: 'DaaS registration: new agreement ' + r.account,
      what: 'A new agreement for an account already on file. It replaced license ' + r.previousLicenseArn + '.',
    },
  }[r.outcome];
  const next = r.outcome === 'repeat'
    ? 'Next: nothing.'
    : 'Next: wait for the "License Updated - Manufacturer" email that names this account, then add ' + r.account +
      ' to the stack parameter BuyerAccountIds (RUNBOOK.md, "Each new buyer"). Contact details follow in a ' +
      'second email if the buyer sends the form.';
  return {
    subject: lines.subject,
    message: [
      'A buyer registered for the ' + PRODUCT_NAME + ' on AWS Marketplace.',
      '',
      lines.what,
      '',
      'AWS account:   ' + r.account,
      'License ARN:   ' + r.licenseArn,
      'Agreement ID:  ' + (r.agreementId || '(none returned)'),
      'Product code:  ' + r.productCode,
      'Registered at: ' + r.nowIso,
      '',
      next,
    ].join('\n'),
  };
}

function detailsAlert(d) {
  return {
    subject: 'DaaS contact details: ' + d.account,
    message: [
      'A buyer sent the contact form for the ' + PRODUCT_NAME + '.',
      '',
      'AWS account:  ' + d.account,
      'Name:         ' + d.details.name,
      'Work email:   ' + d.details.email,
      'Company:      ' + d.details.company,
      'Use case:     ' + (d.details.useCase || '(not given)'),
      'License ARN:  ' + (d.record.licenseArn || '(unknown)'),
      'Agreement ID: ' + (d.record.agreementId || '(unknown)'),
      'Received at:  ' + d.nowIso,
      '',
      'Next: once the "License Updated - Manufacturer" email for this account has arrived, grant access ' +
        '(RUNBOOK.md, "Each new buyer"), then send the access email in usage-instructions.md to the work email above.',
    ].join('\n'),
  };
}

function mismatchAlert(m) {
  return {
    subject: 'DaaS registration refused: product code mismatch',
    message: [
      'A registration was refused because its product code is not the stack ProductCode parameter.',
      '',
      'Resolved product code: ' + m.resolved,
      'Stack ProductCode:     ' + m.configured,
      'AWS account:           ' + m.account,
      '',
      'If the resolved code belongs to the ' + PRODUCT_NAME + ', set the stack ProductCode to it (RUNBOOK.md, step 4).',
    ].join('\n'),
  };
}

// Unexpected failures only. A bad or expired token is the buyer's to retry and sends no alert,
// so junk requests to the public URL cannot fill the operator's inbox.
function failureAlert(stage, err) {
  return {
    subject: 'DaaS registration page error',
    message: [
      'The registration page for the ' + PRODUCT_NAME + ' could not complete a request.',
      '',
      'Stage: ' + stage,
      'Error: ' + errorName(err),
      '',
      'The buyer saw an error page asking them to try again from AWS Marketplace. The function log, ' +
        '/aws/lambda/trinc-daas-registration, has the details (RUNBOOK.md, "When something fails").',
    ].join('\n'),
  };
}

async function sendAlert(deps, alert) {
  try {
    await deps.notify(alert.subject, alert.message);
  } catch (err) {
    deps.log({ event: 'alert_failed', error: errorName(err) });
  }
}

async function handleRegistration(fields, deps, method) {
  const token = fields.get('x-amzn-marketplace-token') || '';
  if (!token) return errorResponse('missing-token', method);
  if (token.length > LIMITS.token) return errorResponse('invalid-token', method);
  const configured = String(deps.config.productCode || '');
  if (!configured) {
    deps.log({ event: 'registration_refused', reason: 'product_code_not_set' });
    return errorResponse('not-open', method);
  }

  let resolved;
  try {
    resolved = await deps.resolveCustomer(token);
  } catch (err) {
    const kind = classifyResolveError(err);
    deps.log({ event: 'resolve_failed', error: errorName(err), kind });
    if (kind === 'internal') await sendAlert(deps, failureAlert('ResolveCustomer', err));
    return errorResponse(kind, method);
  }

  const account = String((resolved && resolved.CustomerAWSAccountId) || '');
  const licenseArn = String((resolved && resolved.LicenseArn) || '');
  const productCode = String((resolved && resolved.ProductCode) || '');
  const agreementId = String((resolved && resolved.Metadata && resolved.Metadata.AgreementId) || '').slice(0, 256);
  if (!ACCOUNT_RE.test(account) || !licenseArn) {
    deps.log({ event: 'resolve_incomplete', has_account: ACCOUNT_RE.test(account), has_license: licenseArn !== '' });
    await sendAlert(deps, failureAlert('ResolveCustomer returned no account ID or license', { name: 'IncompleteResponse' }));
    return errorResponse('internal', method);
  }
  if (productCode !== configured) {
    deps.log({ event: 'registration_refused', reason: 'product_mismatch', product_code: productCode.slice(0, LIMITS.logValue) });
    await sendAlert(deps, mismatchAlert({ resolved: productCode, configured, account }));
    return errorResponse('wrong-product', method);
  }

  const formToken = deps.newFormToken();
  const now = deps.now();
  const nowIso = now.toISOString();
  const result = await deps.store.recordRegistration({
    account,
    licenseArn,
    agreementId,
    productCode,
    formTokenHash: sha256Hex(formToken),
    formExpiresAt: new Date(now.getTime() + FORM_TTL_MS).toISOString(),
    nowIso,
  });
  deps.log({ event: 'registered', outcome: result.outcome, account });
  await sendAlert(deps, registrationAlert({
    outcome: result.outcome,
    previousLicenseArn: result.previousLicenseArn,
    account,
    licenseArn,
    agreementId,
    productCode,
    nowIso,
  }));
  const notice = result.outcome === 'repeat'
    ? 'Your registration is already on file. Send the form again only if your contact details have changed.'
    : '';
  return htmlResponse(200, formPage({ account, formToken, notice }), method);
}

async function handleDetails(fields, deps, method) {
  const account = String(fields.get('account') || '');
  const formToken = String(fields.get('form_token') || '');
  if (!ACCOUNT_RE.test(account) || !FORM_TOKEN_RE.test(formToken)) {
    deps.log({ event: 'details_refused', reason: 'malformed' });
    return errorResponse('form-expired', method);
  }
  const checked = validateDetails(fields);
  if (Object.keys(checked.errors).length > 0) {
    deps.log({ event: 'details_invalid', fields: Object.keys(checked.errors) });
    return htmlResponse(400, formPage({ account, formToken, values: checked.values, errors: checked.errors }), method);
  }
  const nowIso = deps.now().toISOString();
  const result = await deps.store.saveDetails({
    account,
    formTokenHash: sha256Hex(formToken),
    nowIso,
    details: checked.values,
  });
  if (!result.saved) {
    deps.log({ event: 'details_refused', reason: 'expired_or_used', account });
    return errorResponse('form-expired', method);
  }
  deps.log({ event: 'details_saved', account });
  await sendAlert(deps, detailsAlert({ account, details: checked.values, record: result.record || {}, nowIso }));
  return htmlResponse(200, donePage(checked.values.email), method);
}

function createHandler(deps) {
  return async function handle(event) {
    const http = (event && event.requestContext && event.requestContext.http) || {};
    const method = String(http.method || '').toUpperCase();
    const path = String((event && event.rawPath) || '/');
    try {
      if (path !== '/') {
        return htmlResponse(404, layout('Not found', '<h1>Not found</h1>\n<p>There is nothing at this address.</p>'), method);
      }
      if (method === 'GET' || method === 'HEAD') return htmlResponse(200, infoPage(), method);
      if (method !== 'POST') {
        return htmlResponse(405, layout('Not allowed', '<h1>Not allowed</h1>\n<p>This page accepts only the registration form.</p>'),
          method, { allow: 'GET, HEAD, POST' });
      }
      const body = readBody(event);
      if (!body.ok) return errorResponse(body.kind, method);
      const fields = new URLSearchParams(body.text);
      if (fields.has('x-amzn-marketplace-token')) return await handleRegistration(fields, deps, method);
      if (fields.has('form_token')) return await handleDetails(fields, deps, method);
      return errorResponse('missing-token', method);
    } catch (err) {
      deps.log({ event: 'unhandled_error', error: errorName(err) });
      await sendAlert(deps, failureAlert('request handling', err));
      return errorResponse('internal', method);
    }
  };
}

// ---------------------------------------------------------------------------------------------
// AWS wiring
// ---------------------------------------------------------------------------------------------

// One record per buyer AWS account (customer_account_id). Every attribute name carries a prefix
// or an underscore, so none is a DynamoDB reserved word.
const EXPRESSIONS = Object.freeze({
  registerSameLicense:
    'SET last_registered_at = :now, registration_count = if_not_exists(registration_count, :zero) + :one, ' +
    'form_token_sha256 = :h, form_expires_at = :exp, agreement_id = :ag, product_code = :pc',
  sameLicenseCondition: 'license_arn = :lic',
  registerNewLicense:
    'SET license_arn = :lic, agreement_id = :ag, product_code = :pc, ' +
    'first_registered_at = if_not_exists(first_registered_at, :now), last_registered_at = :now, ' +
    'registration_count = if_not_exists(registration_count, :zero) + :one, form_token_sha256 = :h, form_expires_at = :exp',
  saveDetails:
    'SET contact_name = :n, contact_email = :e, contact_company = :c, contact_use_case = :u, details_received_at = :now ' +
    'REMOVE form_token_sha256, form_expires_at',
  detailsCondition: 'form_token_sha256 = :h AND form_expires_at > :now',
});

function isConditionalFailure(err) {
  return errorName(err) === 'ConditionalCheckFailedException';
}

function createDynamoStore(options) {
  const send = options.send;
  const UpdateItemCommand = options.UpdateItemCommand;
  const tableName = options.tableName;
  const S = (value) => ({ S: String(value) });
  const N = (value) => ({ N: String(value) });
  const key = (account) => ({ customer_account_id: S(account) });

  return {
    // Same LicenseArn: keep the record and refresh the form token ("repeat"). A different or no
    // LicenseArn: store the new one ("new-agreement", or "new" for a first registration).
    async recordRegistration(r) {
      const values = {
        ':now': S(r.nowIso),
        ':zero': N(0),
        ':one': N(1),
        ':h': S(r.formTokenHash),
        ':exp': S(r.formExpiresAt),
        ':ag': S(r.agreementId),
        ':pc': S(r.productCode),
        ':lic': S(r.licenseArn),
      };
      try {
        await send(new UpdateItemCommand({
          TableName: tableName,
          Key: key(r.account),
          UpdateExpression: EXPRESSIONS.registerSameLicense,
          ConditionExpression: EXPRESSIONS.sameLicenseCondition,
          ExpressionAttributeValues: values,
        }));
        return { outcome: 'repeat' };
      } catch (err) {
        if (!isConditionalFailure(err)) throw err;
      }
      const out = await send(new UpdateItemCommand({
        TableName: tableName,
        Key: key(r.account),
        UpdateExpression: EXPRESSIONS.registerNewLicense,
        ExpressionAttributeValues: values,
        ReturnValues: 'UPDATED_OLD',
      }));
      const old = (out && out.Attributes) || {};
      const previous = old.license_arn && old.license_arn.S;
      if (!previous) return { outcome: 'new' };
      // A concurrent visit with the same license can reach this second step first.
      if (previous === r.licenseArn) return { outcome: 'repeat' };
      return { outcome: 'new-agreement', previousLicenseArn: previous };
    },

    // Saves the contact details only while the form token matches and hasn't expired, then
    // removes the token, so each form works once.
    async saveDetails(d) {
      try {
        const out = await send(new UpdateItemCommand({
          TableName: tableName,
          Key: key(d.account),
          UpdateExpression: EXPRESSIONS.saveDetails,
          ConditionExpression: EXPRESSIONS.detailsCondition,
          ExpressionAttributeValues: {
            ':n': S(d.details.name),
            ':e': S(d.details.email),
            ':c': S(d.details.company),
            ':u': S(d.details.useCase),
            ':now': S(d.nowIso),
            ':h': S(d.formTokenHash),
          },
          ReturnValues: 'ALL_NEW',
        }));
        const item = (out && out.Attributes) || {};
        return {
          saved: true,
          record: {
            licenseArn: (item.license_arn && item.license_arn.S) || '',
            agreementId: (item.agreement_id && item.agreement_id.S) || '',
          },
        };
      } catch (err) {
        if (isConditionalFailure(err)) return { saved: false };
        throw err;
      }
    },
  };
}

function createAwsDeps(env) {
  const tableName = String(env.TABLE_NAME || '');
  const topicArn = String(env.TOPIC_ARN || '');
  if (!tableName || !topicArn) throw new Error('TABLE_NAME and TOPIC_ARN must be set');
  // Required here rather than at the top, so the tests never need the SDK.
  const metering = require('@aws-sdk/client-marketplace-metering');
  const dynamodb = require('@aws-sdk/client-dynamodb');
  const sns = require('@aws-sdk/client-sns');
  const meteringClient = new metering.MarketplaceMeteringClient({});
  const dynamoClient = new dynamodb.DynamoDBClient({});
  const snsClient = new sns.SNSClient({});
  return {
    config: { productCode: String(env.PRODUCT_CODE || '').trim() },
    now: () => new Date(),
    newFormToken,
    log: (entry) => console.log(JSON.stringify(entry)),
    resolveCustomer: (token) => meteringClient.send(new metering.ResolveCustomerCommand({ RegistrationToken: token })),
    notify: (subject, message) => snsClient.send(new sns.PublishCommand({ TopicArn: topicArn, Subject: subject, Message: message })),
    store: createDynamoStore({
      send: (command) => dynamoClient.send(command),
      UpdateItemCommand: dynamodb.UpdateItemCommand,
      tableName,
    }),
  };
}

let awsHandler = null;

async function handler(event) {
  if (!awsHandler) {
    try {
      awsHandler = createHandler(createAwsDeps(process.env));
    } catch (err) {
      console.log(JSON.stringify({ event: 'startup_failed', error: errorName(err) }));
      const http = (event && event.requestContext && event.requestContext.http) || {};
      return errorResponse('temporary', String(http.method || '').toUpperCase());
    }
  }
  return awsHandler(event);
}

module.exports = {
  handler,
  createHandler,
  createAwsDeps,
  createDynamoStore,
  internals: {
    CSS,
    CSP,
    LIMITS,
    FORM_TTL_MS,
    EXPRESSIONS,
    ENTITY_DISCLOSURE,
    SOURCE_LINE,
    USE_LINE,
    escapeHtml,
    cleanLine,
    cleanText,
    validateDetails,
    classifyResolveError,
    readBody,
    sha256Hex,
    newFormToken,
  },
};
