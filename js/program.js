// Action palette + drag-and-drop sequence. Exposes Program with callbacks set by main.
const Program = (() => {
  const ACTIONS = [
    { id: 'base+',     icon: '↻', label: 'Base +15°',     hint: 'Turn base right' },
    { id: 'base-',     icon: '↺', label: 'Base −15°',     hint: 'Turn base left' },
    { id: 'shoulder+', icon: '▲', label: 'Shoulder +15°', hint: 'First arm up' },
    { id: 'shoulder-', icon: '▼', label: 'Shoulder −15°', hint: 'First arm down' },
    { id: 'elbow+',    icon: '⇗', label: 'Elbow +15°',    hint: 'Second arm up' },
    { id: 'elbow-',    icon: '⇘', label: 'Elbow −15°',    hint: 'Second arm down' },
    { id: 'close',     icon: '✊', label: 'Close Gripper', hint: 'Grab the ball' },
    { id: 'open',      icon: '✋', label: 'Open Gripper',  hint: 'Let go' },
  ];
  const byId = id => ACTIONS.find(a => a.id === id);
  let sequence = [], dragIndex = -1;

  function render(paletteEl, seqEl, onChange) {
    paletteEl.innerHTML = '';
    ACTIONS.forEach(a => {
      const el = document.createElement('div');
      el.className = 'block'; el.draggable = true; el.dataset.id = a.id;
      el.title = a.hint;
      el.innerHTML = `<span class="icon">${a.icon}</span><span>${a.label}</span>`;
      el.addEventListener('dragstart', e => e.dataTransfer.setData('text/plain', a.id));
      el.addEventListener('click', () => { sequence.push({ id: a.id }); onChange(); renderSeq(seqEl, onChange); });
      paletteEl.appendChild(el);
    });
    renderSeq(seqEl, onChange);
  }

  function renderSeq(seqEl, onChange) {
    seqEl.innerHTML = '';
    if (!sequence.length) {
      seqEl.innerHTML = '<div class="empty">Drag actions here — or click one above!</div>';
      return;
    }
    sequence.forEach((step, i) => {
      const a = byId(step.id);
      const el = document.createElement('div');
      el.className = 'block seq-item'; el.draggable = true;
      el.innerHTML = `<span class="num">${i + 1}</span><span class="icon">${a.icon}</span><span>${a.label}</span><button class="del" title="Remove">×</button>`;
      el.querySelector('.del').addEventListener('click', () => { sequence.splice(i, 1); onChange(); renderSeq(seqEl, onChange); });
      el.addEventListener('dragstart', e => { dragIndex = i; e.dataTransfer.effectAllowed = 'move'; });
      el.addEventListener('dragover', e => e.preventDefault());
      el.addEventListener('drop', e => {
        e.preventDefault();
        if (dragIndex < 0 || dragIndex === i) return;
        const [moved] = sequence.splice(dragIndex, 1);
        sequence.splice(i, 0, moved); dragIndex = -1; onChange(); renderSeq(seqEl, onChange);
      });
      seqEl.appendChild(el);
    });
  }

  function wireDrop(seqEl, onChange) {
    seqEl.addEventListener('dragover', e => { e.preventDefault(); seqEl.classList.add('over'); });
    seqEl.addEventListener('dragleave', () => seqEl.classList.remove('over'));
    seqEl.addEventListener('drop', e => {
      e.preventDefault(); seqEl.classList.remove('over');
      const id = e.dataTransfer.getData('text/plain');
      if (byId(id)) { sequence.push({ id }); onChange(); renderSeq(seqEl, onChange); }
    });
  }

  return {
    ACTIONS, byId, render, wireDrop,
    get: () => [...sequence],
    set: (steps, seqEl, onChange) => { sequence = steps.map(s => ({ id: s.id })); renderSeq(seqEl, onChange); },
    clear: (seqEl, onChange) => { sequence = []; renderSeq(seqEl, onChange); },
  };
})();
