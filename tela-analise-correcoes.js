window.TelaAnalise = `
  <section id="page-analise" class="page">
    <div class="toolbar" style="margin-top:0;">
      <button class="pill active" id="pillMonitor" data-action="switchAnaliseTab" data-arg0="monitor">${iconSvg('chart')} Monitor do sistema</button>
      <button class="pill" id="pillBench" data-action="switchAnaliseTab" data-arg0="bench">${iconSvg('trophy')} Benchmark</button>
    </div>

    <div id="viewMonitor">
      <div class="section-header monitor-page-header">
        <h2>Monitor do sistema</h2>
        <span class="monitor-live-status"><i></i> AO VIVO</span>
      </div>
      <div class="cards-4">
        <div class="glass-card"><div class="card-label">Processador</div><div class="card-val" id="monCpuPct">--%</div><div class="card-sub">Tempo real</div></div>
        <div class="glass-card"><div class="card-label">RAM</div><div class="card-val" id="monRamPct">--%</div><div class="card-sub" id="monRamSub">-- / -- GB</div></div>
        <div class="glass-card"><div class="card-label">Disco</div><div class="card-val" id="monDiskPct">--%</div><div class="card-sub" id="monDiskSub">Disco C:</div></div>
        <div class="glass-card"><div class="card-label">Processos</div><div class="card-val" id="monProcs">--</div><div class="card-sub">Processos ativos no Windows</div></div>
      </div>

      <div style="display:grid;grid-template-columns:1.45fr 1fr;gap:14px;">
        <div class="glass-card">
          <div class="section-header">
            <span>Desempenho em tempo real</span>
            <div style="display:flex;gap:6px;">
              <button class="pill active" id="chartTabCpu" data-action="setMonitorChartMode" data-arg0="cpu">Processador</button>
              <button class="pill" id="chartTabRam" data-action="setMonitorChartMode" data-arg0="ram">RAM</button>
              <button class="pill" id="chartTabGpu" data-action="setMonitorChartMode" data-arg0="gpu">GPU</button>
            </div>
          </div>
          <canvas id="rtChart" width="620" height="250" style="width:100%;height:250px;"></canvas>
        </div>

        <div class="glass-card">
          <div class="section-header">
            <span>Atividade do sistema</span>
            <select class="select-dark" id="monProcModeSelect" style="padding:4px 8px;font-size:11.5px;" data-action="setMonitorProcessMode" data-action-event="change" data-arg0="__this_value__">
              <option value="proc">Por processo</option>
              <option value="app">Por aplicativo</option>
            </select>
          </div>
          <div id="monProcList"></div>
        </div>
      </div>

      <details class="glass-card monitor-inventory" data-action="refreshDiagnosticsIfOpen" data-action-event="toggle" data-arg0="__this__">
        <summary>Inventário e diagnóstico do hardware</summary>
        <div class="section-header">
          <p class="bench-note">Leitura local do hardware, discos e eventos do Windows.</p>
          <button class="btn-glass" data-action="refreshSystemDiagnostics">Atualizar diagnóstico</button>
        </div>
        <div class="cards-4" id="diagnosticHardwareCards">
          <div class="glass-card"><div class="card-label">Processador</div><div class="card-val" id="diagCpu">Lendo...</div><div class="card-sub" id="diagCpuSub">Núcleos e clock</div></div>
          <div class="glass-card"><div class="card-label">Placa-mãe</div><div class="card-val" id="diagBoard" style="font-size:15px;">Lendo...</div><div class="card-sub" id="diagBoardSub">Fabricante e BIOS</div></div>
          <div class="glass-card"><div class="card-label">Memória física</div><div class="card-val" id="diagRam">Lendo...</div><div class="card-sub" id="diagRamSub">Módulos instalados</div></div>
          <div class="glass-card"><div class="card-label">Armazenamento</div><div class="card-val" id="diagDisk">Lendo...</div><div class="card-sub" id="diagDiskSub">Volumes e unidades</div></div>
        </div>
      </details>
    </div>

    <div id="viewBench" style="display:none;">
      <div class="bench-banner">
        <div class="bench-planet"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;position:relative;z-index:2;">
          <div>
            <div class="card-label">FELIPEFPS • TESTE DE DESEMPENHO</div>
            <h2 id="benchStage" style="margin-top:4px;font-size:22px;">Benchmark</h2>
            <div id="benchPctLabel" style="font-size:12px;color:#6ee7b7;margin-top:2px;">3 rodadas • CPU, GPU WebGL e memória • medições locais</div>
          </div>
          <button class="btn-neon" id="btnStartBench" data-action="startBenchmark">${iconSvg('play')} Iniciar teste</button>
        </div>
        <div class="progress-track"><div class="progress-fill" id="benchBar"></div></div>
      </div>

      <div class="glass-card bench-compare-toolbar" style="margin-bottom:14px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:12px;color:var(--text-muted);">Resultado:</span>
          <select class="select-dark" id="benchHistA" data-action="compareBenchmarks" data-action-event="change"></select>
          <span style="font-size:12px;color:var(--text-muted);">Comparar com:</span>
          <select class="select-dark" id="benchHistB" data-action="compareBenchmarks" data-action-event="change"></select>
        </div>
        <div id="benchCompareStatus" style="font-size:12px;color:var(--gamer-glow);font-weight:700;">Selecione testes salvos</div>
      </div>

      <div class="bench-score-panel">
        <div class="bench-total-score">
          <div class="card-label">ÍNDICE FELIPEFPS</div>
          <div class="card-val" id="scoreTotal">--</div>
          <div class="card-sub" id="diffTotal">Execute um teste medido nesta máquina.</div>
        </div>
        <div class="bench-component-score">
          <div class="card-label">Processador</div>
          <div class="card-val" id="scoreCpu">--</div>
          <div class="card-sub" id="diffCpu">Sem comparação</div>
        </div>
        <div class="bench-component-score">
          <div class="card-label">Placa de vídeo</div>
          <div class="card-val" id="scoreGpu">--</div>
          <div class="card-sub" id="diffGpu">Sem comparação</div>
        </div>
        <div class="bench-component-score">
          <div class="card-label">Memória</div>
          <div class="card-val" id="scoreMem">--</div>
          <div class="card-sub" id="diffMem">Sem comparação</div>
        </div>
        <div class="bench-score-footer">
          <span id="benchHardwareLabel">Hardware detectado ao iniciar o FelipeFPS</span>
          <span>Índice local de CPU, GPU e memória; compare apenas testes da mesma versão.</span>
        </div>
      </div>

      <details class="glass-card bench-accordion" open>
        <summary>Modo avançado <span id="benchDetailDate" class="card-sub">Nenhum resultado</span></summary>
        <div class="bench-advanced-content">
          <table class="data-table">
            <thead><tr><th>Etapa</th><th>Índice</th><th>Medições</th></tr></thead>
            <tbody id="benchDetailsRows"><tr><td colspan="3">Execute um teste real para ver as medições.</td></tr></tbody>
          </table>
          <p class="bench-note">O teste repete três rodadas locais de CPU, memória, GPU via WebGL e armazenamento temporário. O índice serve para comparar execuções da mesma versão neste PC; não representa FPS em jogos nem uma pontuação universal.</p>
        </div>
      </details>

      <details class="glass-card bench-accordion">
        <summary>Classificação dos seus testes</summary>
        <div id="benchRankingList" class="bench-advanced-content"><p class="bench-note">Os resultados salvos aparecerão aqui.</p></div>
      </details>

      <details class="glass-card bench-accordion">
        <summary>Temporizador e resposta de entrada</summary>
        <div class="bench-advanced-content">
          <h3>Resposta do aplicativo</h3>
          <p class="bench-note">Estimativa do tempo entre o recebimento do clique pelo FelipeFPS e o próximo quadro da interface. Não mede atraso do mouse, teclado ou monitor.</p>
          <div class="latency-pad" id="latencyPad" role="button" tabindex="0">Clique ou pressione Enter/Espaço nesta área para medir a resposta.</div>
          <div class="bench-latency-result">Última medição <strong id="latencyMsVal">-- ms</strong></div>
        </div>
      </details>
    </div>
  </section>
`;
window.TelaCorrecoes = `
  <section id="page-correcoes" class="page">
    <div class="toolbar" style="margin-top:0;">
      <button class="pill active" id="pillListaCorr" data-action="switchCorrecoesTab" data-arg0="lista">${iconSvg('list')} Catálogo</button>
      <button class="pill" id="pillFerramentas" data-action="switchCorrecoesTab" data-arg0="ferramentas">${iconSvg('toolbox')} Ferramentas</button>
      <button class="pill" id="pillBackup" data-action="switchCorrecoesTab" data-arg0="backup">${iconSvg('rotate')} Backup/Reversão</button>
    </div>

    <div id="viewListaCorr" class="correction-catalog-layout">
      <aside class="glass-card correction-category-panel" id="corrCatsSide"></aside>
      <div class="correction-catalog-content">
        <div class="section-header correction-catalog-header">
          <div class="correction-catalog-heading"><h2 id="corrTitle">Correções</h2><p id="corrSub">56 de 56 correções</p></div>
          <input class="search-input correction-catalog-search" id="corrSearchInput" placeholder="Pesquisar correções..." data-action="renderCorrecoesList" data-action-event="input" data-arg0="@winOr:_currCorrCat:Todas" data-arg1="__this_value__" />
        </div>
        <div id="corrItemsList" class="correction-items-list"></div>
      </div>
    </div>

    <div id="viewFerramentas" style="display:none;">
      <div style="margin-bottom:14px;">
        <h2>Ferramentas</h2>
        <p style="font-size:12px;color:var(--text-muted)">Abra um utilitário para diagnosticar e resolver problemas de forma rápida.</p>
      </div>
      <div class="cards-2" id="toolsGrid"></div>
    </div>

    <div id="viewBackup" style="display:none;">
      <div class="section-header">
        <div>
          <h2>Backup/Reversão</h2>
          <p style="font-size:12px;color:var(--text-muted)">Restaure os estados do catálogo ou use pontos de restauração do Windows.</p>
        </div>
        <button class="btn-glass" data-action="refreshBackupsAndRestorePoints">Atualizar</button>
      </div>
      <div class="backup-section-heading">
        <h3>Backups do FelipeFPS</h3>
        <div class="backup-actions">
          <button class="btn-glass" id="clearTweakBackupsButton" data-action="confirmClearTweakBackups">Limpar lista</button>
          <button class="btn-neon" data-action="createTweakBackup">Criar backup</button>
        </div>
      </div>
      <div class="cards-2 backup-summary">
        <div class="glass-card backup-snapshot-card">
          <h3>Backup inicial do FelipeFPS</h3>
          <p class="card-sub">Snapshot inicial das preferências do catálogo neste PC.</p>
          <div class="backup-snapshot-meta"><strong id="initialTweakBackupDate">Preparando...</strong><span id="initialTweakBackupCount">-- estados</span></div>
          <div class="backup-actions">
            <button class="btn-neon" data-action="openInitialTweakBackupRestore">Restaurar ajustes</button>
            <button class="btn-glass" data-action="openInitialTweakBackupRestore">Escolher ajustes</button>
          </div>
        </div>
        <div class="glass-card backup-snapshot-card">
          <h3>Último backup manual</h3>
          <p class="card-sub">Crie uma cópia antes de alterar os estados do catálogo.</p>
          <div class="backup-snapshot-meta"><strong id="latestTweakBackup">Nenhuma cópia salva</strong><span id="latestTweakBackupCount">Ainda sem dados para comparar.</span></div>
          <button class="btn-glass" id="compareTweakBackupButton" data-action="compareAndRevertLatestBackup" disabled>Comparar e reverter</button>
        </div>
      </div>
      <p class="bench-note backup-disclaimer">Os backups do FelipeFPS guardam estados do catálogo em um arquivo local e não são criptografados. Eles não representam o Registro real nem substituem um ponto de restauração do Windows.</p>
      <div class="glass-card windows-restore-card">
        <div class="section-header">
          <div><h3>Restauração do Windows</h3><p class="card-sub">Selecione um ponto anterior ao problema para recuperar o sistema.</p></div>
          <div class="backup-actions"><button class="btn-glass" data-action="loadRestorePoints">Atualizar</button><button class="btn-glass" data-action="openSystemProtection">Proteção do Sistema</button><button class="btn-neon" data-action="createRestorePoint">Criar ponto</button></div>
        </div>
        <div class="windows-restore-controls">
          <select class="select-dark" id="restorePointSelect" aria-label="Ponto de restauração do Windows"><option value="">Carregando pontos...</option></select>
          <button class="btn-glass" id="restoreWindowsButton" data-action="restoreSelectedWindowsPoint" disabled>Restaurar Windows</button>
        </div>
        <p id="restorePointsStatus" class="bench-note">Os pontos disponíveis dependem da Proteção do Sistema do Windows. Para gerenciar ou excluir pontos, abra a ferramenta do próprio Windows.</p>
      </div>
      <div class="glass-card backup-list-card">
        <div class="section-header"><span>Backups manuais anteriores</span><span class="card-sub" id="backupCurrentCount">Estados atuais do catálogo</span></div>
        <div id="tweakBackupList"><p style="color:var(--text-muted);font-size:12px;">Carregando backups...</p></div>
      </div>
      <div class="glass-card" style="margin-top:14px;">
        <div class="section-header"><span>Histórico de correções</span><button class="btn-glass" data-action="loadCorrectionHistory">Atualizar</button></div>
        <div id="correctionHistoryList"><p style="color:var(--text-muted);font-size:12px;">Nenhuma correção registrada.</p></div>
      </div>
    </div>
  </section>
`;

