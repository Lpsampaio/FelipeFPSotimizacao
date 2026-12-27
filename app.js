// Bootstrap do renderer: executado por ultimo (apos renderer-*.js),
// apenas dispara a inicializacao. A logica vive nos modulos por dominio.
window.FelipeApp.updateOptPercentage();
window.FelipeApp.renderCorrecoesList('Todas', '');
window.FelipeApp.initHardwareAndMetrics();
window.FelipeApp.initializeAppState();
setInterval(() => {
  if (!document.hidden) window.FelipeApp.updateAllMetricsNow();
}, 1500);
