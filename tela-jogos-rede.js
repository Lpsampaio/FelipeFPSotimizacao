window.TelaRede = `
  <section id="page-rede" class="page">
    <div class="dns-page-wrap">
      <div class="section-header dns-page-header">
        <div>
          <h2>Benchmark de DNS</h2>
          <p>O teste começa ao abrir esta página e compara cinco consultas DNS reais por servidor.</p>
        </div>
        <button class="btn-neon" id="dnsMeasureButton" onclick="runDnsBenchmark()">Medir novamente</button>
      </div>

      <div class="dns-network-card">
        <div class="dns-network-main">
          <div class="card-label">Conexão principal: <strong id="networkAdapterName">Detectando...</strong></div>
          <div class="dns-network-row"><span>IP local</span><span class="dns-network-row-value" id="dnsLocalIp">Detectando...</span><button class="dns-value-toggle" id="dnsIpToggle" onclick="toggleDnsNetworkDetails()">Mostrar</button></div>
          <div class="dns-network-row"><span>Gateway</span><span class="dns-network-row-value" id="networkGateway">--</span><button class="dns-value-toggle" id="dnsGatewayToggle" onclick="toggleDnsNetworkDetails()">Mostrar</button></div>
          <div class="dns-network-row"><span>DNS IPv4 atual</span><span class="dns-network-row-value" id="currentDnsDisplay">Detectando...</span></div>
        </div>
        <div class="dns-network-actions">
          <button class="btn-glass" onclick="runCmdToast('ipconfig /flushdns', 'Cache DNS limpo!')">Limpar cache DNS</button>
          <button class="btn-glass" id="restoreDnsButton" onclick="openRestoreDnsReview()" disabled>Restaurar DNS anterior</button>
        </div>
      </div>

      <div class="dns-recommended-card">
        <div>
          <div class="card-label">DNS recomendado</div>
          <div class="dns-recommended-name" id="bestDnsName">Aguardando medição</div>
          <div class="dns-recommended-summary" id="dnsTestSummary">Aguardando medição dos servidores DNS.</div>
        </div>
        <div class="dns-recommended-action">
          <div id="bestDnsPing">-- ms</div>
          <button class="btn-neon" id="applyBestDnsButton" onclick="applyBestDns()" disabled>Aplicar este DNS</button>
        </div>
      </div>

      <div class="dns-section-title">Servidores públicos</div>
      <p class="dns-section-subtitle">O resultado mostra respostas válidas, mediana e variação. Aplicar altera somente o adaptador principal.</p>
      <div id="dnsList" class="dns-server-table">
        <div class="dns-loading">O teste começa automaticamente quando esta tela é aberta.</div>
      </div>
    </div>
  </section>
`;

