const RewardedDemo = (() => {
  const duration = 8000;
  let dialog = null;
  let frame = 0;
  let elapsed = 0;
  let last = null;
  let claimed = false;
  let opener = null;

  function available() {
    return state.journey.adClaimDate !== todayStr();
  }

  function update() {
    if (!dialog) return;
    const progress = dialog.querySelector('progress');
    const status = dialog.querySelector('[role="status"]');
    const claim = dialog.querySelector('[data-demo-claim]');
    const art = dialog.querySelector('.rewarded-demo-art');
    const scene = elapsed < 3000 ? 0 : elapsed < 6000 ? 1 : 2;
    if (art.dataset.scene !== String(scene)) {
      art.dataset.scene = String(scene);
      art.querySelector('.demo-caption').textContent = ['敦煌拾光 · 飞天', '寻访灵宠 · 青鳞', '集齐双卡 · 解锁同框'][scene];
    }
    progress.value = elapsed;
    const remaining = Math.ceil((duration - elapsed) / 1000);
    const message = remaining > 0 ? '剩余 ' + remaining + ' 秒' : '演示完成，可以领取星券';
    if (status.textContent !== message) status.textContent = message;
    claim.disabled = remaining > 0 || !available() || claimed;
  }

  function tick(now) {
    if (!dialog || document.hidden) return;
    if (last !== null) elapsed = Math.min(duration, elapsed + Math.max(0, now - last));
    last = now;
    update();
    if (elapsed < duration) frame = requestAnimationFrame(tick);
  }

  function visibility() {
    cancelAnimationFrame(frame);
    last = null;
    if (!document.hidden && elapsed < duration) frame = requestAnimationFrame(tick);
  }

  function cleanup() {
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', visibility);
    const old = dialog;
    dialog = null;
    if (old) old.remove();
    if (opener && opener.isConnected) opener.focus();
    opener = null;
  }

  function open() {
    if (dialog || !available()) return;
    opener = document.activeElement;
    elapsed = 0;
    last = null;
    claimed = false;
    dialog = document.createElement('dialog');
    dialog.className = 'rewarded-demo';
    dialog.setAttribute('aria-labelledby', 'rewarded-demo-title');
    dialog.innerHTML =
      '<h2 id="rewarded-demo-title">激励广告 · 本地演示</h2>' +
      '<p>这是本地动画演示，不会播放真实广告。观看完成可领取 1 张星券。</p>' +
      '<div class="rewarded-demo-art" data-scene="0" aria-hidden="true">' +
      '<img class="demo-hero" src="' + CARD_MAP.beauty_feitian.img + '" alt="">' +
      '<img class="demo-pet" src="' + CARD_MAP.pet_qinglin.img + '" alt="">' +
      '<span class="demo-caption">敦煌拾光 · 飞天</span></div>' +
      '<progress max="8000" value="0" aria-label="演示进度"></progress>' +
      '<p role="status" aria-live="polite"></p>' +
      '<div class="rewarded-demo-actions"><button class="btn btn-ghost" data-demo-close>退出</button>' +
      '<button class="btn btn-primary" data-demo-claim disabled>领取 1 张星券</button></div>';
    dialog.querySelector('[data-demo-close]').addEventListener('click', () => dialog.close());
    dialog.querySelector('[data-demo-claim]').addEventListener('click', () => {
      if (elapsed < duration || claimed || !available()) return;
      claimed = true;
      state.journey.adClaimDate = todayStr();
      const items = grantReward({ tickets: 1 });
      save();
      SFX.claim();
      toast(items.join(' · '), 'good', 'gift');
      dialog.close();
      refreshAll();
    });
    dialog.addEventListener('close', cleanup, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
    update();
    document.addEventListener('visibilitychange', visibility);
    visibility();
  }

  return { available, open };
})();
