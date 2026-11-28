'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const packageJson = JSON.parse(read('package.json'));
const lockJson = JSON.parse(read('package-lock.json'));

assert.strictEqual(packageJson.version, '1.9.0', 'package.json must be v1.9.0');
assert.strictEqual(lockJson.version, packageJson.version, 'lockfile root version must match package.json');
assert.strictEqual(lockJson.packages[''].version, packageJson.version, 'lockfile package version must match package.json');

const jsFiles = [
  'main.js',
  'preload.js',
  'onboarding.js',
  'src/services/speech.service.js',
  'src/services/llm.service.js',
  'src/services/cv-profile.service.js',
  'src/ui/main-window.js',
  'src/ui/settings-window.js'
];

for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true
  });
  assert.strictEqual(result.status, 0, `JavaScript syntax failed in ${file}: ${result.stderr || result.stdout}`);
}

function assertUniqueIds(file) {
  const html = read(file);
  const ids = [...html.matchAll(/\\bid=["']([^"']+)["']/g)].map(match => match[1]);
  const seen = new Set();
  const duplicates = new Set();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  assert.deepStrictEqual([...duplicates], [], `Duplicate HTML IDs in ${file}: ${[...duplicates].join(', ')}`);
}

assertUniqueIds('settings.html');
assertUniqueIds('onboarding.html');

const speech = read('src/services/speech.service.js');
assert(speech.includes('https://openrouter.ai/api/v1/audio/transcriptions'), 'OpenRouter transcription endpoint missing');
assert(speech.includes('openai/whisper-large-v3-turbo'), 'Whisper Turbo model missing');
assert(speech.includes('OPEN_MIKE_LOCAL_WHISPER'), 'Legacy local Whisper migration guard missing');
assert(speech.includes('await this.transcriptionPromise'), 'Stop-time transcription drain missing');

const llm = read('src/services/llm.service.js');
assert(llm.includes("model: this.model || process.env.OPENROUTER_MODEL || 'openrouter/free'"), 'OpenRouter free router default missing');
assert((llm.match(/const response = await this.executeRequest\(modelRequest\);/g) || []).length === 2, 'Both non-streaming LLM response declarations must be fixed');
assert(llm.includes('CV PROFILE:'), 'CV context injection missing');

const main = read('main.js');
for (const channel of ['upload-cv-profile', 'get-cv-profile', 'clear-cv-profile']) {
  assert(main.includes(channel), `Missing CV IPC channel: ${channel}`);
}

const settings = read('settings.html');
assert.strictEqual((settings.match(/id=["']openrouterModel["']/g) || []).length, 1, 'OpenRouter model field must exist exactly once');
assert(settings.includes('uploadCVButton'), 'CV upload control missing');

console.log('Open Mike 1.9.0 smoke checks passed.');
console.log(`Checked ${jsFiles.length} JavaScript files, HTML IDs, package versions, OpenRouter STT, LLM, and CV wiring.`);
