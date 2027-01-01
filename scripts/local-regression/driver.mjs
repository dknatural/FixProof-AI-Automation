import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function stageFonts(repository, setup) {
  const cache = join(repository, '.next/dev/static');
  const fonts = {};
  for (const [name, stem] of [['Geist', 'geist_'], ['Geist Mono', 'geist_mono_']]) {
    const chunks = readdirSync(join(cache, 'chunks'));
    const source = chunks.find((file) => file.includes('_google_' + stem) &&
      (name !== 'Geist' || !file.includes('_google_geist_mono_')) && file.endsWith('.single.css'));
    assert.ok(source, 'Cached font stylesheet missing for ' + name);
    const css = readFileSync(join(cache, 'chunks', source), 'utf8');
    const faces = css.match(/@font-face\s*{[^}]*}/g) ?? [];
    const translated = faces.flatMap((face) => {
      const asset = face.match(/url\("\.\.\/media\/([^"]+\.woff2)"\)/)?.[1];
      if (!asset) return [];
      cpSync(join(cache, 'media', asset), join(setup, asset));
      const subset = asset.includes('-s.p.') ? '/* latin */\n' : '/* other */\n';
      return [subset + face.replace(/\.\.\/media\/[^"]+/, '/setup/' + asset).replace(/url\("([^"]+)"\)/, 'url($1)')];
    });
    assert.ok(translated.some((face) => face.startsWith('/* latin */')), 'Cached Latin font missing for ' + name);
    fonts[name] = translated.join('\n');
  }
  writeFileSync(join(setup, 'fonts.cjs'), [
    'const fonts = ' + JSON.stringify(fonts) + ';',
    'module.exports = new Proxy({}, { get: (_, url) => fonts[new URL(url).searchParams.get("family").split(":")[0]] });',
  ].join('\n'));
}

function historicalSelection() {
  const titles = [
    'AC-02 validates successful login with valid credentials @smoke @regression @authentication',
    'AC-06 validates session persistence after browser refresh @smoke @regression @authentication',
    'AC-07 validates successful logout @smoke @regression @authentication',
    'AC-08 validates unauthorized dashboard access @security @authentication',
    'AC-09 validates unauthorized investigation API access @security @api',
    'AC-01 and AC-02 show the signup flow and required controls',
    'AC-04, AC-05, AC-06 and AC-22 validate required fields and password rules',
    'AC-07 prevents submitting mismatched passwords',
    'AC-10 and AC-11 open Terms and Conditions and preserve form progress',
    'AC-10 and AC-11 open Privacy Policy and preserve form progress',
    'AC-17 preserves an explicit skipped-test reason',
  ];
  return ['--grep', '(?:' + titles.map((title) => title.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('|') + ')$'];
}

export async function runRegression(options) {
  const run = process.env.FIXPROOF_REGRESSION_RUN;
  let phase = 'host setup and isolation checks';
  let runtime;
  try {
    await runIsolatedRegression(options, (name, command) => { runtime = name; phase = command; });
  } catch (error) {
    // Docker wrapper errors can include the complete create command, including its password.
    const locations = [...String(error?.stack ?? '').matchAll(/^\s+at [^\r\n]*[\\/](driver\.mjs:\d+:\d+)\)?\r?$/gm)]
      .map((match) => match[1]);
    const details = [error?.name, error?.code, error?.status, error?.signal].filter((value) => value != null);
    const stderr = phase === 'docker create' ? dockerCreateStderr(error, options.pgPassword) : undefined;
    const diagnostic = [`Lifecycle failure at ${phase}: ${details.join(' ')}`, ...locations,
      ...(stderr ? ['Docker stderr: ' + stderr] : [])].join('\n');
    console.error(diagnostic);
    try {
      if (run) appendFileSync(join(run, 'lifecycle-diagnostics.log'), diagnostic + '\n');
    } catch (writeError) {
      console.error('Could not save lifecycle diagnostics: ' + writeError.code);
    }
    throw error;
  } finally {
    if (runtime) {
      const { docker } = options;
      const owned = docker(['ps', '-a', '--filter', 'name=^/' + runtime + '$', '--format', '{{.Names}}']);
      if (owned === runtime) docker(['rm', '-f', runtime]);
    }
  }
}

function dockerCreateStderr(error, password) {
  if (typeof error?.stderr !== 'string' && !Buffer.isBuffer(error?.stderr)) return;
  let text = String(error.stderr)
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
  if (password) {
    for (const value of new Set([password, encodeURIComponent(password)])) {
      text = text.replaceAll(value, '[redacted]');
    }
  }
  return text.trim().slice(0, 4000);
}

function runIsolatedRegression({ database, network, auth, mail, certificate, repository, pgPassword, providerMock, docker }, setPhase) {
  const run = process.env.FIXPROOF_REGRESSION_RUN;
  const automation = process.env.FIXPROOF_REGRESSION_AUTOMATION;
  assert.ok(run && automation);
  const setup = join(run, 'setup');
  const evidence = join(run, 'results');
  mkdirSync(setup);
  mkdirSync(evidence);
  cpSync(join(automation, 'scripts/local-regression/runtime.mjs'), join(setup, 'runtime.mjs'));
  cpSync(certificate, join(setup, 'supabase-ca.crt'));
  writeFileSync(join(setup, 'mock-provider.cjs'), providerMock);
  writeFileSync(join(setup, 'selection.json'), JSON.stringify(historicalSelection()));
  stageFonts(repository, setup);
  for (const file of ['next.config.ts', 'tsconfig.json']) {
    cpSync(join(repository, file), join(setup, file));
  }
  writeFileSync(join(setup, 'local-regression.config.ts'), [
    "import { defineConfig } from '@playwright/test';",
    "import base from './playwright.config';",
    "const output = process.env.FIXPROOF_RESULT_DIRECTORY;",
    "export default defineConfig({ ...base, outputDir: output + '/artifacts', reporter: [",
    "  ['list'], ['html', { outputFolder: output + '/html', open: 'never' }],",
    "  ['json', { outputFile: output + '/results.json' }],",
    "  ['junit', { outputFile: output + '/junit.xml' }],",
    "  ['allure-playwright', { outputFolder: output + '/allure-results' }],",
    "] });",
  ].join('\n'));

  const project = database.replace(/^supabase_db_/, '');
  const proxy = project + '-proxy';
  const runtime = project + '-regression';
  const inspect = (name) => JSON.parse(docker(['inspect', name]))[0];
  const isolated = JSON.parse(docker(['network', 'inspect', network]))[0];
  assert.equal(isolated.Internal, true);
  assert.equal(isolated.EnableIPv6, false);
  assert.equal(inspect(proxy).Name, '/' + proxy);
  docker(['stop', proxy]);
  docker(['network', 'disconnect', network, proxy]);
  const members = JSON.parse(docker(['network', 'inspect', network]))[0].Containers;
  assert.deepEqual(Object.values(members).map((member) => member.Name).sort(), [database, auth, mail].sort());
  for (const name of [database, auth, mail]) {
    const container = inspect(name);
    const attachments = Object.values(container.NetworkSettings.Networks);
    assert.deepEqual(attachments.map((attachment) => attachment.NetworkID), [network]);
    assert.equal(Object.values(container.NetworkSettings.Ports ?? {}).flat().filter(Boolean).length, 0);
    const routes = docker(['exec', name, 'cat', '/proc/net/route']);
    assert.ok(!routes.split('\n').some((line) => line.trim().split(/\s+/)[1] === '00000000'));
  }
  if (['Billing', 'Full', 'WorkspaceCheck', 'Gaps', 'Commercial', 'CommercialCore'].includes(process.env.FIXPROOF_REGRESSION_MODE)) {
    setPhase(runtime, 'disposable sandbox billing fixture');
    assert.match(database, /^supabase_db_fixproof-recovery-[a-f0-9]{12}$/);
    docker(['exec', '-i', database, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1',
      '-U', 'supabase_admin', '-d', 'postgres'], readFileSync(join(repository, 'database/billing-sandbox.sql'), 'utf8'));
    cpSync(join(automation, 'scripts/local-regression/mock-stripe.cjs'), join(setup, 'mock-stripe.cjs'));
    cpSync(join(automation, 'scripts/local-regression/mock-repair.cjs'), join(setup, 'mock-repair.cjs'));
  }
  const mounts = [
    [setup, '/setup', true], [evidence, '/evidence', false],
    ...['src', 'public'].map((dir) => [join(repository, dir), '/work/app/' + dir, true]),
    ...['src', 'tests', 'config', 'playwright.config.ts'].map((dir) => [join(automation, dir), '/work/automation/' + dir, true]),
  ].flatMap(([from, to, readOnly]) => ['--mount', 'type=bind,src=' + from + ',dst=' + to + (readOnly ? ',readonly' : '')]);
  const env = {
    LOCAL_DATABASE: database,
    LOCAL_AUTH: auth,
    LOCAL_MAIL: mail,
    LOCAL_DATABASE_PASSWORD: pgPassword,
    LOCAL_REGRESSION_MODE: process.env.FIXPROOF_REGRESSION_MODE,
  };
  setPhase(runtime, 'docker create');
  docker(['create', '--pull=never', '--name', runtime, '--network', network, '--dns', '127.0.0.1',
    '--cap-drop=ALL', '--security-opt=no-new-privileges', '--shm-size=1g', ...mounts,
    ...Object.keys(env).flatMap((name) => ['--env', name]),
    'fixproof-local-regression:playwright-1.65.1', 'sh', '-ec',
    'cp /setup/next.config.ts /setup/tsconfig.json /work/app/; mkdir -p /work/app/certs; cp /setup/supabase-ca.crt /work/app/certs/; cp /setup/local-regression.config.ts /work/automation/; exec node /setup/runtime.mjs',
  ].map((argument, index, args) => args[index - 1] === '--env' ? argument + '=' + env[argument] : argument));
  setPhase(runtime, 'runtime isolation checks');
  const container = inspect(runtime);
  assert.equal(container.HostConfig.NetworkMode, network);
  assert.equal(Object.keys(container.HostConfig.PortBindings ?? {}).length, 0);
  setPhase(runtime, 'docker start -a');
  const result = spawnSync('docker', ['start', '-a', runtime], { stdio: 'inherit', timeout: 900000 });
  if (result.status !== 0) {
    setPhase(runtime, `docker start -a (exit=${result.status}, signal=${result.signal}, spawnError=${result.error?.code ?? 'none'})`);
  }
  assert.equal(result.status, 0);
  if (['Gaps', 'Full', 'Commercial', 'CommercialCore'].includes(process.env.FIXPROOF_REGRESSION_MODE)) {
    setPhase(runtime, 'verify disposable customer accounting');
    const ids = JSON.parse(readFileSync(join(evidence, 'scenario-ids.json'), 'utf8'));
    assert.equal(new Set(ids).size, 3);
    for (const id of ids) assert.match(id, /^[a-f0-9-]{36}$/);
    const [owner, renewal, canceled] = ids;
    const totals = docker(['exec', '-i', database, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1',
      '-U', 'supabase_admin', '-d', 'postgres'], `
      SELECT count(*), count(*) FILTER (WHERE r.customer_id='${owner}' AND r.status='completed'
        AND e.input_tokens=1 AND e.output_tokens=1 AND e.estimated_cost_usd>0)
      FROM fixproof_private.ai_usage_events e JOIN fixproof_private.ai_budget_reservations r ON r.id=e.reservation_id;
      SELECT count(*) FROM fixproof_private.sandbox_billing WHERE customer_id='${renewal}'
        AND paid_invoice_id LIKE 'in_renewed_%' AND paid_until>now() AND grace_until IS NULL AND paid_refunded;
      SELECT count(*) FROM fixproof_private.sandbox_billing WHERE customer_id='${canceled}' AND paid_until<now();
    `);
    assert.equal(totals.replaceAll('\r', ''), '5|5\n1\n1');
    writeFileSync(join(evidence, 'accounting.txt'), 'PASS five owner usage records, renewal and cancellation\n');
  }
}
