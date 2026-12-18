const DEMO_BANKS = {
  bankA: { name: 'Bank A', country: 'Indonesia', entries: ['CUS-ID-1001', 'CUS-ID-1002', 'CUS-ID-1003'] },
  bankB: { name: 'Bank B', country: 'Singapore', entries: ['CUS-SG-2048', 'CUS-SG-2119', 'CUS-SG-2280', 'CUS-SG-2504'] },
  bankC: { name: 'Bank C', country: 'Malaysia', entries: ['CUS-MY-1190', 'CUS-MY-1672', 'CUS-MY-2011'] },
};

const state = { trees: {}, activity: [], running: false };
const $ = (selector) => document.querySelector(selector);
const queryingSelect = $('#querying-bank');
const targetSelect = $('#target-bank');
const identifierInput = $('#customer-id');
const runButton = $('#run-check');

function canonicalize(value) {
  return value.trim().normalize('NFKC').toUpperCase();
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function shortHash(value, length = 18) {
  return `${value.slice(0, length)}…${value.slice(-8)}`;
}

async function buildMerkleTree(entries) {
  const uniqueEntries = [...new Set(entries.map(canonicalize).filter(Boolean))].sort();
  const leaves = await Promise.all(uniqueEntries.map(async (identifier) => ({
    identifier,
    hash: await sha256Hex(`leaf:${identifier}`),
  })));
  let level = leaves.map((leaf) => leaf.hash);
  const levels = [level];
  if (level.length === 0) level = [await sha256Hex('empty-tree')];

  while (level.length > 1) {
    const parent = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] ?? left;
      parent.push(await sha256Hex(`node:${left}:${right}`));
    }
    level = parent;
    levels.push(level);
  }
  return { entries: uniqueEntries, leaves, levels, root: level[0] };
}

function createMerkleProof(tree, identifier) {
  const normalized = canonicalize(identifier);
  const leafIndex = tree.entries.indexOf(normalized);
  if (leafIndex < 0) return null;
  const siblings = [];
  let index = leafIndex;
  for (let level = 0; level < tree.levels.length - 1; level += 1) {
    const nodes = tree.levels[level];
    const siblingIndex = index % 2 === 0 ? index + 1 : index - 1;
    siblings.push({
      side: index % 2 === 0 ? 'right' : 'left',
      hash: nodes[siblingIndex] ?? nodes[index],
    });
    index = Math.floor(index / 2);
  }
  return { leaf: tree.leaves[leafIndex].hash, siblings };
}

async function verifyMerkleProof(proof, root) {
  if (!proof) return false;
  let current = proof.leaf;
  for (const sibling of proof.siblings) {
    current = sibling.side === 'left'
      ? await sha256Hex(`node:${sibling.hash}:${current}`)
      : await sha256Hex(`node:${current}:${sibling.hash}`);
  }
  return current === root;
}

function randomDemoToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function bankLabel(bankId) {
  const bank = DEMO_BANKS[bankId];
  return `${bank.name} · ${bank.country}`;
}

function renderTrace(activeStep = 0) {
  document.querySelectorAll('.trace-step').forEach((element) => {
    const step = Number(element.dataset.step);
    element.classList.toggle('complete', step <= activeStep);
    const status = element.querySelector('.trace-status');
    status.textContent = step <= activeStep ? 'COMPLETE' : (step === activeStep + 1 ? 'IN PROGRESS' : 'WAITING');
  });
}

function showResult(kind, title, message) {
  const box = $('#result-summary');
  box.className = `result-summary ${kind}`;
  box.querySelector('.empty-symbol').textContent = kind === 'match' ? '✓' : kind === 'no-match' ? '↗' : '◎';
  box.querySelector('strong').textContent = title;
  box.querySelector('p').textContent = message;
}

function setTraceState(text, type = 'muted') {
  const badge = $('#trace-state');
  badge.textContent = text;
  badge.className = `pill ${type === 'green' ? 'pill-green' : type === 'amber' ? 'pill-amber' : 'pill-muted'}`;
}

async function rebuildTree(bankId) {
  const tree = await buildMerkleTree(DEMO_BANKS[bankId].entries);
  state.trees[bankId] = tree;
  return tree;
}

