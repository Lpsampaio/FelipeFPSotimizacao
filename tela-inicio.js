window.TelaInicio = `
  <section id="page-inicio" class="page active">
    <div class="home-grid">
      <div class="orb-wrapper">
        <div class="orb-ring-outer"></div>
        <div class="orb-orbit-1"></div>
        <div class="orb-orbit-2"></div>
        <div class="orb-ring-inner">
          <div class="orb-pct" id="homeOptPct">0,0%</div>
          <div class="orb-sub">Otimização atual</div>
        </div>
      </div>

      <div>
        <div class="pc-tag" id="homePcName">${iconSvg('desktop')}<span id="homePcHostname">Detectando PC...</span></div>
        <h1 class="hero-title">Olá, <span>FelipeFPS</span></h1>
        <div class="hw-line" id="homeHwSpecs">Lendo informações de hardware...</div>

        <div class="action-row">
          <button class="btn-neon" data-action="goPage" data-arg0="otimizacao" data-arg1="oneclick">${iconSvg('bolt')} Otimização 1 CLICK</button>
          <button class="btn-glass" data-action="goPage" data-arg0="otimizacao" data-arg1="ajustes">Explorar ajustes</button>
          <button class="btn-glass" data-action="goPage" data-arg0="analise" data-arg1="bench">Benchmark</button>
        </div>

        <div class="home-summary-strip">
          <div><span>Ajustes do catálogo</span><strong id="statAjustes">Lendo...</strong></div>
          <div><span>Energia</span><strong id="homeEnergySummary">--</strong></div>
          <div><span>Privacidade</span><strong id="homePrivacySummary">--</strong></div>
          <div><span>Processos ativos</span><strong id="homeProcessCount">--</strong></div>
        </div>

        <div class="section-header">
          <span>Uso do sistema</span>
          <span class="link-neon" data-action="goPage" data-arg0="analise" data-arg1="monitor">Abrir monitor ›</span>
        </div>

        <div class="home-usage-card">
          <div class="home-usage-metric">
            <div><span>CPU</span><strong id="homeCpuPct">--%</strong></div>
            <div class="home-usage-track"><i id="homeCpuBar"></i></div>
          </div>
          <div class="home-usage-metric">
            <div><span>RAM <small id="homeRamDetail">-- / -- GB</small></span><strong id="homeRamPct">--%</strong></div>
            <div class="home-usage-track"><i id="homeRamBar"></i></div>
          </div>
          <div class="home-usage-metric">
            <div><span>Armazenamento <small id="homeDiskDetail">Disco C:</small></span><strong id="homeDiskPct">--%</strong></div>
            <div class="home-usage-track"><i id="homeDiskBar"></i></div>
          </div>
        </div>

        <div class="section-header home-quick-title"><span>Acesso rápido</span></div>
        <div class="cards-3">
          <div class="glass-card clickable home-quick-card" data-action="goPage" data-arg0="otimizacao" data-arg1="limpeza"><span>${iconSvg('clean')}</span><strong>Limpeza</strong><i>›</i></div>
          <div class="glass-card clickable home-quick-card" data-action="goPage" data-arg0="otimizacao" data-arg1="inicializacao"><span>${iconSvg('rocket')}</span><strong>Inicialização</strong><i>›</i></div>
          <div class="glass-card clickable home-quick-card" data-action="goPage" data-arg0="correcoes"><span>${iconSvg('tools')}</span><strong>Ferramentas</strong><i>›</i></div>
        </div>
      </div>
    </div>
  </section>
`;
