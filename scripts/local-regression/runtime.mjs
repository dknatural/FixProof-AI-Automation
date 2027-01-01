import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createServer as createTcpServer, connect } from 'node:net';
import { appendFileSync, cpSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const origin = 'http://127.0.0.1:3000';
const billingOrigin = 'http://127.0.0.1:3001';
const authOrigin = 'http://127.0.0.1:55421';
const counter = '/evidence/provider-calls.txt';
const authUpstream = 'http://' + process.env.LOCAL_AUTH + ':9999';
const { confirmation } = await import('/work/automation/tests/fixtures/mail.cjs');
const key = 'isolated-regression-publishable-key';
let app;
let billingApp;
let stage = 'network isolation';

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject).listen(port, '127.0.0.1', resolve);
  });
}

async function waitFor(label, check) {
  let lastObservation = 'condition not met';
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      const result = await check((observation) => { lastObservation = observation; });
      if (result) return result;
    } catch (error) {
      lastObservation = error?.cause?.code ?? error?.code ?? error?.name ?? 'exception without an error code';
    }
    await delay(1000);
  }
  const error = new Error('Readiness check timed out');
  error.readiness = `${label}: ${lastObservation}`;
  throw error;
}

function fetchLocal(url, options = {}) {
  return fetch(url, { redirect: 'error', signal: AbortSignal.timeout(5000), ...options });
}

function post(base, path, data, headers = {}) {
  return fetchLocal(base + path, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(data),
  });
}