async function refreshRoot() {
  const targetId = targetSelect.value;
  const tree = await rebuildTree(targetId);
  $('#root-value').closest('.root-card').querySelector('.root-card-head span').textContent = `MERKLE COMMITMENT · ${DEMO_BANKS[targetId].name.toUpperCase()}`;
  $('#root-value').textContent = `0x${tree.root}`;
  $('#leaf-count').textContent = `${tree.entries.length} entries`;
  renderBankRegistry();
  return tree;
}

function renderBankRegistry() {
  const root = $('#bank-list');
  root.replaceChildren();
  for (const [bankId, bank] of Object.entries(DEMO_BANKS)) {
    const tree = state.trees[bankId];
    const row = document.createElement('div');
    row.className = 'bank-row';
    const label = document.createElement('div');
    const name = document.createElement('span'); name.className = 'bank-name'; name.textContent = bank.name;
    const country = document.createElement('span'); country.className = 'bank-country'; country.textContent = bank.country;
    label.append(name, country);
    const meta = document.createElement('div'); meta.className = 'bank-meta';
    const count = document.createElement('span'); count.textContent = `${tree?.entries.length ?? bank.entries.length} ids`;
    const hash = document.createElement('code'); hash.textContent = tree ? `0x${shortHash(tree.root)}` : 'building…';
    meta.append(count, hash); row.append(label, meta); root.append(row);
  }
}

function pushActivity({ result, root, token }) {
  const timestamp = new Date();
  const item = { result, root: root.slice(0, 14), token, timestamp };
  state.activity.unshift(item);
  state.activity = state.activity.slice(0, 12);
  renderActivity();
}

function renderActivity() {
  const list = $('#activity-list');
  list.replaceChildren();
  if (state.activity.length === 0) {
    const empty = document.createElement('div'); empty.className = 'activity-empty'; empty.textContent = 'No verification events yet.'; list.append(empty); return;
  }
  for (const event of state.activity) {
    const row = document.createElement('div'); row.className = 'activity-item';
    const icon = document.createElement('span'); icon.className = `activity-badge ${event.result ? '' : 'no-match'}`; icon.textContent = event.result ? '✓' : '–';
    const copy = document.createElement('div'); copy.className = 'activity-copy';
    const title = document.createElement('strong'); title.textContent = event.result ? 'MATCHED · demo verification' : 'NOT MATCHED · demo verification';
    const detail = document.createElement('p'); detail.textContent = `root 0x${event.root}… · ref ${event.token}`;
    const time = document.createElement('time'); time.textContent = event.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    copy.append(title, detail, time); row.append(icon, copy); list.append(row);
  }
}

function syncTargetOptions() {
  const querying = queryingSelect.value;
  [...targetSelect.options].forEach((option) => { option.disabled = option.value === querying; });
  if (targetSelect.selectedOptions[0]?.disabled) {
    targetSelect.value = Object.keys(DEMO_BANKS).find((id) => id !== querying);
  }
  refreshRoot();
}

function toast(message) {
  const element = $('#toast'); element.textContent = message; element.classList.add('show');
  window.clearTimeout(toast.timer); toast.timer = window.setTimeout(() => element.classList.remove('show'), 2400);
}

