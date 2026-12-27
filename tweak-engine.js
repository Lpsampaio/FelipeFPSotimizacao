const REGISTRY_HIVES = {
  HKCC: 'CurrentConfig',
  HKCR: 'ClassesRoot',
  HKCU: 'CurrentUser',
  HKLM: 'LocalMachine',
  HKU: 'Users'
};

const REGISTRY_KINDS = new Set([
  'REG_BINARY', 'REG_DWORD', 'REG_EXPAND_SZ', 'REG_MULTI_SZ', 'REG_QWORD', 'REG_SZ', 'REG_NONE'
]);

function splitCommandChain(command) {
  const parts = [];
  let start = 0;
  let quote = '';
  for (let index = 0; index < command.length; index++) {
    const character = command[index];
    if (character === quote) {
      quote = '';
    } else if (!quote && (character === '"' || character === "'")) {
      quote = character;
    } else if (!quote && command.slice(index, index + 2) === '&&') {
      parts.push(command.slice(start, index).trim());
      start = index + 2;
      index++;
    }
  }
  parts.push(command.slice(start).trim());
  return parts.filter(Boolean);
}

function tokenize(command) {
  const tokens = command.match(/"(?:[^"]*)"|'(?:[^']*)'|\S+/g) || [];
  return tokens.map(token => {
    if ((token.startsWith('"') && token.endsWith('"')) ||
        (token.startsWith("'") && token.endsWith("'"))) {
      return token.slice(1, -1);
    }
    return token;
  });
}

function parseRegistryCommand(command) {
  const tokens = tokenize(command);
  if (tokens.length < 4 || tokens[0].toLowerCase() !== 'reg') return null;
  const operation = tokens[1].toLowerCase();
  if (operation !== 'add' && operation !== 'delete') return null;

  const location = tokens[2].match(/^(HKCC|HKCR|HKCU|HKLM|HKU)\\(.+)$/i);
  if (!location) return null;

  let name = null;
  let kind = 'REG_SZ';
  let data = null;
  for (let index = 3; index < tokens.length; index++) {
    const token = tokens[index].toLowerCase();
    if (token === '/v' && tokens[index + 1]) {
      name = tokens[++index];
    } else if (token === '/ve') {
      name = '';
    } else if (token === '/t' && tokens[index + 1]) {
      kind = tokens[++index].toUpperCase();
    } else if (token === '/d' && tokens[index + 1] != null) {
      data = tokens[++index];
    } else if (token !== '/f') {
      return null;
    }
  }
  if (name == null || (operation === 'add' && (data == null || !REGISTRY_KINDS.has(kind)))) return null;
  return {
    root: location[1].toUpperCase(),
    hive: REGISTRY_HIVES[location[1].toUpperCase()],
    path: location[2],
    name,
    operation,
    kind,
    data
  };
}

function parseRegistrySequence(command) {
  if (typeof command !== 'string' || !command.trim()) return null;
  const operations = splitCommandChain(command).map(parseRegistryCommand);
  if (!operations.length || operations.some(operation => !operation)) return null;
  return operations;
}

function registryResourceKey(operation) {
  return operation.hive.toLowerCase() + '|' + operation.path.toLowerCase() + '|' + operation.name.toLowerCase();
}

function expectedRegistryState(command) {
  const operations = parseRegistrySequence(command);
  if (!operations) return null;
  const expected = new Map();
  for (const operation of operations) {
    expected.set(registryResourceKey(operation), {
      hive: operation.hive,
      path: operation.path,
      name: operation.name,
      exists: operation.operation === 'add',
      kind: operation.kind,
      data: operation.operation === 'add' ? operation.data : null
    });
  }
  return Array.from(expected.values());
}

function parseExpectedData(kind, data) {
  if (kind === 'REG_DWORD' || kind === 'REG_QWORD') {
    const value = /^0x[0-9a-f]+$/i.test(data) ? parseInt(data.slice(2), 16) : Number(data);
    return Number.isFinite(value) ? value : null;
  }
  if (kind === 'REG_BINARY' || kind === 'REG_NONE') {
    const bytes = String(data).split(',').map(value => {
      const byte = /^0x/i.test(value) ? parseInt(value.slice(2), 16) : parseInt(value, 16);
      return Number.isInteger(byte) && byte >= 0 && byte <= 255 ? byte : null;
    });
    return bytes.length && bytes.every(byte => byte != null)
      ? Buffer.from(bytes).toString('base64')
      : null;
  }
  if (kind === 'REG_MULTI_SZ') return String(data).split('\\0');
  return data;
}

function sameRegistryValue(actual, expected) {
  if (!actual || actual.exists !== expected.exists) return false;
  if (!expected.exists) return true;
  if (actual.kind !== expected.kind) return false;
  const expectedData = parseExpectedData(expected.kind, expected.data);
  if (expectedData == null) return false;
  if (expected.kind === 'REG_DWORD' || expected.kind === 'REG_QWORD') {
    return Number(actual.data) === expectedData;
  }
  return JSON.stringify(actual.data) === JSON.stringify(expectedData);
}

function matchesRegistryState(actualValues, expectedValues) {
  if (!Array.isArray(actualValues) || !Array.isArray(expectedValues)) return false;
  const actual = new Map(actualValues.map(value => [registryResourceKey(value), value]));
  return expectedValues.every(expected =>
    sameRegistryValue(actual.get(registryResourceKey(expected)), expected));
}

function getRegistryTweakSpec(tweak) {
  const enabled = expectedRegistryState(tweak?.onCmd);
  const disabled = expectedRegistryState(tweak?.offCmd);
  if (!enabled || !disabled) return null;
  return { enabled, disabled };
}

function getRegistryTweakStatus(actualValues, spec) {
  if (!spec || !Array.isArray(actualValues)) return 'unknown';
  const enabled = matchesRegistryState(actualValues, spec.enabled);
  const disabled = matchesRegistryState(actualValues, spec.disabled);
  if (enabled === disabled) return 'unknown';
  return enabled ? 'enabled' : 'disabled';
}

module.exports = {
  getRegistryTweakStatus,
  expectedRegistryState,
  getRegistryTweakSpec,
  matchesRegistryState,
  parseRegistrySequence,
  registryResourceKey,
  splitCommandChain
};
