// Accessibility menu: text size, contrast, links, plain font, stop animations. Choices stay in this browser.
(function () {
  var KEY = 'a11y', root = document.documentElement;
  var buttons = document.querySelectorAll('.a11y-btn');
  if (!buttons.length || !window.HTMLDialogElement) return;
  var state = {};
  try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}

  var toggles = [['contrast', 'ניגודיות גבוהה'], ['links', 'הדגשת קישורים'], ['font', 'גופן קריא'], ['motion', 'עצירת אנימציות']];
  var sizes = [['', 'רגיל'], ['1', 'גדול'], ['2', 'גדול מאוד']];
  var icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2.2"/><path d="M4 7.2 10 8v4.200l-2.300 8.300 2 .6L12 14.500l2.300 6.600 2-.6-2.300-8.300V8l6-.8-.3-1.900L12 6.4 4.300 5.300z"/></svg>';

  var dialog = document.createElement('dialog');
  dialog.id = 'a11y-dialog';
  dialog.setAttribute('aria-labelledby', 'a11y-title');
  dialog.innerHTML = '<h2 id="a11y-title">התאמות נגישות</h2>' +
    '<fieldset><legend>גודל טקסט</legend><div class="a11y-row">' +
    sizes.map(function (s) { return '<button type="button" data-size="' + s[0] + '">' + s[1] + '</button>'; }).join('') +
    '</div></fieldset><div class="a11y-list">' +
    toggles.map(function (t) { return '<button type="button" data-toggle="' + t[0] + '"><span>' + t[1] + '</span></button>'; }).join('') +
    '</div><div class="a11y-foot"><a href="accessibility.html">הצהרת נגישות</a><button type="button" data-reset>איפוס</button><button type="button" data-close>סגירה</button></div>';
  document.body.appendChild(dialog);

  function paint() {
    ['text'].concat(toggles.map(function (t) { return t[0]; })).forEach(function (k) {
      if (state[k]) root.setAttribute('data-a11y-' + k, state[k]); else root.removeAttribute('data-a11y-' + k);
    });
    dialog.querySelectorAll('[data-size]').forEach(function (b) { b.setAttribute('aria-pressed', String((state.text || '') === b.dataset.size)); });
    dialog.querySelectorAll('[data-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!state[b.dataset.toggle])); });
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    paint();
  }

  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) return dialog.close(); // the backdrop
    var b = e.target.closest('button');
    if (!b) return;
    var motionBefore = !!state.motion;
    if (b.hasAttribute('data-close')) return dialog.close();
    if (b.hasAttribute('data-reset')) state = {};
    else if (b.hasAttribute('data-size')) state.text = b.dataset.size;
    else state[b.dataset.toggle] = state[b.dataset.toggle] ? '' : '1';
    save();
    // the film decides once, when it starts, whether to load frames at all
    if (motionBefore !== !!state.motion && document.getElementById('story')) location.reload();
  });
  buttons.forEach(function (btn) {
    btn.innerHTML = icon;
    btn.hidden = false;
    btn.addEventListener('click', function () { dialog.showModal(); });
  });
  paint();
})();
