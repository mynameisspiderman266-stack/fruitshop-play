// Unity gameplay hooks and the local preference UI. Only the shared SDK handles telemetry.
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const panel = byId('data-settings');
  const change = byId('data-toggle');
  let loading = true, playing = false, merged = false;

  function protectedBrowser() {
    return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || navigator.msDoNotTrack === '1';
  }

  function record(event) {
    try {
      if (!protectedBrowser() && window.YoYoOps?.enabled === true)
        window.YoYoOps.track(event);
    } catch (_) { /* The game is usable offline and with script blockers. */ }
  }

  function refresh() {
    const choose = (zh, en) => window.fruitShopLanguage === 'en' ? en : zh;
    byId('data-link').textContent = byId('data-title').textContent = choose('数据设置', 'Data settings');
    byId('data-close').textContent = choose('关闭', 'Close');
    byId('data-notice').textContent = choose(
      'YoYo Game Lab 使用腾讯云上海地域的服务分析游戏体验。我们用本页随机会话标记记录匿名操作、语言、来源类别和设备大类，不收集姓名或联系方式。原始事件最多保存约 30 天。你可随时在本机关闭或恢复统计。',
      'YoYo Game Lab uses Tencent Cloud in Shanghai to analyze gameplay. We log anonymous events, language, referral category and device type under a random ID for this page. We collect no names or contact details. We keep raw events for up to about 30 days. You can turn analytics off or on here.');
    let available = false, enabled = false;
    try {
      available = typeof window.YoYoOps?.enabled === 'boolean' && typeof window.YoYoOps?.setEnabled === 'function';
      enabled = available && window.YoYoOps.enabled;
    } catch (_) { /* An unavailable SDK is not an enabled one. */ }
    const blocked = protectedBrowser();
    byId('data-state').textContent = blocked
      ? choose('已遵循浏览器的 DNT 或 GPC 设置，采集已关闭。', 'Off to respect your browser’s DNT or GPC setting.')
      : !available ? choose('统计服务不可用，仍可正常游玩。', 'Analytics unavailable. You can still play.')
      : enabled ? choose('本机已开启匿名统计', 'Analytics are on for this device.')
      : choose('本机已关闭匿名统计', 'Analytics are off for this device.');
    change.hidden = !available || blocked;
    change.textContent = enabled ? choose('关闭统计', 'Turn off analytics') : choose('恢复统计', 'Turn on analytics');
  }

  function openSettings() {
    refresh();
    panel.hidden = false;
    byId('data-close').focus({preventScroll:true});
  }
  function closeSettings() {
    panel.hidden = true;
    byId('unity-canvas').focus({preventScroll:true});
  }
  byId('data-link').addEventListener('click', openSettings);
  byId('data-close').addEventListener('click', closeSettings);
  change.addEventListener('click', function () {
    if (protectedBrowser()) return refresh();
    try {
      const next = !window.YoYoOps.enabled;
      window.YoYoOps.setEnabled(next);
      refresh();
      if (window.YoYoOps.enabled === next) return;
    } catch (_) { refresh(); }
    byId('data-state').textContent = window.fruitShopLanguage === 'en'
      ? 'Could not change this setting.' : '未能更改此设置。';
  });
  document.addEventListener('keydown', function (e) {
    if (panel.hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') closeSettings();
    if (e.key === 'Tab') {
      e.preventDefault();
      (change.hidden || document.activeElement === change ? byId('data-close') : change).focus();
    }
  }, true);

  function start() {
    if (playing) return;
    playing = true;
    merged = false;
    record('start');
  }
  function quit() {
    if (!playing) return;
    playing = false;
    record('quit');
  }
  window.fruitShopAction = function (action) {
    switch (action) {
      case 'ready':
      case 'load_error':
        if (loading) { loading = false; record(action); }
        break;
      case 'settings': openSettings(); break;
      case 'start': start(); break;
      case 'merge':
        if (playing && !merged) { merged = true; record('merge'); }
        break;
      case 'order':
      case 'unlock':
        if (playing) record(action);
        break;
      case 'reset_home':
        record('retry'); // A confirmed reset at home has not opened the board yet.
        break;
      case 'retry':
      case 'new_shop':
        if (action === 'retry') record('retry');
        playing = false;
        start();
        break;
      case 'quit': quit(); break;
    }
  };
  // Queue quit before the shared SDK flushes its pagehide batch.
  window.addEventListener('pagehide', function (e) {
    if (!e.persisted) quit();
  }, true);
  window.addEventListener('storage', function () { if (!panel.hidden) refresh(); });
  refresh();
})();
