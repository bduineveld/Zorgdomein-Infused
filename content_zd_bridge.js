// Zorgdomein Infused — Mira/CGM-koppeling op het dashboard.
// Zodra ZorgDomein na de SSO (gestart vanuit Mira) op /dashboard landt, haalt dit script
// de door Mira gekozen vorm op uit de CGM-brug (via de background: cgm.pullPending) en
// navigeert ernaartoe. De brug levert de vorm eenmalig (consume-once), dus een gewone
// dashboard-sessie zonder keuze wordt niet geraakt.
//
// LET OP: content scripts draaien in een geïsoleerde wereld; een history.pushState-hook
// vangt ZorgDomein's eigen SPA-navigatie NIET. Daarom detecteren we binnenkomst op
// /dashboard via een location-poll (zoals content_zd_dash.js ook doet).
(() => {
  const ZD_ORIGIN = 'https://www.zorgdomein.nl';
  let handled = false;
  let busy = false;

  function isDashboard() {
    const p = location.pathname;
    return p === '/dashboard' || p.startsWith('/dashboard/');
  }

  function toUrl(form) {
    if (!form) return null;
    if (form.startsWith('http://') || form.startsWith('https://')) return form;
    return ZD_ORIGIN + (form.startsWith('/') ? form : '/' + form);
  }

  function checkBridgePending() {
    if (handled || busy || !isDashboard()) return;
    busy = true;
    try {
      chrome.runtime.sendMessage({ type: 'cgm.pullPending' }, (resp) => {
        busy = false;
        if (chrome.runtime.lastError) return;        // background sliep / geen antwoord
        const form = resp && resp.form;
        if (!form || handled) return;
        const url = toUrl(form);
        if (!url) return;
        handled = true;
        window.location.href = url;
      });
    } catch (e) { busy = false; }
  }

  // ZorgDomein is een SPA: na zdlogin "/" → client-side naar /dashboard. Betrouwbaar
  // detecteren via een korte poll-loop (max 45s), stopt zodra we doorgeschakeld hebben.
  const startTs = Date.now();
  const timer = setInterval(() => {
    if (handled || Date.now() - startTs > 45000) { clearInterval(timer); return; }
    checkBridgePending();
  }, 700);
  checkBridgePending();
})();
