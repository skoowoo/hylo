const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function settings(mode, resolvedMode) {
  const writes = [];
  const context = {
    localStorage: {getItem() { return null; }},
    window: {hyloAppearance: {
      preferences: {mode, lightTheme: 'paper', darkTheme: 'default-dark'},
      snapshot: {theme: {mode: resolvedMode}},
      set(patch) { writes.push(JSON.parse(JSON.stringify(patch))); return Promise.resolve(); },
    }},
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(__dirname + '/settings_appearance.js', 'utf8'), context);
  return {settings: context.settingsAppearanceTab(), writes};
}

test('selecting Nord from light appearance saves and applies dark appearance atomically', async () => {
  const env = settings('light', 'light');
  await env.settings.selectTheme({id: 'nord', mode: 'dark'});
  assert.deepEqual(env.writes, [{darkTheme: 'nord', mode: 'dark'}]);
  assert.equal(env.settings.appearanceBusy, false);
});

test('selecting a light theme from system dark appearance applies light appearance', async () => {
  const env = settings('system', 'dark');
  await env.settings.selectTheme({id: 'paper', mode: 'light'});
  assert.deepEqual(env.writes, [{lightTheme: 'paper', mode: 'light'}]);
});

test('selecting a theme in the active appearance preserves system following', async () => {
  const env = settings('system', 'dark');
  await env.settings.selectTheme({id: 'nord', mode: 'dark'});
  assert.deepEqual(env.writes, [{darkTheme: 'nord'}]);
});

test('theme rails scroll horizontally and honor reduced motion without changing appearance', () => {
  for (const reduced of [false,true]) {
    const calls=[];
    const context={localStorage:{getItem(){return null;}},window:{
      matchMedia(){return {matches:reduced};},
      hyloAppearance:{preferences:{},set(){assert.fail('scroll must not save appearance');}},
    }};
    vm.createContext(context);
    vm.runInContext(fs.readFileSync(__dirname+'/settings_appearance.js','utf8'),context);
    const state=context.settingsAppearanceTab();
    const rail={clientWidth:400,scrollBy(options){calls.push(JSON.parse(JSON.stringify(options)));}};
    state.scrollThemes(rail,1);state.scrollThemes(rail,-1);
    assert.deepEqual(calls,[{left:320,behavior:reduced?'instant':'smooth'},{left:-320,behavior:reduced?'instant':'smooth'}]);
  }
});
