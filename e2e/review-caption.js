// Meta App Review ekran kaydı için sayfanın altına İngilizce açıklama şeridi koyar.
// Kullanım (Chrome sekmesinde): window.__cap('Step 1 — ...')  · kaldırmak: window.__cap('')
(() => {
  window.__cap = (text) => {
    let el = document.getElementById('__review_caption');
    if (!text) {
      el?.remove();
      return 'removed';
    }
    if (!el) {
      el = document.createElement('div');
      el.id = '__review_caption';
      Object.assign(el.style, {
        position: 'fixed',
        left: '50%',
        bottom: '24px',
        transform: 'translateX(-50%)',
        maxWidth: '86vw',
        padding: '12px 20px',
        borderRadius: '12px',
        background: 'rgba(15,23,42,0.92)',
        color: '#fff',
        font: '600 18px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        textAlign: 'center',
        zIndex: '2147483647',
        boxShadow: '0 8px 24px rgba(0,0,0,.25)',
        pointerEvents: 'none',
      });
      document.body.appendChild(el);
    }
    el.textContent = text;
    return 'ok';
  };
  return 'ready';
})();
