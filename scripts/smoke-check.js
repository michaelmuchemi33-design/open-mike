'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const packageJson = JSON.parse(read('package.json'));
const lockJson = JSON.parse(read('package-lock.json'));

assert.strictEqual(packageJson.version, '1.9.1', 'package.json must be v1.9.1');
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
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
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
assert(llm.includes("model: selectedModel"), 'OpenRouter model routing missing');
assert(llm.includes("selectedModel !== 'openrouter/free'"), 'Free router should choose its own providers');
assert((llm.match(/const response = await this.executeRequest\(modelRequest\);/g) || []).length === 2, 'Both non-streaming LLM response declarations must be fixed');
assert(llm.includes('CV PROFILE:'), 'CV context injection missing');

const main = read('main.js');
for (const channel of ['upload-cv-profile', 'get-cv-profile', 'clear-cv-profile']) {
  assert(main.includes(channel), `Missing CV IPC channel: ${channel}`);
}

const windowManager = read('src/managers/window.manager.js');
assert(windowManager.includes("window.setAlwaysOnTop(true, level)"), 'Visible overlay must be pinned above browser windows');
assert(windowManager.includes("window.setContentProtection(false)"), 'Overlay must remain visible in screen capture');
assert(windowManager.includes('win.showInactive()'), 'Overlay should not steal browser keyboard focus');
assert(windowManager.includes("const level = process.platform === 'win32' ? 'screen-saver' : 'floating'"), 'Windows overlay topmost level missing');
const recordingStart = windowManager.indexOf('  handleRecordingStarted() {');
const recordingEnd = windowManager.indexOf('  handleRecordingStopped()', recordingStart);
assert(recordingStart >= 0 && recordingEnd > recordingStart, 'Recording handler missing');
assert(!windowManager.slice(recordingStart, recordingEnd).includes('showChatWindow'), 'Recording must not open the large chat window');
assert(windowManager.includes('this.isOverlayWindowType(type)'), 'Overlay window type separation missing');

const mainSource = read('main.js');
assert(mainSource.includes("WHISPER_RESPONSE_TARGET || 'overlay'"), 'Overlay-only voice response default missing');
assert(mainSource.includes('getVoiceResponseTarget()'), 'Voice response target selection missing');
assert(mainSource.includes('compact overlay retained'), 'Global mic shortcut must retain the compact overlay');

const settings = read('settings.html');
assert.strictEqual((settings.match(/id=["']openrouterModel["']/g) || []).length, 1, 'OpenRouter model field must exist exactly once');
assert(settings.includes('uploadCVButton'), 'CV upload control missing');
assert(settings.includes('id="testOpenRouterButton"'), 'OpenRouter connection test button missing');
assert(settings.includes('<option value="overlay" selected>Floating overlay only</option>'), 'Overlay-only response target must be the default');

console.log('Open Mike 1.9.1 smoke checks passed.');
console.log(`Checked ${jsFiles.length} JavaScript files, HTML IDs, package versions, OpenRouter STT, LLM, CV wiring, and visible overlay behaviour.`);
