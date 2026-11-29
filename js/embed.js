/**
 * Módulo de integración en iframe (CMS bCube · Diario de Noticias de Navarra)
 * - Detecta automáticamente si la web está embebida en un iframe (o ?embed=1)
 * - Aplica la clase body.is-embed para ocultar cabecera/pie redundantes
 * - Envía la altura real al padre vía postMessage (sin doble scroll)
 * - Sincroniza ?municipio= con la URL del periódico en bCube para compartir enlaces reales
 */
window.DN_EMBED = (() => {
  const params = new URLSearchParams(window.location.search);
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const isEmbed = inIframe || params.get('embed') === '1';
  const parentBaseUrl = params.get('parentUrl') || '';

  if (isEmbed) {
    document.documentElement.classList.add('is-embed');
    document.body.classList.add('is-embed');
  }

  let lastHeight = 0;
  let rafId = null;

  function postToParent(payload) {
    if (!inIframe) return;
    try {
      window.parent.postMessage(payload, '*');
    } catch {
      // Silencioso si el padre restringe mensajes
    }
  }

  function sendHeight(force = false) {
    if (!inIframe) return;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      const h = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight,
        document.body.offsetHeight
      );
      if (force || Math.abs(h - lastHeight) > 2) {
        lastHeight = h;
        postToParent({ type: 'dn-elecciones-resize', height: h });
      }
    });
  }

  function notifyRouteChange(munSlug, year, title) {
    if (!inIframe) return;
    postToParent({
      type: 'dn-elecciones-route',
      municipio: munSlug || '',
      ano: year || '2026',
      title: title || document.title,
    });
  }

  function requestParentScrollTop() {
    if (!inIframe) return;
    postToParent({ type: 'dn-elecciones-scroll-top' });
  }

  function getShareUrl() {
    if (isEmbed && parentBaseUrl) {
      try {
        const u = new URL(parentBaseUrl);
        const cur = new URL(window.location.href);
        const mun = cur.searchParams.get('municipio');
        const ano = cur.searchParams.get('ano');
        if (mun) u.searchParams.set('municipio', mun);
        else u.searchParams.delete('municipio');
        if (ano === '2023') u.searchParams.set('ano', '2023');
        else u.searchParams.delete('ano');
        return u.toString();
      } catch {
        return window.location.href;
      }
    }
    return window.location.href;
  }

  if (inIframe) {
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => sendHeight(false));
      ro.observe(document.body);
    }
    window.addEventListener('load', () => sendHeight(true));
    window.addEventListener('resize', () => sendHeight(true));
    setInterval(() => sendHeight(false), 1000);
  }

  return {
    isEmbed,
    inIframe,
    sendHeight,
    notifyRouteChange,
    requestParentScrollTop,
    getShareUrl,
  };
})();