window.TelaConfig = `
  <section id="page-config" class="page">
    <h2>Configurações</h2>
    <p style="font-size:12px;color:var(--text-muted);margin-bottom:16px;">Contas, preferências e informações do aplicativo FelipeFPS.</p>

    <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:16px;">
      <div>
        <div class="glass-card" style="margin-bottom:14px;">
          <h3 style="font-size:14px;margin-bottom:12px;">Interface e Comportamento</h3>
          <div class="item-row">
            <div class="item-info"><h4>Idioma</h4><p>Idioma exibido na interface</p></div>
            <span class="pro-badge">Português (Brasil)</span>
          </div>
          <div class="item-row">
            <div class="item-info"><h4>Efeito translúcido (Acrylic)</h4><p>Suavidade da janela transparente</p></div>
            <select class="select-dark" data-action="setGlassOpacity" data-action-event="change" data-arg0="__this_value__">
              <option value="0.84">Normal (padrão)</option>
              <option value="0.60">Máximo (mais transparente)</option>
              <option value="0.94">Mínimo (mais escuro)</option>
            </select>
          </div>
          <div class="item-row">
            <div class="item-info"><h4>Densidade compacta</h4><p>Reduz o espaçamento entre listas e cartões</p></div>
            <label class="switch"><input type="checkbox" data-action="setCompactMode" data-action-event="change" data-arg0="__this_checked__"><span class="slider"></span></label>
          </div>
          <div class="item-row">
            <div class="item-info"><h4>Posição da navegação</h4><p>Alternar entre barra superior e lateral esquerda</p></div>
            <select class="select-dark" data-action="setNavPosition" data-action-event="change" data-arg0="__this_value__">
              <option value="top">Superior</option>
              <option value="left">Lateral esquerda</option>
            </select>
          </div>
        </div>

        <div class="glass-card">
          <h3 style="font-size:14px;margin-bottom:12px;">Conta</h3>
          <div class="item-row">
            <div class="item-info"><h4>Perfil local</h4><p>Configuração principal deste computador</p></div>
            <span class="pro-badge">LOCAL</span>
          </div>
        </div>
      </div>

      <div>
        <div class="glass-card" style="margin-bottom:14px;">
          <h3 style="font-size:14px;margin-bottom:12px;">Sistema e manutenção</h3>
          <div class="item-row"><div class="item-info"><h4>Sistema Operacional</h4><p id="cfgOsText">Detectando sistema...</p></div></div>
          <div class="item-row"><div class="item-info"><h4>Versão do FelipeFPS</h4><p>v1.0.0 • Você já está na última versão</p></div></div>
          <div class="item-row"><div class="item-info"><h4>Permissão administrativa</h4><p id="cfgElevationStatus">Verificando...</p></div></div>
        </div>

        <div class="glass-card" style="margin-top:14px;">
          <h3 style="font-size:14px;margin-bottom:12px;">Histórico de operações</h3>
          <div id="operationHistoryList" style="max-height:220px;overflow-y:auto;"></div>
          <button class="btn-glass" style="margin-top:10px;" data-action="clearOperationHistory">Limpar histórico</button>
        </div>

        <div class="glass-card">
          <h3 style="font-size:14px;margin-bottom:12px;">Ferramentas</h3>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn-glass" data-action="exportAppPreferences">Exportar preferências</button>
            <button class="btn-glass" data-action="importAppPreferences">Importar preferências</button>
            <button class="btn-glass" data-action="openAppStateFolder">Abrir pasta do app</button>
            <button class="btn-glass" data-action="openResetPreferencesReview">Restaurar padrões</button>
            <button class="btn-glass" data-action="cleanAllItems" data-arg0="todas">Limpar cache</button>
          </div>
        </div>
      </div>
    </div>
  </section>
`;

