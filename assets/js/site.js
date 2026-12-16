/* Static content works without JavaScript; this control only changes the theme. */
(() => {
  'use strict';
  const root = document.documentElement;
  const toggle = document.getElementById('theme-toggle');
  const applyTheme = theme => {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'light' ? '#f7f8f5' : '#151b1d';
    toggle.setAttribute('aria-label', root.lang === 'tr' ? (theme === 'light' ? 'Koyu temaya geç' : 'Açık temaya geç') : `Switch to ${theme === 'light' ? 'dark' : 'light'} theme`);
    toggle.setAttribute('aria-pressed', String(theme === 'light'));
    try { localStorage.setItem('sealforge.theme', theme); } catch { /* Storage may be blocked; the control still works. */ }
  };
  toggle.addEventListener('click', () => applyTheme(root.dataset.theme === 'light' ? 'dark' : 'light'));
  applyTheme(root.dataset.theme === 'light' ? 'light' : 'dark');
  toggle.hidden = false;
  /* Header disclosures work without JavaScript; this only closes them on outside click or Escape. */
  const menus = [...document.querySelectorAll('.site-header details')];
  const navToggle = document.querySelector('.nav-toggle');
  menus.forEach(menu => menu.addEventListener('toggle', () => { if (menu.open) { menus.forEach(other => { if (other !== menu) other.open = false; }); navToggle.checked = false; } }));
  navToggle.addEventListener('change', () => { if (navToggle.checked) menus.forEach(menu => { menu.open = false; }); });
  document.addEventListener('click', event => {
    if (!event.target.closest('.site-header details')) menus.forEach(menu => { menu.open = false; });
    if (!event.target.closest('.nav-menu')) navToggle.checked = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    menus.forEach(menu => { if (menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
    if (navToggle.checked) { navToggle.checked = false; navToggle.focus(); }
  });
  /* Progressive copy support for every code block; no-JavaScript pages keep the plain code. */
  const labels = root.lang.startsWith('tr')
    ? { copied: 'Kopyalandı', failed: 'Kopyalanamadı', aria: 'Kodu kopyala', close: 'Kapat', screenshot: 'Ekran görüntüsü' }
    : { copied: 'Copied', failed: 'Copy failed', aria: 'Copy code', close: 'Close', screenshot: 'Screenshot' };
  const writeClipboard = async text => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.top = '-1000px';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    if (!copied) throw new Error('Copy failed');
  };
  document.querySelectorAll('pre > code').forEach(code => {
    const pre = code.parentElement;
    const wrapper = document.createElement('div');
    wrapper.className = 'code-block';
    pre.parentNode.insertBefore(wrapper, pre);
    wrapper.appendChild(pre);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy-code';
    button.setAttribute('aria-label', labels.aria);
    button.title = labels.aria;
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="11" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/></svg><span class="sr-only" aria-live="polite"></span>';
    const status = button.querySelector('.sr-only');
    let resetTimer;
    button.addEventListener('click', async () => {
      clearTimeout(resetTimer);
      try {
        await writeClipboard(code.textContent);
        status.textContent = labels.copied;
        button.dataset.copied = 'true';
      } catch {
        status.textContent = labels.failed;
        button.dataset.copied = 'false';
      }
      resetTimer = setTimeout(() => {
        status.textContent = '';
        delete button.dataset.copied;
      }, 2000);
    });
    wrapper.appendChild(button);
  });
  /* Screenshot lightbox opens in place; links keep working without JavaScript. */
  const shotLinks = [...document.querySelectorAll('.feature-shot a')];
  if (shotLinks.length && typeof HTMLDialogElement === 'function' && 'showModal' in HTMLDialogElement.prototype) {
    let dialog, dialogImage, dialogCaption, closeButton, lastTrigger;
    const ensureDialog = () => {
      if (dialog) return;
      dialog = document.createElement('dialog');
      dialog.className = 'lightbox';
      dialog.innerHTML = '<figure class="lightbox__figure"><button type="button" class="lightbox__close" aria-label=""><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><img alt=""><figcaption></figcaption></figure>';
      closeButton = dialog.querySelector('.lightbox__close');
      dialogImage = dialog.querySelector('img');
      dialogCaption = dialog.querySelector('figcaption');
      closeButton.setAttribute('aria-label', labels.close);
      closeButton.addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
      dialog.addEventListener('close', () => {
        document.body.style.overflow = '';
        lastTrigger?.focus();
      });
      document.body.appendChild(dialog);
    };
    shotLinks.forEach(link => {
      link.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const image = link.querySelector('img');
        if (!image) return;
        event.preventDefault();
        ensureDialog();
        const caption = image.alt || '';
        dialogImage.src = link.getAttribute('href');
        dialogImage.alt = '';
        dialogCaption.textContent = caption;
        dialogCaption.hidden = !caption;
        dialog.setAttribute('aria-label', caption || labels.screenshot);
        lastTrigger = link;
        document.body.style.overflow = 'hidden';
        dialog.showModal();
        closeButton.focus();
      });
    });
  }
})();