async function runCheck() {
  if (state.running) return;
  const identifier = canonicalize(identifierInput.value);
  const queryingId = queryingSelect.value;
  const targetId = targetSelect.value;
  if (!identifier) { toast('Enter a fictional demo identifier first.'); identifierInput.focus(); return; }
  state.running = true; runButton.disabled = true; runButton.querySelector('span').textContent = 'Running demo…';
  $('#proof-box').hidden = true;
  $('#witness-box').hidden = true;
  showResult('', 'Check in progress', 'Following the conceptual verification flow in this browser.');
  renderTrace(0); setTraceState('RUNNING', 'amber');

  try {
    // Step 1: the raw demo identifier never leaves this browser page.
    const leafHash = await sha256Hex(`leaf:${identifier}`);
    renderTrace(1); await new Promise((resolve) => setTimeout(resolve, 250));

    // The local tree lets the demo illustrate a real inclusion path. This is not a ZKP.
    const tree = state.trees[targetId] ?? await rebuildTree(targetId);
    const merkleProof = createMerkleProof(tree, identifier);
    const inclusionIsValid = merkleProof
      ? merkleProof.leaf === leafHash && await verifyMerkleProof(merkleProof, tree.root)
      : false;
    renderTrace(2); await new Promise((resolve) => setTimeout(resolve, 300));

    // A mock envelope represents the future proof-system adapter, not a proof object.
    const token = randomDemoToken();
    const mockEnvelope = { scheme: 'MOCK-ZKP', reference: token, root: tree.root, valid: inclusionIsValid };
    renderTrace(3); await new Promise((resolve) => setTimeout(resolve, 300));

    // Demo verifier reads the mock validity bit; it does not verify a SNARK.
    const verified = mockEnvelope.valid === true && mockEnvelope.root === tree.root;
    renderTrace(4); setTraceState('SIMULATION COMPLETE', verified ? 'green' : 'amber');
    const queryingName = DEMO_BANKS[queryingId].name;
    const targetName = DEMO_BANKS[targetId].name;
    if (verified) {
      showResult('match', 'MATCHED · membership found', `${queryingName} receives a simulated positive result from ${targetName}. The raw identifier is not included in the local activity event.`);
    } else {
      showResult('no-match', 'NOT MATCHED · no witness found', `${queryingName} receives a simulated negative result for ${targetName}. A production design needs a defined non-membership proof or equivalent protocol.`);
    }
    $('#proof-value').textContent = JSON.stringify({ scheme: mockEnvelope.scheme, reference: mockEnvelope.reference, root: `0x${shortHash(mockEnvelope.root, 24)}`, verified }, null, 2);
    $('#proof-box').hidden = false;
    $('#witness-note').textContent = merkleProof
      ? 'This inclusion path is computed in the browser. Its hashes are visible and are not a privacy proof.'
      : 'No inclusion path exists in the local sample list. This lookup is not a cryptographic non-membership proof.';
    $('#witness-value').textContent = merkleProof
      ? [
          `leaf      0x${merkleProof.leaf}`,
          ...merkleProof.siblings.map((sibling, index) => `sibling ${String(index + 1).padStart(2, '0')} (${sibling.side})  0x${sibling.hash}`),
          `root      0x${tree.root}`,
          'verified  inclusion path matches the current root',
        ].join('\n')
      : 'membership path  unavailable';
    $('#witness-box').hidden = false;
    pushActivity({ result: verified, root: tree.root, token });
    // The raw identifier and its candidate hash are not added to the local activity event.
  } catch (error) {
    console.error(error);
    setTraceState('ERROR', 'amber'); showResult('no-match', 'Simulation could not run', 'The Web Crypto API is unavailable. Open this demo through localhost or a secure HTTPS page.');
    toast('Open the demo on localhost or HTTPS to enable SHA-256.');
  } finally {
    state.running = false; runButton.disabled = false; runButton.querySelector('span').textContent = 'Run privacy check';
  }
}

async function addEntry() {
  const input = $('#new-entry');
  const value = canonicalize(input.value);
  if (!value) { toast('Enter a fictional identifier to add.'); input.focus(); return; }
  if (DEMO_BANKS.bankB.entries.some((item) => canonicalize(item) === value)) { toast('That demo identifier is already in Bank B.'); return; }
  DEMO_BANKS.bankB.entries.push(value);
  input.value = '';
  await rebuildTree('bankB');
  await refreshRoot();
  toast('Bank B list updated; its Merkle root changed.');
}

document.querySelectorAll('.sample-chip').forEach((button) => button.addEventListener('click', () => { identifierInput.value = button.dataset.id; }));
runButton.addEventListener('click', runCheck);
identifierInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') runCheck(); });
$('#clear-id').addEventListener('click', () => { identifierInput.value = ''; identifierInput.focus(); });
$('#refresh-root').addEventListener('click', () => refreshRoot().then(() => toast('Merkle roots rebuilt from local demo data.')));
$('#add-entry').addEventListener('click', addEntry);
$('#new-entry').addEventListener('keydown', (event) => { if (event.key === 'Enter') addEntry(); });
$('#clear-activity').addEventListener('click', () => { state.activity = []; renderActivity(); toast('Local activity cleared.'); });
queryingSelect.addEventListener('change', syncTargetOptions);
targetSelect.addEventListener('change', refreshRoot);

async function initialize() {
  await Promise.all(Object.keys(DEMO_BANKS).map(rebuildTree));
  renderBankRegistry();
  await refreshRoot();
}

initialize().catch((error) => { console.error(error); toast('Unable to build the demo Merkle roots.'); });