const gateway = createServer(async (request, response) => {
  const route = request.url?.split('?')[0];
  if (['/auth/v1/token', '/auth/v1/user', '/auth/v1/logout'].includes(route)) {
    response.once('finish', () => {
      appendFileSync('/evidence/auth-requests.log',
        [request.method, route, response.statusCode, request.headers.origin === origin ? 'loopback-origin' : 'no-matching-origin'].join(' ') + '\n');
    });
  }
  try {
    if (!request.url?.startsWith('/auth/v1/')) {
      response.writeHead(404).end();
      return;
    }
    if (request.headers.origin) {
      if (request.headers.origin !== origin && !(billingApp && request.headers.origin === billingOrigin)) {
        response.writeHead(403).end();
        return;
      }
      response.setHeader('access-control-allow-origin', request.headers.origin);
      response.setHeader('vary', 'Origin');
      if (request.method === 'OPTIONS') {
        response.setHeader('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS');
        response.setHeader('access-control-allow-headers', 'authorization, apikey, content-type, x-client-info, x-supabase-api-version');
        response.writeHead(204).end();
        return;
      }
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const headers = {};
    for (const name of ['authorization', 'content-type', 'x-supabase-api-version']) {
      const value = request.headers[name];
      if (value && value !== 'Bearer ' + key) headers[name] = value;
    }
    const upstream = await fetchLocal(authUpstream + request.url.slice('/auth/v1'.length), {
      method: request.method,
      headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    response.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') ?? 'application/json' });
    response.end(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    response.writeHead(502).end();
  }
});

const database = createTcpServer((client) => {
  const upstream = connect(5432, process.env.LOCAL_DATABASE);
  client.on('error', () => upstream.destroy());
  upstream.on('error', () => client.destroy());
  client.pipe(upstream).pipe(client);
});

async function provision() {
  const email = randomUUID() + '@example.com';
  const password = 'Local-Aa!' + randomBytes(12).toString('hex');
  const signup = await post(origin, '/api/auth/signup', {
    fullName: 'Synthetic Customer', acceptedTerms: true, termsVersion: '1.0', privacyVersion: '1.0',
    email, password, confirmPassword: password,
  });
  assert.equal(signup.status, 202);
  const tokenHash = await waitFor('synthetic confirmation email and token', () => confirmation(email));
  assert.equal((await post(origin, '/auth/confirm', { tokenHash })).status, 200);
  const login = await post(authOrigin, '/auth/v1/token?grant_type=password', { email, password });
  assert.equal(login.status, 200);
  const { access_token, user } = await login.json();
  assert.ok(access_token && user.email_confirmed_at);
  return { email, password, id: user.id };
}

function waitForApp(path) {
  return waitFor(`Next.js ${path}`, async (observe) => {
    if (app.exitCode !== null) {
      observe(`Next.js exited with ${app.exitCode}`);
      return false;
    }
    const response = await fetchLocal(origin + path);
    observe(`HTTP ${response.status}`);
    return response.ok;
  });
}

async function runPlaywright(directory, selection, expected, env, expectedFiles) {
  mkdirSync('/evidence/' + directory, { recursive: true });
  const args = [
    'node_modules/@playwright/test/cli.js', 'test', '--config', 'local-regression.config.ts',
    '--project=chromium', '--workers=1', '--retries=0', ...selection,
  ];
  const options = {
    cwd: '/work/automation',
    env: { ...env, FIXPROOF_RESULT_DIRECTORY: '/evidence/' + directory },
  };
  // Playwright and Next.js need the Auth and database callbacks in this process.
  // Waiting synchronously on Playwright prevents those callbacks from running.
  function run(args, capture) {
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, args, {
        ...options, stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
      });
      let output = '';
      child.stdout?.on('data', (chunk) => { output += chunk; });
      child.once('error', reject);
      child.once('close', (code, signal) => {
        if (code === 0) resolve(output);
        else reject(new Error('Playwright exited with ' + (code ?? signal)));
      });
    });
  }
  const listing = await run([...args, '--list', '--reporter=list'], true);
  const inventory = listing.match(/Total: (\d+) tests? in (\d+) files?/);
  assert.equal(Number(inventory?.[1]), expected);
  if (expectedFiles !== undefined) assert.equal(Number(inventory?.[2]), expectedFiles);
  await run(args, false);
  const { stats } = JSON.parse(readFileSync('/evidence/' + directory + '/results.json', 'utf8'));
  assert.equal(stats.expected, expected);
  assert.equal(stats.unexpected + stats.skipped + stats.flaky, 0);
}

try {
  const routes = readFileSync('/proc/net/route', 'utf8');
  assert.ok(!routes.split('\n').some((line) => line.trim().split(/\s+/)[1] === '00000000'));
  const { chromium } = await import('/work/automation/node_modules/playwright/index.mjs');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await assert.rejects(page.goto('http://192.0.2.1/', { timeout: 5000 }), /ERR_(ADDRESS_UNREACHABLE|NETWORK_UNREACHABLE|CONNECTION_TIMED_OUT|CONNECTION_REFUSED)/);
  } finally {
    await browser.close();
  }
  await assert.rejects(fetchLocal('http://192.0.2.1/'));
  console.log('PASS runtime has no IPv4 default route and Node and Chromium cannot reach the external test address');

  stage = 'local Auth and PostgreSQL gateways';
  await listen(gateway, 55421);
  await listen(database, 55422);
  assert.ok((await fetchLocal(authOrigin + '/auth/v1/health')).ok);

  stage = 'provider mock and frozen Next.js UI';
  writeFileSync(counter, '');
  const appEnv = {
    FIXPROOF_PASSWORD_RECOVERY: '1',
    FIXPROOF_PASSWORD_RECOVERY_ORIGIN: origin,
    PATH: process.env.PATH,
    NODE_ENV: 'development',
    NEXT_TELEMETRY_DISABLED: '1',
    NEXT_FONT_GOOGLE_MOCKED_RESPONSES: '/setup/fonts.cjs',
    NEXT_PUBLIC_SUPABASE_URL: authOrigin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
    FIXPROOF_DATABASE_URL: 'postgres://fixproof_backend:' + process.env.LOCAL_DATABASE_PASSWORD + '@localhost:55422/postgres',
    FIXPROOF_LOCAL_REGISTRATION: 'true',
    TESTGEN_AI_ENABLED: 'true',
    REGISTRATION_RATE_LIMIT_SECRET: randomBytes(48).toString('hex'),
    OPENAI_API_KEY: 'disposable-mock-only',
    OPENAI_MODEL: 'mock-local',
    NODE_OPTIONS: '--require=/setup/mock-provider.cjs',
    FIXPROOF_TEST_PROVIDER_CALLS: counter,
  };
  execFileSync(process.execPath, ['-e', "fetch('https://api.openai.com/v1/responses').then(async r => { if ((await r.json()).status !== 'completed') process.exit(1) })"], { env: appEnv });
  assert.equal(readFileSync(counter, 'utf8'), 'mock\n');
  // Billing enables a login gate on /. Keep the public workspace unchanged.
  let webhookSecret;
  const extended = ['Gaps', 'Full', 'Commercial', 'CommercialCore'].includes(process.env.LOCAL_REGRESSION_MODE);
  if (extended) appEnv.NODE_OPTIONS += ' --require=/setup/mock-repair.cjs';
  if (extended || ['Billing', 'WorkspaceCheck'].includes(process.env.LOCAL_REGRESSION_MODE)) {
    const cwd = '/work/billing';
    mkdirSync(cwd);
    for (const file of ['src', 'public', 'certs', 'package.json', 'package-lock.json', 'next.config.ts', 'tsconfig.json']) {
      cpSync('/work/app/' + file, cwd + '/' + file, { recursive: true });
    }
    symlinkSync('/work/app/node_modules', cwd + '/node_modules', 'dir');
    webhookSecret = 'whsec_' + randomBytes(32).toString('hex');
    const billingEnv = {
      ...appEnv,
      NODE_OPTIONS: appEnv.NODE_OPTIONS + ' --require=/setup/mock-stripe.cjs',
      FIXPROOF_STRIPE_SANDBOX: 'true',
      FIXPROOF_STRIPE_LOCAL_ORIGIN: billingOrigin,
      FIXPROOF_STRIPE_TEST_KEY: 'sk_test_local_mock',
      FIXPROOF_STRIPE_WEBHOOK_SECRET: webhookSecret,
      FIXPROOF_STRIPE_MONTHLY_PRICE_ID: 'price_month',
      FIXPROOF_STRIPE_ANNUAL_PRICE_ID: 'price_year',
      FIXPROOF_STRIPE_PORTAL_CONFIGURATION_ID: 'bpc_local',
    };
    billingApp = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--webpack', '-H', '127.0.0.1', '-p', '3001'], {
      cwd, env: billingEnv, stdio: 'ignore',
    });
    await waitFor('billing login', async () => (await fetchLocal(billingOrigin + '/login')).ok);
  }
  app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--webpack', '-H', '127.0.0.1', '-p', '3000'], {
    cwd: '/work/app', env: appEnv, stdio: 'ignore',
  });
  await waitForApp('/login');
  assert.ok((await fetchLocal(origin + '/signup')).ok);
  // Login lands on the public workspace. Compile and check that route before
  // using browser assertions to measure the authenticated navigation.
  await waitForApp('/');

  stage = 'two confirmed synthetic customers';
  const primary = await provision();
  const secondary = await provision();
  console.log('PASS local Next.js, Auth, provider mock and two independently confirmed customer logins');

  const testEnv = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    PLAYWRIGHT_BROWSERS_PATH: '/ms-playwright',
    TEST_ENV: 'local',
    BASE_URL: origin,
    API_BASE_URL: origin + '/api',
    FIXPROOF_CUSTOMER_EMAIL: primary.email,
    FIXPROOF_CUSTOMER_PASSWORD: primary.password,
    FIXPROOF_SECONDARY_CUSTOMER_EMAIL: secondary.email,
    FIXPROOF_SECONDARY_CUSTOMER_PASSWORD: secondary.password,
    FIXPROOF_TEST_PROVIDER_CALLS: counter,
    FIXPROOF_LOCAL_ISOLATION_VERIFIED: 'true',
    LOCAL_WEBHOOK_SECRET: webhookSecret,
    LOCAL_MAIL: process.env.LOCAL_MAIL,
  };
  if (extended) {
    const renewal = await provision();
    const cancel = await provision();
    testEnv.LOCAL_AI_ACCOUNT = JSON.stringify(secondary);
    testEnv.LOCAL_RENEW_ACCOUNT = JSON.stringify(renewal);
    testEnv.LOCAL_CANCEL_ACCOUNT = JSON.stringify(cancel);
    writeFileSync('/evidence/scenario-ids.json', JSON.stringify([secondary.id, renewal.id, cancel.id]));
  }
  if (process.env.LOCAL_REGRESSION_MODE === 'CommercialCore') {
    stage = 'commercial login and paid accounting';
    await runPlaywright('commercial-core', ['--grep', 'AC-02 validates successful login|L09-01|L12-0[45]'], 4, testEnv, 2);
    assert.equal(readFileSync(counter, 'utf8'), 'mock\n'.repeat(6));
  } else if (process.env.LOCAL_REGRESSION_MODE === 'Commercial') {
    stage = 'commercial readiness';
    await runPlaywright('commercial', ['fpai([239]|1[0-3])-|paid-access|commercial-recovery'], 39, testEnv, 9);
    assert.equal(readFileSync(counter, 'utf8'), 'mock\n'.repeat(6));
  } else if (process.env.LOCAL_REGRESSION_MODE === 'Gaps') {
    stage = 'registration, reporting and paid access';
    await runPlaywright('gaps', ['--grep', 'L03-01|L05-01|L09-01|L11-05|L12-0[45]|AC-10 and AC-11 open|AC-18 does not invent|FPAI-8 AC-01|FPAI-14 L14'], 13, testEnv, 7);
    assert.equal(readFileSync(counter, 'utf8'), 'mock\n'.repeat(6));
  } else if (process.env.LOCAL_REGRESSION_MODE === 'Security') {
    stage = 'unauthenticated investigation checks';
    await runPlaywright('security', [
      'tests/fixproof/fpai2-authentication.spec.ts',
      'tests/fixproof/fpai9-security-quotas.spec.ts',
      '--grep', 'AC-09 validates unauthorized investigation API access|FPAI-9 AC-01 rejects an unauthenticated investigation request',
    ], 2, testEnv, 2);
    assert.equal(readFileSync(counter, 'utf8'), 'mock\n');
    console.log('PASS both unauthenticated investigation cases, exact HTTP 401 and zero additional provider calls');
  } else if (process.env.LOCAL_REGRESSION_MODE === 'Coverage') {
    stage = 'coverage assertion checks';
    await runPlaywright('coverage', [
      '--grep', 'AC-07 prevents submitting|AC-01 parses supported|AC-09 filter and restore|AC-17 preserves|FPAI-8 AC-01',
    ], 6, testEnv, 5);
    assert.equal(readFileSync(counter, 'utf8'), 'mock\n');
  } else if (process.env.LOCAL_REGRESSION_MODE === 'WorkspaceCheck') {
    stage = 'billing and public workspace compatibility';
    await runPlaywright('workspace', ['fpai(1[0-4]|[4-8])-|smoke.spec.ts'], 38, testEnv, 11);
    assert.equal(readFileSync(counter, 'utf8'), 'mock\n');
  } else if (process.env.LOCAL_REGRESSION_MODE === 'Billing') {
    stage = 'billing and support';
    await runPlaywright('billing', ['fpai1[0-4]-'], 18, testEnv, 5);
    assert.equal(readFileSync(counter, 'utf8'), 'mock\n');
  } else if (process.env.LOCAL_REGRESSION_MODE === 'Full') {
    stage = 'full Chromium baseline';
    try {
      await runPlaywright('full', [], 62, testEnv, 16);
      assert.equal(readFileSync(counter, 'utf8'), 'mock\n'.repeat(6));
    } finally {
      const calls = readFileSync(counter, 'utf8').split('\n').filter(Boolean).length;
      console.log('Provider mock calls: ' + calls + ' total; ' + (calls - 1) + ' during regression');
    }
  } else {
    stage = 'FPAI-9 AC-01';
    await runPlaywright('security', ['tests/fixproof/fpai9-security-quotas.spec.ts'], 1, testEnv);
    assert.equal(readFileSync(counter, 'utf8'), 'mock\n');
    console.log('PASS FPAI-9 AC-01, exact HTTP 401 and zero additional provider calls');

    if (process.env.LOCAL_REGRESSION_MODE === 'Targeted') {
      stage = '11 historical failures';
      const selection = JSON.parse(readFileSync('/setup/selection.json', 'utf8'));
      await runPlaywright('targeted', selection, 11, testEnv);
    } else {
      const authentication = 'tests/fixproof/fpai2-authentication.spec.ts';
      stage = 'FPAI-2 AC-02';
      await runPlaywright('login', [authentication, '--grep', 'AC-02 validates successful login'], 1, testEnv);
      const failures = [];
      for (const [directory, criterion, title] of [
        ['refresh', 'AC-06', 'validates session persistence'],
        ['logout', 'AC-07', 'validates successful logout'],
      ]) {
        stage = 'FPAI-2 ' + criterion;
        try {
          await runPlaywright(directory, [authentication, '--grep', criterion + ' ' + title], 1, testEnv);
        } catch {
          failures.push(criterion);
        }
      }
      stage = 'focused authentication verification';
      assert.equal(failures.length, 0, 'Focused failures: ' + failures.join(', '));
    }
  }
} catch (error) {
  console.error('Local regression stopped at: ' + stage + (error?.code ? ' (' + error.code + ')' : ''));
  const details = [error?.name, error?.code, error?.cause?.code, error?.readiness,
    Number.isFinite(error?.actual) ? `actual=${error.actual}` : undefined,
    Number.isFinite(error?.expected) ? `expected=${error.expected}` : undefined,
    Number.isInteger(error?.status) ? `exit=${error.status}` : undefined,
    error?.signal ? `signal=${error.signal}` : undefined].filter((value) => value != null);
  // Leave out arbitrary exception text, request data and assertion values that may contain secrets.
  const locations = [...String(error?.stack ?? '').matchAll(/^\s+at [^\r\n]*[\\/](runtime\.mjs:\d+:\d+)\)?\r?$/gm)]
    .map((match) => match[1]);
  const diagnostic = [`Runtime failure at ${stage}: ${details.join(' ')}`, ...locations].join('\n');
  console.error(diagnostic);
  try {
    appendFileSync('/evidence/lifecycle-runtime.log', diagnostic + '\n');
  } catch (writeError) {
    console.error('Could not save runtime diagnostics: ' + writeError.code);
  }
  process.exitCode = 1;
} finally {
  app?.kill();
  billingApp?.kill();
  gateway.closeAllConnections();
  gateway.close();
  database.close();
}
