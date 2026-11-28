/* ===========================================================
   engine.js —— 文字游戏演出引擎（零依赖，原生 JS）
   -----------------------------------------------------------
   职责：把 story.js 里的指令逐条演出来
        · 背景淡入淡出、立绘切换、震动、黑屏
        · 叙事框 / 对话框（打字机 + 点击继续）
        · 竖排三选一、名字输入、未完待续
   调试参数（仅本地排查用）：
        ?at=场景名:步数   冻结在该步的画面上
        ?nofade=1        关闭所有过渡动画
   =========================================================== */

(function () {
  'use strict';

  /* ---------------- DOM ---------------- */
  var stage      = document.getElementById('stage');
  var els = {
    world:      document.getElementById('world'),
    bgA:        document.getElementById('bgA'),
    bgB:        document.getElementById('bgB'),
    sprites:    document.getElementById('sprite-layer'),
    blackout:   document.getElementById('blackout'),
    nar:        document.getElementById('narration'),
    narText:    document.getElementById('nar-text'),
    dlg:        document.getElementById('dialogue'),
    dlgText:    document.getElementById('dlg-text'),
    dlgCue:     document.getElementById('dlg-cue'),
    choices:    document.getElementById('choices'),
    namebox:    document.getElementById('namebox'),
    nameInput:  document.getElementById('name-input'),
    nameConfirm:document.getElementById('name-confirm'),
    endcard:    document.getElementById('endcard'),
    endText:    document.getElementById('end-text'),
    endHint:    document.getElementById('end-hint'),
    loading:    document.getElementById('loading'),
    hintTap:    document.getElementById('hint-tap')
  };

  /* ---------------- 状态 ---------------- */
  var state  = { vars: {} };
  var FAST   = false;   // 调试快进：不等待点击、不播打字机
  var blocked = false;  // 选项 / 输入框打开时，屏蔽“点击任意位置继续”
  var clickWaiter = null;
  var curBg = null;
  var hintShown = false;
  var busy = false;

  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ---------------- 舞台单位：--u = 舞台高度的 1% ---------------- */
  function syncUnit() {
    var r = stage.getBoundingClientRect();
    stage.style.setProperty('--u', (r.height / 100) + 'px');
  }
  syncUnit();
  if (window.ResizeObserver) {
    new ResizeObserver(syncUnit).observe(stage);
  } else {
    window.addEventListener('resize', syncUnit);
  }

  /* ---------------- 文本：{{变量}} 替换 + +金色+ 标记 ---------------- */
  function fill(raw) {
    return String(raw).replace(/\{\{(\w+)\}\}/g, function (m, k) {
      var v = state.vars[k];
      return (v === undefined || v === null) ? '' : String(v);
    });
  }

  /** 拆成 {ch, gold} 序列
      「+……+」是战锤 40k 里灵能／通讯传讯的书写形式：两端的 + 本身要显示出来，
      并且和中间的文字一样是金色。所以 + 不参与排版，只切换金色状态。 */
  function toChars(text) {
    var out = [], gold = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text.charAt(i);
      if (ch === '+') {
        out.push({ ch: '+', gold: true });
        gold = !gold;
        continue;
      }
      out.push({ ch: ch, gold: gold });
    }
    return out;
  }

  /** 非打字机的富文本片段（选项、按钮用） */
  function inlineNodes(raw) {
    var chars = toChars(fill(raw));
    var frag = document.createDocumentFragment();
    chars.forEach(function (c) {
      var s = document.createElement('span');
      if (c.gold) s.className = 'gold';
      s.textContent = c.ch;
      frag.appendChild(s);
    });
    return frag;
  }

  /* ---------------- 打字机 ---------------- */
  function typewrite(container, raw, onFinished) {
    var chars = toChars(fill(raw));
    var frag = document.createDocumentFragment();
    var spans = [];

    container.innerHTML = '';
    chars.forEach(function (c) {
      var s = document.createElement('span');
      s.className = 'ch' + (c.gold ? ' gold' : '');
      s.textContent = c.ch;
      frag.appendChild(s);
      spans.push(s);
    });
    container.appendChild(frag);

    var i = 0, done = false, timer = null;

    function markDone() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (onFinished) onFinished();
    }

    var api = {
      isDone: function () { return done; },
      finish: function () {
        if (done) return;
        for (var k = 0; k < spans.length; k++) spans[k].classList.add('on');
        markDone();
      }
    };

    function step() {
      if (done) return;
      if (i >= spans.length) { markDone(); return; }
      var sp = spans[i++];
      sp.classList.add('on');
      var ch = sp.textContent;
      var delay = 26;
      if ('，、。！？…'.indexOf(ch) >= 0) delay = 130;
      else if (ch === '—') delay = 70;
      timer = setTimeout(step, delay);
    }

    if (!spans.length) { markDone(); }
    else { timer = setTimeout(step, 0); }

    return api;
  }

  /* ---------------- 点击 / 键盘推进 ---------------- */
  function waitClick() {
    return new Promise(function (resolve) { clickWaiter = resolve; });
  }

  function fireClick() {
    if (blocked) return;
    hideTapHint();
    if (!clickWaiter) return;
    var w = clickWaiter;
    clickWaiter = null;
    w();
  }

  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    fireClick();
  });

  window.addEventListener('keydown', function (e) {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      fireClick();
    }
  });

  function showTapHint() {
    if (hintShown) return;
    hintShown = true;
    els.hintTap.classList.remove('hidden');
  }
  function hideTapHint() {
    if (!els.hintTap.classList.contains('hidden')) els.hintTap.classList.add('hidden');
  }

  /* ---------------- 文本框 ---------------- */
  function hideBox(kind) {
    var el = kind === 'nar' ? els.nar : els.dlg;
    el.classList.remove('show');
  }

  async function say(kind, raw) {
    var isNar = kind === 'nar';
    var el  = isNar ? els.nar : els.dlg;
    var txt = isNar ? els.narText : els.dlgText;

    el.classList.add('show');
    if (!isNar) els.dlgCue.classList.remove('on');

    var tw = typewrite(txt, raw, function () {
      if (!isNar) els.dlgCue.classList.add('on');
    });

    if (FAST) { tw.finish(); return; }

    showTapHint();
    await waitClick();
    if (!tw.isDone()) {
      tw.finish();
      await waitClick();
    }
    if (!isNar) els.dlgCue.classList.remove('on');
  }

  /* ---------------- 资源 ----------
     多文件版：剧本里直接写相对路径。
     自包含单文件版：打包时注入 window.__ASSET_MAP（路径 -> data URI），
     这里查表替换，图片只存一份，不在剧本里重复内联。 */
  function asset(p) {
    var m = window.__ASSET_MAP;
    return (m && m[p]) ? m[p] : p;
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = im.onerror = function () { resolve(src); };
      im.src = asset(src);
    });
  }

  async function setBg(src, fade) {
    var next = (curBg === els.bgA) ? els.bgB : els.bgA;
    await loadImage(src);
    var dur = (FAST ? 0 : (fade == null ? 700 : fade)) + 'ms';
    next.style.transitionDuration = dur;
    next.style.backgroundImage = 'url("' + asset(src) + '")';
    next.style.opacity = '1';
    if (curBg) {
      curBg.style.transitionDuration = dur;
      curBg.style.opacity = '0';
    }
    curBg = next;
  }

  /* ---------------- 黑屏 ---------------- */
  function setBlack(on, fade) {
    els.blackout.style.transitionDuration = (FAST ? 0 : (fade == null ? 700 : fade)) + 'ms';
    els.blackout.style.opacity = on ? '1' : '0';
  }

  /* ---------------- 立绘 ---------------- */
  function setSprite(src, at, anim) {
    els.sprites.innerHTML = '';
    if (!src) return;

    var wrap = document.createElement('div');
    wrap.className = 'sprite ' + (at === 'right' ? 'portrait' : 'figure');
    if (anim && anim !== 'none') wrap.classList.add('anim-' + anim);

    var img = document.createElement('img');
    img.src = asset(src);
    img.alt = '';
    img.draggable = false;
    wrap.appendChild(img);
    els.sprites.appendChild(wrap);
  }

  /* ---------------- 震动 ----------------
     ms 省略时是一下（0.42 秒）；给 ms 就按 340ms 一轮循环到指定时长，
     做「画面震动一秒」这种持续震动。 */
  function doShake(which, ms) {
    var target = (which === 'stage') ? els.world : els.sprites.querySelector('.sprite');
    if (!target) return;

    var cycle = 340, total;
    if (!ms || ms <= 450) { cycle = 420; total = 420; }
    else { total = Math.ceil(ms / cycle) * cycle; }

    target.classList.remove('shake');
    void target.offsetWidth;   /* 强制重排，让动画可以重复播放 */
    target.style.animationDuration = cycle + 'ms';
    target.style.animationIterationCount = String(total / cycle);
    target.classList.add('shake');
    setTimeout(function () {
      target.classList.remove('shake');
      target.style.animationDuration = '';
      target.style.animationIterationCount = '';
    }, total + 50);
  }

  /* ---------------- 竖排三选一 ---------------- */
  function choose(list) {
    if (FAST) return Promise.resolve(0);

    blocked = true;
    showTapHint();
    els.choices.innerHTML = '';

    return new Promise(function (resolve) {
      var picked = false;

      list.forEach(function (opt, i) {
        var b = document.createElement('div');
        b.className = 'choice';
        b.appendChild(inlineNodes(opt.text));
        b.addEventListener('pointerdown', function (ev) {
          ev.stopPropagation();
          if (picked) return;
          picked = true;
          b.classList.add('picked');
          els.choices.classList.remove('show');
          setTimeout(function () {
            els.choices.innerHTML = '';
            hideTapHint();
            blocked = false;
            resolve(i);
          }, 160);
        });
        els.choices.appendChild(b);
      });

      requestAnimationFrame(function () {
        els.choices.classList.add('show');
      });
    });
  }

  /* ---------------- 输入名字 ---------------- */
  function askName(max) {
    max = max || 9;
    if (FAST) { state.vars.name = state.vars.name || 'YN'; return Promise.resolve(state.vars.name); }

    blocked = true;
    els.nameInput.value = '';
    els.nameInput.maxLength = max;
    els.nameConfirm.disabled = true;
    els.namebox.classList.add('show');
    setTimeout(function () { els.nameInput.focus(); }, 60);

    return new Promise(function (resolve) {
      function onInput() {
        els.nameConfirm.disabled = els.nameInput.value.trim().length === 0;
      }
      function onKeydown(e) {
        e.stopPropagation();
        if (e.key === 'Enter' && !els.nameConfirm.disabled) {
          e.preventDefault();
          done();
        }
      }
      function done() {
        var v = (els.nameInput.value.trim() || 'YN').slice(0, max);
        state.vars.name = v;
        els.nameInput.removeEventListener('input', onInput);
        els.nameInput.removeEventListener('keydown', onKeydown);
        els.nameConfirm.removeEventListener('click', done);
        els.namebox.classList.remove('show');
        els.nameInput.blur();
        hideTapHint();
        blocked = false;
        resolve(v);
      }
      els.nameInput.addEventListener('input', onInput);
      els.nameInput.addEventListener('keydown', onKeydown);
      els.nameConfirm.addEventListener('click', done);
    });
  }

  /* ---------------- 未完待续 ---------------- */
  async function showEnd(text) {
    els.endText.textContent = fill(text);
    els.endcard.classList.remove('hidden');
    requestAnimationFrame(function () { els.endcard.classList.add('show'); });

    if (FAST) return;

    hideBox('nar');
    hideBox('dlg');
    await sleep(1400);
    els.endHint.classList.add('on');
    await waitClick();
    location.reload();
  }

  /* ---------------- 指令执行 ---------------- */
  async function runOp(op) {
    if ('black' in op)  { setBlack(op.black === 'on', op.fade); return null; }
    if ('bg' in op)     { await setBg(op.bg, op.fade); return null; }
    if ('sprite' in op) { setSprite(op.sprite, op.at, op.anim); return null; }
    if (op.spriteHide)  { setSprite(null); return null; }
    if ('shake' in op)  { doShake(op.shake, op.dur); return null; }
    if ('nar' in op)    { await say('nar', op.nar); return null; }
    if ('dlg' in op)    { await say('dlg', op.dlg); return null; }
    if (op.narHide)     { hideBox('nar'); return null; }
    if (op.dlgHide)     { hideBox('dlg'); return null; }
    if ('wait' in op)   { await sleep(FAST ? 0 : op.wait); return null; }
    if ('click' in op)  {
      if (FAST) return null;
      showTapHint();
      await waitClick();
      return null;
    }

    if ('later' in op) {
      var later = op.later;
      setTimeout(function () { runOps(later.ops || []); }, FAST ? 0 : (later.ms || 0));
      return null;
    }

    if ('choices' in op) {
      var idx = await choose(op.choices);
      var opt = op.choices[idx];
      if (opt && opt.do) return await runOps(opt.do);
      return null;
    }

    if ('input' in op)  { await askName(op.input && op.input.max); return null; }
    if ('set' in op)    { Object.assign(state.vars, op.set); return null; }
    if ('goto' in op)   { return fill(op.goto); }
    if ('end' in op)    { await showEnd(op.end); return null; }
    if ('bgm' in op)    { return null; }   /* 音乐资源待接入，占位指令 */

    console.warn('[story] 未知指令：', op);
    return null;
  }

  async function runOps(ops) {
    for (var i = 0; i < ops.length; i++) {
      var jump = await runOp(ops[i]);
      if (jump) return jump;
    }
    return null;
  }

  async function play(sceneId) {
    var id = sceneId;
    var guard = 0;
    while (id) {
      if (!STORY.scenes[id]) { console.error('[story] 场景不存在：', id); return; }
      if (++guard > 50) { console.error('[story] 跳转次数异常'); return; }
      id = await runOps(STORY.scenes[id]);
    }
  }

  /* ---------------- 资源预载 ---------------- */
  var PRELOAD = [
    'assets/ui/xs_box.png',
    'assets/ui/dh_box.png',
    'assets/figure/ep1.png',
    'assets/figure/ep2.png',
    'assets/figure/ep3.png',
    'assets/figure/u1.jpg',
    'assets/figure/nl1.jpg',
    'assets/figure/da1.jpg',
    'assets/background/ship_corridor.jpg',
    'assets/background/bloody_corridor.jpg',
    'assets/background/church.jpg'
  ];

  /* ---------------- 调试：冻结在某一步 ---------------- */
  async function debugFreeze(spec) {
    var parts = spec.split(':');
    var sceneId = parts[0];
    var ops = STORY.scenes[sceneId];
    if (!ops) { console.error('[debug] 场景不存在：', sceneId); return; }

    var idx = Math.max(0, Math.min(parseInt(parts[1] || '0', 10) || 0, ops.length - 1));
    FAST = true;
    if (!state.vars.name) state.vars.name = 'YN';

    for (var i = 0; i < idx; i++) await runOp(ops[i]);
    await runOp(ops[idx]);
    hideTapHint();
  }

  /* ---------------- 启动 ---------------- */
  async function boot() {
    var params = new URLSearchParams(location.search);
    if (params.has('nofade')) stage.classList.add('nofade');

    await Promise.all(PRELOAD.map(loadImage));

    els.loading.classList.add('done');
    setTimeout(function () {
      if (els.loading && els.loading.parentNode) els.loading.parentNode.removeChild(els.loading);
    }, 800);

    var at = params.get('at');
    if (at) { await debugFreeze(at); return; }

    if (busy) return;
    busy = true;
    play(STORY.start);
  }

  boot();
})();