window.TelaJogos = `
  <section id="page-jogos" class="page">
    <div class="toolbar" style="margin-top:0;">
      <button class="pill active" id="pillAjusteJogos" onclick="switchJogosTab('ajustejogos')">${iconSvg('tune')} Ajustar para jogos</button>
      <button class="pill" id="pillModoJogos" onclick="switchJogosTab('modojogos')">${iconSvg('gamepad')} Modo Jogos</button>
      <button class="pill" id="pillLiveBoost" onclick="switchJogosTab('liveboost')">${iconSvg('bolt')} Live Boost</button>
    </div>

    <div id="viewAjusteJogos">
      <div class="game-adjust-wrap">
        <div class="section-header" style="margin-bottom:10px;">
          <div>
            <h2>Ajustar para jogos</h2>
            <p style="font-size:12px;color:var(--text-muted)">Revise ajustes antes de aplicar mudanças ao sistema.</p>
          </div>
        </div>

        <div class="glass-card game-name-card">
          <strong>FelipeFPS</strong>
        </div>

        <div class="game-shortcuts">
          <button class="game-shortcut" onclick="goPage('otimizacao','ajustes')"><span>${iconSvg('settings')}</span><b>Revisar otimizações</b><i>›</i></button>
          <button class="game-shortcut" onclick="goPage('analise','bench')"><span>${iconSvg('chart')}</span><b>Benchmark</b><i>›</i></button>
          <button class="game-shortcut" onclick="switchJogosTab('liveboost')"><span>${iconSvg('timer')}</span><b>Temporização</b><i>›</i></button>
        </div>

        <div class="game-adjust-card">
          <div class="game-adjust-row">
            <div class="item-info"><h4>Modo de Jogo do Windows</h4><p>Dá prioridade aos jogos reconhecidos pelo Windows durante a partida.</p></div>
            <label class="switch"><input type="checkbox" checked onchange="openGameTweakReview('game-mode',this.checked,this)"><span class="slider"></span></label>
          </div>
          <div class="game-adjust-row">
            <div class="item-info"><h4>Capturas e gravação</h4><p>Permite gravar ou capturar no jogo com recursos como o Game Bar.</p></div>
            <label class="switch"><input type="checkbox" onchange="openGameTweakReview('game-dvr',this.checked,this)"><span class="slider"></span></label>
          </div>
          <div class="game-adjust-row">
            <div class="item-info"><h4>Preferência de GPU por jogo</h4><p id="gpuDeviceLabel">Detectando placa de vídeo...</p></div>
            <div class="game-gpu-select">
              <button class="btn-glass" onclick="openWindowsSettings('ms-settings:display-advancedgraphics')">Configurações Gráficas</button>
            </div>
          </div>
          <div class="game-adjust-row">
            <div class="item-info"><h4>Taxa de atualização da tela</h4><p id="displayRefreshLabel">Consultando monitor principal...</p></div>
            <div class="game-refresh-select">
              <button class="btn-glass" onclick="openWindowsSettings('ms-settings:display')">Configurações de Tela</button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div id="viewModoJogos" style="display:none;">
      <div class="mode-games-reference">
        <div class="mode-games-notice">
          <span class="mode-games-notice-icon">${iconSvg('info')}</span>
          <div><strong>Biblioteca e preferências de jogo</strong><p>Explore os jogos detectados neste PC e configure preferências locais de inicialização.</p></div>
          <div class="mode-games-notice-actions">
            <button class="btn-neon" onclick="switchJogosTab('liveboost')">Abrir Live Boost</button>
          </div>
        </div>
        <div class="mode-games-section-head">
          <div><h2>Modo Jogos</h2><p>Escolha um jogo da biblioteca e inicie diretamente ou com atraso configurado.</p></div>
          <button class="btn-glass" onclick="loadInstalledGames()">${iconSvg('search')} Buscar jogos</button>
        </div>
        <div class="mode-games-action-row">
          <button class="mode-games-action" onclick="switchJogosTab('liveboost')"><span>${iconSvg('gamepad')}</span><div><h4>Sessões de jogos</h4><p>Configure prioridade de processo e limpeza no Live Boost.</p></div></button>
          <button class="mode-games-action" onclick="loadInstalledGames()"><span>${iconSvg('list')}</span><div><h4>Acompanhar biblioteca</h4><p>Atualiza os jogos detectados no Windows.</p></div></button>
        </div>
        <div class="mode-games-full-grid">
          <div class="glass-card mode-library-full">
            <div class="section-header">
              <span>Biblioteca instalada</span>
              <select class="select-dark" id="gameStoreFilter" onchange="loadInstalledGames()">
                <option value="todas">Todas</option>
                <option value="Steam">Steam</option>
                <option value="Epic">Epic Games</option>
                <option value="GOG">GOG Galaxy</option>
                <option value="Riot">Riot Games</option>
                <option value="Ubisoft">Ubisoft</option>
              </select>
            </div>
            <input class="search-input" id="gameSearchInput" style="width:100%;margin-bottom:10px;" placeholder="Buscar jogo instalado..." oninput="loadInstalledGames()" />
            <div id="installedGamesList"></div>
          </div>

          <div class="mode-games-right">
            <div class="glass-card mode-settings-full">
              <div class="section-header"><span>Preferências ao iniciar o jogo</span></div>
              <div class="mode-setting-row">
                <div class="item-info"><h4>Priorizar processo do jogo</h4></div>
                <label class="switch"><input type="checkbox" data-game-pref="priority" onchange="saveGamePreference('global','priority',this.checked)"><span class="slider"></span></label>
              </div>
              <div class="mode-setting-row">
                <div class="item-info"><h4>Somente em primeiro plano</h4></div>
                <label class="switch"><input type="checkbox" data-game-pref="foreground" onchange="saveGamePreference('global','foreground',this.checked)"><span class="slider"></span></label>
              </div>
              <div class="mode-setting-row">
                <div class="item-info"><h4>Monitorar a Task Manager no jogo</h4></div>
                <label class="switch"><input type="checkbox" data-game-pref="taskManager" onchange="saveGamePreference('global','taskManager',this.checked)"><span class="slider"></span></label>
              </div>
              <div class="mode-setting-select">
                <label for="gameStartDelaySelect">Atraso ao iniciar</label>
                <select class="select-dark" id="gameStartDelaySelect" onchange="saveGamePreference('global','startDelay',this.value)"><option value="0">Sem atraso</option><option value="5">5 segundos</option><option value="10">10 segundos</option><option value="20">20 segundos</option></select>
              </div>
            </div>

            <div class="glass-card mode-graphics-full">
              <button class="mode-disclosure-head" onclick="toggleModeDisclosure(this)"><span>Jogo selecionado para iniciar</span><i>⌃</i></button>
              <p>Escolha qual jogo da biblioteca detectada será iniciado ao clicar em Iniciar jogo.</p>
              <select class="select-dark" id="modeExecutableSelect"><option value="">Carregando biblioteca...</option></select>
            </div>

            <div class="glass-card mode-settings-full">
              <div class="mode-setting-row">
                <div class="item-info"><h4>Preferir GPU de alto desempenho</h4></div>
                <label class="switch"><input type="checkbox" data-game-pref="gpuHigh" checked onchange="saveGamePreference('global','gpuHigh',this.checked)"><span class="slider"></span></label>
              </div>
              <div class="mode-setting-row">
                <div class="item-info"><h4>Otimizar jogos em janela sem borda</h4></div>
                <label class="switch"><input type="checkbox" data-game-pref="borderless" checked onchange="saveGamePreference('global','borderless',this.checked)"><span class="slider"></span></label>
              </div>
            </div>

            <div class="glass-card mode-settings-full">
              <button class="mode-disclosure-head" onclick="toggleModeDisclosure(this)"><span>Live Boost: núcleos do jogo</span><i>⌃</i></button>
              <div class="mode-setting-row">
                <div class="item-info"><h4>Evitar processador lógico 0</h4></div>
                <label class="switch"><input type="checkbox" data-game-pref="avoidCore0" onchange="saveGamePreference('global','avoidCore0',this.checked)"><span class="slider"></span></label>
              </div>
              <div class="mode-setting-row">
                <div class="item-info"><h4>Usar uma thread por núcleo</h4></div>
                <label class="switch"><input type="checkbox" data-game-pref="oneThreadPerCore" onchange="saveGamePreference('global','oneThreadPerCore',this.checked)"><span class="slider"></span></label>
              </div>
              <div class="mode-setting-row">
                <div class="item-info"><h4>Escolher processadores manualmente</h4></div>
                <label class="switch"><input type="checkbox" data-game-pref="manualProcessors" onchange="saveGamePreference('global','manualProcessors',this.checked)"><span class="slider"></span></label>
              </div>
            </div>

            <button class="mode-start-button" onclick="launchSelectedGame()">Iniciar jogo</button>
          </div>
        </div>

        <div class="mode-games-warning">Visualização dos recursos: ao finalizar o jogo, os ajustes temporários podem ser restaurados conforme as preferências escolhidas.</div>
      </div>
    </div>

    <div id="viewLiveBoost" style="display:none;">
      <div class="liveboost-full">
        <div class="section-header liveboost-header">
          <div>
            <h2>Live Boost</h2>
            <p>Procura uma partida em tempo real para aplicar ajustes ao jogo e reduzir atividades em segundo plano.</p>
          </div>
        </div>

        <div class="liveboost-card liveboost-detect-card">
          <div class="liveboost-row">
            <div class="item-info">
              <h4>Ativar Live Boost durante a partida</h4>
              <p id="detectedGameStatus">Encontra o processo do jogo e aplica somente as opções selecionadas.</p>
            </div>
            <label class="switch"><input type="checkbox" id="chkAutoDetectGame" checked onchange="toggleLiveBoostOption('autodetect',this.checked)"><span class="slider"></span></label>
          </div>
          <div class="liveboost-add-row">
            <input class="search-input" id="customGameExe" placeholder="Adicionar executável do jogo (ex: TslGame.exe)" />
            <button class="btn-glass" onclick="addCustomGameExe()">+ Adicionar</button>
            <button class="btn-neon" onclick="scanRunningGames()">Detectar agora</button>
          </div>
          <div id="trackedGamesTags" class="liveboost-tags"></div>
        </div>

        <div class="liveboost-card">
          <button class="liveboost-disclosure open" onclick="toggleLiveBoostDisclosure(this)">
            <span>Otimização durante a partida</span><i>⌃</i>
          </button>
          <div class="liveboost-content">
            <div class="liveboost-row">
              <div class="item-info"><h4>Núcleos do jogo</h4><p>Reduz o uso da CPU pelos núcleos disponíveis e define prioridade alta ao jogo.</p></div>
              <label class="switch"><input type="checkbox" id="lbCores" checked onchange="toggleLiveBoostOption('cores',this.checked)"><span class="slider"></span></label>
            </div>
            <div class="liveboost-row">
              <div class="item-info"><h4>Aplicativos em segundo plano</h4><p>Pausa temporariamente aplicativos em segundo plano que interferem no jogo.</p></div>
              <label class="switch"><input type="checkbox" id="lbBgApps" checked onchange="toggleLiveBoostOption('bgapps',this.checked)"><span class="slider"></span></label>
            </div>
            <div class="liveboost-row">
              <div class="item-info"><h4>Serviços</h4><p>Não interrompe serviços críticos do Windows automaticamente.</p></div>
              <label class="switch"><input type="checkbox" id="lbServices" onchange="toggleLiveBoostOption('services',this.checked)"><span class="slider"></span></label>
            </div>
            <div class="liveboost-row">
              <div class="item-info"><h4>RAM</h4><p>Atualiza os indicadores sem fechar aplicativos essenciais.</p></div>
              <label class="switch"><input type="checkbox" id="lbRam" checked onchange="toggleLiveBoostOption('ram',this.checked)"><span class="slider"></span></label>
            </div>
          </div>
        </div>

        <div class="liveboost-card">
          <button class="liveboost-disclosure open" onclick="toggleLiveBoostDisclosure(this)">
            <span>Opções avançadas</span><i>⌃</i>
          </button>
          <div class="liveboost-content">
            <div class="liveboost-row">
              <div class="item-info"><h4>Silenciar áudio da área de trabalho</h4><p>Reduz áudio de aplicativos secundários durante a partida.</p></div>
              <label class="switch"><input type="checkbox" id="lbAudio" onchange="toggleLiveBoostOption('audio',this.checked)"><span class="slider"></span></label>
            </div>
            <div class="liveboost-row">
              <div class="item-info"><h4>Fechar o Explorer</h4><p>Esta opção não é aplicada nesta versão segura.</p></div>
              <label class="switch"><input type="checkbox" id="lbExplorer" disabled><span class="slider"></span></label>
            </div>
            <div class="liveboost-row">
              <div class="item-info"><h4>Pausar atualizações em segundo plano</h4><p>Evita atividade não essencial da Store e do Windows Update.</p></div>
              <label class="switch"><input type="checkbox" id="lbUpdates" onchange="toggleLiveBoostOption('updates',this.checked)"><span class="slider"></span></label>
            </div>
          </div>
        </div>

        <div class="liveboost-actions">
          <button class="btn-glass" onclick="scanRunningGames()">Atualizar detecção</button>
          <button class="btn-neon" onclick="activateGameBoost()">Ativar Live Boost</button>
        </div>
      </div>
    </div>
  </section>
`;
