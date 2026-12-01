import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(projectRoot);

const environment = process.env.TEST_ENV ?? 'local';
dotenv.config({ path: path.resolve(projectRoot, `.env.${environment}`) });
dotenv.config({ path: path.resolve(projectRoot, '.env') });

const token = process.env.ZEPHYR_SCALE_API_TOKEN;
const baseURL = process.env.ZEPHYR_SCALE_API_BASE_URL;
if (!token || !baseURL) {
  throw new Error(
    'Set ZEPHYR_SCALE_API_TOKEN and ZEPHYR_SCALE_API_BASE_URL before running Zephyr tests.',
  );
}

const apiBase = baseURL.replace(/\/+$/, '');
const projectKey = process.env.ZEPHYR_PROJECT_KEY;
const storyKey = process.env.ZEPHYR_STORY_KEY;
const playwrightArgs = process.argv.slice(2);
if (!projectKey || !/^[A-Z][A-Z0-9_]*$/.test(projectKey)) {
  throw new Error('Set ZEPHYR_PROJECT_KEY to the confirmed Jira/Zephyr project key.');
}
if (!storyKey || !/^[A-Z][A-Z0-9_]+-\d+$/.test(storyKey)) {
  throw new Error('Set ZEPHYR_STORY_KEY to the Jira story key for this run.');
}
if (!playwrightArgs.some((arg) => !arg.startsWith('-'))) {
  throw new Error(
    'Pass a FixProof test file or directory, for example: npm run test:zephyr -- tests/fixproof/story.spec.ts',
  );
}
const cycleFolderName =
  process.env.ZEPHYR_CYCLE_FOLDER_NAME ?? 'Smoke Testing';

async function zephyrRequest(endpoint, options = {}) {
  const response = await fetch(`${apiBase}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Zephyr API request failed with HTTP ${response.status}.`);
  }

  return response.status === 204 ? undefined : response.json();
}

const folders = await zephyrRequest(
  `/folders?projectKey=${encodeURIComponent(projectKey)}&folderType=TEST_CYCLE&maxResults=1000`,
);
const folderRows = Array.isArray(folders) ? folders : (folders.values ?? []);
let cycleFolder = folderRows.find(
  (folder) => folder.name === cycleFolderName,
);
if (!cycleFolder?.id) {
  cycleFolder = await zephyrRequest('/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      projectKey,
      name: cycleFolderName,
      folderType: 'TEST_CYCLE',
    }),
  });
}
if (!cycleFolder?.id) {
  throw new Error(`Zephyr did not create or return the "${cycleFolderName}" folder.`);
}

const verifiedFolder = await zephyrRequest(
  `/folders/${encodeURIComponent(String(cycleFolder.id))}`,
);
if (
  verifiedFolder.name !== cycleFolderName ||
  verifiedFolder.folderType !== 'TEST_CYCLE'
) {
  throw new Error(`Zephyr cycle folder "${cycleFolderName}" could not be verified.`);
}

const runLabel =
  process.env.ZEPHYR_RUN_NAME ??
  process.env.GITHUB_RUN_NUMBER ??
  process.env.BUILD_NUMBER ??
  '';
const targetEnvironment = (process.env.TEST_ENV ?? 'local').toUpperCase();
const now = new Date();
const datePart = [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, '0'),
  String(now.getDate()).padStart(2, '0'),
].join('-');
const timePart = [
  String(now.getHours()).padStart(2, '0'),
  String(now.getMinutes()).padStart(2, '0'),
].join('-');
const cycleName = `${storyKey} - Authentication - ${targetEnvironment} - ${datePart} ${timePart}${runLabel ? ` - ${runLabel}` : ''}`;
const cycle = await zephyrRequest('/testcycles', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    projectKey,
    name: cycleName,
    folderId: cycleFolder.id,
    description: `Automated Playwright results for Jira story ${storyKey}; environment ${targetEnvironment}; run ${runLabel}.`,
  }),
});

if (!cycle?.key) {
  throw new Error('Zephyr did not return a key for the created test cycle.');
}

const verifiedCycle = await zephyrRequest(
  `/testcycles/${encodeURIComponent(cycle.key)}`,
);
if (verifiedCycle.key !== cycle.key) {
  throw new Error('Zephyr test cycle could not be verified after creation.');
}
if (Number(verifiedCycle.folder?.id) !== Number(cycleFolder.id)) {
  throw new Error(`Created Zephyr test cycle is not in the "${cycleFolderName}" folder.`);
}
const cycleLinks = await zephyrRequest(
  `/testcycles/${encodeURIComponent(cycle.key)}/links`,
);
if (!(cycleLinks?.issues ?? []).some((link) => String(link.issueId) === String(10038))) {
  await zephyrRequest(
    `/testcycles/${encodeURIComponent(cycle.key)}/links/issues`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ issueId: 10038 }),
    },
  );
}
const verifiedCycleLinks = await zephyrRequest(
  `/testcycles/${encodeURIComponent(cycle.key)}/links`,
);
if (!(verifiedCycleLinks?.issues ?? []).some((link) => String(link.issueId) === String(10038))) {
  throw new Error(`Created Zephyr test cycle ${cycle.key} is not linked to ${storyKey}.`);
}
console.log(`Created and verified Zephyr test cycle ${cycle.key}: ${cycleName}.`);

const playwrightCLI = path.join(
  projectRoot,
  'node_modules',
  '@playwright',
  'test',
  'cli.js',
);
const execution = spawnSync(
  process.execPath,
  [playwrightCLI, 'test', ...playwrightArgs],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      HEADLESS: process.env.HEADLESS ?? 'false',
      ZEPHYR_PROJECT_KEY: projectKey,
      ZEPHYR_TEST_CYCLE_KEY: cycle.key,
    },
  },
);

if (execution.error) {
  throw execution.error;
}

process.exitCode = execution.status ?? 1;
