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
window.CorrecoesDB = [
  { cat: 'Interface', title: 'Alternância ALT + TAB', desc: 'Para voltar ao alternador clássico que mostra uma janela por aba, redefine ajustes de sobreposição e comportamento da interface.', os: 'Windows 10 / 11', change: 'Restaura AltTabSettings padrão.', cmd: 'reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v AltTabSettings /f' },
  { cat: 'Aplicativos', title: 'AppX/Store', desc: 'Quando aplicativos instalados pela Microsoft Store deixam de executar comandos, restaura suas dependências e o serviço de acesso remoto.', os: 'Windows 10 / 11', change: 'Inicia AppXSvc e WSService.', cmd: 'sc config AppXSvc start= demand && sc start AppXSvc' },
  { cat: 'Aplicativos', title: 'Aplicativos Microsoft', desc: 'Quando aplicativos padrão da Microsoft não se conectam à conta, permite que o Windows inicie os serviços de licença e de chaves.', os: 'Windows 10 / 11', change: 'Restaura ClipSVC e TokenBroker.', cmd: 'sc config ClipSVC start= demand && sc start ClipSVC' },
  { cat: 'Interface', title: 'Área de transferência - WIN + V', desc: 'Quando WIN + V não mostra o histórico de itens copiados, ativa o histórico e a sincronização da área de transferência.', os: 'Windows 10 / 11', change: 'Ativa EnableClipboardHistory = 1.', cmd: 'reg add "HKCU\\Software\\Microsoft\\Clipboard" /v EnableClipboardHistory /t REG_DWORD /d 1 /f' },
  { cat: 'Áudio e vídeo', title: 'Áudio do Windows', desc: 'Quando o Windows perde o áudio ou não detecta dispositivos de saída, reinicia os serviços que identificam e reproduzem o som.', os: 'Windows 10 / 11', change: 'Reinicia Audiosrv e AudioEndpointBuilder.', cmd: 'net stop Audiosrv && net start Audiosrv' },
  { cat: 'Dispositivos', title: 'Bluetooth', desc: 'Se o PC parar de encontrar ou parear acessórios Bluetooth, reativa os serviços de descoberta e associação.', os: 'Windows 10 / 11', change: 'Inicia bthserv.', cmd: 'sc config bthserv start= demand && sc start bthserv' },
  { cat: 'Dispositivos', title: 'Bluetooth - Windows 11', desc: 'Quando o Bluetooth do Windows 11 deixa de localizar dispositivos, permite iniciar os serviços de instalação, pareamento e conexão.', os: 'Windows 11', change: 'Inicia BluetoothUserService e bthserv.', cmd: 'sc config bthserv start= auto && sc start bthserv' },
  { cat: 'Interface', title: 'Brilho pelas teclas', desc: 'Se as teclas dedicadas deixarem de ajustar a tela, reativa o serviço de gerenciamento de brilho do Windows.', os: 'Windows 10 / 11', change: 'Inicia DispBrokerDesktopSvc.', cmd: 'sc config DispBrokerDesktopSvc start= auto && sc start DispBrokerDesktopSvc' },
  { cat: 'Sistema', title: 'Configuração - índice', desc: 'Se a pesquisa abrir pela Configuração, permite que o serviço de indexação de aplicativos do Windows seja iniciado sob demanda.', os: 'Windows 10 / 11', change: 'Configura WSearch para manual.', cmd: 'sc config WSearch start= demand' },
  { cat: 'Dispositivos', title: 'Configurações de dispositivos', desc: 'Quando um acessório não abre para avançar nas Configurações, reativa o serviço que vincula dispositivos ao PC.', os: 'Windows 10 / 11', change: 'Inicia DeviceAssociationService.', cmd: 'sc config DeviceAssociationService start= demand && sc start DeviceAssociationService' },
  { cat: 'Rede', title: 'Configuração da rede', desc: 'Quando a interface de rede deixa de mostrar o uso de dados e as informações da rede, restaura os serviços usados por esta página.', os: 'Windows 11', change: 'Inicia NlaSvc e netprofm.', cmd: 'sc config netprofm start= demand && sc start netprofm' },
  { cat: 'Áudio e vídeo', title: 'Configurações do monitor', desc: 'Se as configurações de vídeo não responderem após ajustes do sistema, restaura a inicialização automática do serviço de política de exibição.', os: 'Windows 10 / 11', change: 'Define dispbroker para auto.', cmd: 'sc config dispbroker start= auto' },
  { cat: 'Contas e acesso', title: 'Conta Microsoft', desc: 'Se aplicativos baixados pedirem login para se conectar à conta Microsoft, restaura o serviço de gerenciamento de conta.', os: 'Windows 10 / 11', change: 'Inicia wlidsvc.', cmd: 'sc config wlidsvc start= demand && sc start wlidsvc' },
  { cat: 'Sistema', title: 'Diagnóstico do sistema', desc: 'Quando a solução de problemas não consegue iniciar, permite que o Windows acione os serviços que hospedam os diagnósticos.', os: 'Windows 10 / 11', change: 'Inicia DPS.', cmd: 'sc config DPS start= auto && sc start DPS' },
  { cat: 'Jogos', title: 'DirectX - dependências', desc: 'Quando jogos apresentam falha de inicialização após a desinstalação de serviços, restaura os serviços COM+ usados por aplicativos.', os: 'Windows 10 / 11', change: 'Inicia COMSysApp.', cmd: 'sc config COMSysApp start= demand && sc start COMSysApp' },
  { cat: 'Dispositivos', title: 'Driver e painel NVIDIA', desc: 'Quando o painel da NVIDIA some do menu de contexto, restaura o serviço que exibe as opções de vídeo.', os: 'Windows 10 / 11', change: 'Inicia NVDisplay.ContainerLocalSystem.', cmd: 'sc config NVDisplay.ContainerLocalSystem start= auto && sc start NVDisplay.ContainerLocalSystem' },
  { cat: 'Jogos', title: 'EA Launcher', desc: 'Se o EA App apresentar problemas de compatibilidade após otimizações do Windows, permite iniciar o Serviço de Compatibilidade de Programas.', os: 'Windows 10 / 11', change: 'Inicia PcaSvc.', cmd: 'sc config PcaSvc start= demand && sc start PcaSvc' },
  { cat: 'Contas e acesso', title: 'Entrada com PIN', desc: 'Quando o acesso com PIN é perdido ou apresenta erro na tela de bloqueio, permite iniciar o serviço de isolamento de chaves.', os: 'Windows 10 / 11', change: 'Inicia KeyIso.', cmd: 'sc config KeyIso start= demand && sc start KeyIso' },
  { cat: 'Contas e acesso', title: 'Entrada com senha', desc: 'Quando a entrada falha após a desativação de serviços, restaura o serviço de autenticação natural.', os: 'Windows 10 / 11', change: 'Inicia NaturalAuthentication.', cmd: 'sc config NaturalAuthentication start= demand' },
  { cat: 'Jogos', title: 'Epic Games', desc: 'Quando o Epic Games Launcher apresenta falha ao iniciar após otimizações de serviços, restaura os serviços de loja e dependências.', os: 'Windows 10 / 11', change: 'Inicia InstallService.', cmd: 'sc config InstallService start= demand && sc start InstallService' },
  { cat: 'Sistema', title: 'Erro 0x80040902 - arquivos do Windows', desc: 'Se os arquivos do Windows apresentarem o erro 0x80040902, verifica os componentes e repara arquivos de sistema corrompidos.', os: 'Windows 10 / 11', change: 'Executa DISM /RestoreHealth.', cmd: 'DISM /Online /Cleanup-Image /RestoreHealth' },
  { cat: 'Jogos', title: 'FACEIT Anti-Cheat', desc: 'Se o FACEIT Anti-Cheat acusar que ajustes desligaram proteções de memória, restaura as configurações locais.', os: 'Windows 10 / 11', change: 'Restaura VBS/HVCI padrão.', cmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard" /v EnableVirtualizationBasedSecurity /t REG_DWORD /d 1 /f' },
  { cat: 'Interface', title: 'Ferramenta de Captura - WIN + SHIFT + S', desc: 'Quando WIN + SHIFT + S não abre o recorte de tela, restaura o serviço de captura e notificações.', os: 'Windows 10 / 11', change: 'Reativa atalhos de captura.', cmd: 'reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v DisabledHotkeys /f' },
  { cat: 'Segurança', title: 'Firewall do Windows', desc: 'Quando jogos pedem permissão no Firewall, restaura o serviço mpssvc e regras padrão.', os: 'Windows 10 / 11', change: 'Inicia mpssvc.', cmd: 'sc config mpssvc start= auto && sc start mpssvc' },
  { cat: 'Jogos', title: 'FiveM - serviços', desc: 'Quando o FiveM trava após ajustes de energia, reativa dependências de rede e diagnóstico.', os: 'Windows 10 / 11', change: 'Inicia Dnscache e NlaSvc.', cmd: 'sc config NlaSvc start= auto && sc start NlaSvc' },
  { cat: 'Contas e acesso', title: 'Foto de usuário', desc: 'Quando o Windows bloqueia a troca de foto nas contas, libera a escolha de imagem.', os: 'Windows 10 / 11', change: 'Remove bloqueio UseDefaultTile.', cmd: 'reg delete "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer" /v UseDefaultTile /f' },
  { cat: 'Sistema', title: 'Gerenciamento de disco', desc: 'Quando o Gerenciamento de Disco fica aguardando a conexão com o serviço, permite iniciar os serviços de disco.', os: 'Windows 10 / 11', change: 'Inicia vds (Virtual Disk).', cmd: 'sc config vds start= demand && sc start vds' },
  { cat: 'Jogos', title: 'GTA e Rockstar Launcher', desc: 'Quando o Rockstar Launcher falha ao iniciar após desativação de serviços, reativa o serviço de trabalho e identificação.', os: 'Windows 10 / 11', change: 'Inicia LanmanWorkstation.', cmd: 'sc config LanmanWorkstation start= auto && sc start LanmanWorkstation' }

  ,
  { cat: 'Sistema', title: 'Idiomas do Windows', desc: 'Se a instalação de idiomas parar no pedido de conteúdo, restaura os serviços de atualização.', os: 'Windows 10 / 11', change: 'Inicia wuauserv e UsoSvc.', cmd: 'sc config wuauserv start= demand && sc start wuauserv' },
  { cat: 'Dispositivos', title: 'Impressora e scanner', desc: 'Quando a impressão trava e a fila não funciona, reativa o Spooler de Impressão.', os: 'Windows 10 / 11', change: 'Inicia Spooler.', cmd: 'sc config Spooler start= auto && sc start Spooler' },
  { cat: 'Sistema', title: 'Instalador MSI - erros 2502 / 2503', desc: 'Para erros 2502 ou 2503 durante a instalação de um programa MSI, reativa e inicia o serviço Windows Installer.', os: 'Windows 10 / 11', change: 'Inicia msiserver.', cmd: 'sc config msiserver start= demand && sc start msiserver' },
  { cat: 'Rede', title: 'Internet', desc: 'Quando há falha de conexão após mudança de DNS ou Winsock, redefine configuração de rede.', os: 'Windows 10 / 11', change: 'Executa ipconfig /flushdns e netsh winsock reset.', cmd: 'ipconfig /flushdns && netsh winsock reset' },
  { cat: 'Aplicativos', title: 'Logitech G HUB', desc: 'Quando o G HUB fica travado na inicialização ou instalação, restaura o serviço de atualização.', os: 'Windows 10 / 11', change: 'Inicia LGHUBUpdaterService.', cmd: 'sc config LGHUBUpdaterService start= auto' },
  { cat: 'Áudio e vídeo', title: 'Luz noturna', desc: 'Se a luz noturna ficar indisponível no Windows, restaura o serviço de política de exibição.', os: 'Windows 10 / 11', change: 'Inicia dispbroker.', cmd: 'sc config dispbroker start= auto && sc start dispbroker' },
  { cat: 'Interface', title: 'Menu Iniciar - Windows 11', desc: 'Quando o menu Iniciar do Windows 11 deixa de abrir após ajustes de serviços, restaura dependências da interface.', os: 'Windows 11', change: 'Reinicia StartMenuExperienceHost.', cmd: 'taskkill /f /im StartMenuExperienceHost.exe' },
  { cat: 'Aplicativos', title: 'Microsoft Store', desc: 'Quando aplicativos da Microsoft Store não baixam ou apresentam erro, redefine o cache da loja.', os: 'Windows 10 / 11', change: 'Executa wsreset.exe.', cmd: 'wsreset.exe' },
  { cat: 'Jogos', title: 'Minecraft Launcher', desc: 'Quando a autenticação do Minecraft Launcher pela Xbox Live falha, inicia o serviço de loja.', os: 'Windows 10 / 11', change: 'Inicia XblAuthManager.', cmd: 'sc config XblAuthManager start= demand && sc start XblAuthManager' },
  { cat: 'Interface', title: 'Notificações', desc: 'Quando os avisos de aplicativos somem mesmo com notificações ligadas, restaura o serviço de push.', os: 'Windows 10 / 11', change: 'Inicia WpnService.', cmd: 'sc config WpnService start= auto && sc start WpnService' },
  { cat: 'Sistema', title: 'Otimização de unidades', desc: 'Quando o Otimizar Unidades não consegue iniciar, reativa o serviço de desfragmentação.', os: 'Windows 10 / 11', change: 'Inicia defragsvc.', cmd: 'sc config defragsvc start= demand' },
  { cat: 'Áudio e vídeo', title: 'Painel de volume - Windows 11', desc: 'Quando o controle de volume do Windows 11 falha ao listar dispositivos, reativa o serviço de áudio.', os: 'Windows 11', change: 'Reinicia Audiosrv.', cmd: 'net stop Audiosrv && net start Audiosrv' },
  { cat: 'Áudio e vídeo', title: 'Realtek Audio Console', desc: 'Se o Realtek Audio Console não conecta ao serviço de áudio, restaura dependências RPC.', os: 'Windows 10 / 11', change: 'Reinicia AudioEndpointBuilder.', cmd: 'net stop AudioEndpointBuilder && net start AudioEndpointBuilder' },
  { cat: 'Rede', title: 'Rede local', desc: 'Quando computadores ou dispositivos na mesma rede local somem da exibição, reativa descoberta.', os: 'Windows 10 / 11', change: 'Inicia FDResPub e SSDPSRV.', cmd: 'sc config FDResPub start= demand && sc start FDResPub' },
  { cat: 'Sistema', title: 'Reparar Windows - DISM + SFC', desc: 'Para erros associados a arquivos de sistema corrompidos, o DISM repara a imagem e o SFC verifica integridade.', os: 'Windows 10 / 11', change: 'Executa DISM /RestoreHealth e sfc /scannow.', cmd: 'DISM /Online /Cleanup-Image /RestoreHealth && sfc /scannow' },
  { cat: 'Sistema', title: 'Restauração do sistema', desc: 'Se o ponto de restauração não conseguir limpar serviços desativados, reativa o provedor de cópia de sombra.', os: 'Windows 10 / 11', change: 'Inicia VSS e swprv.', cmd: 'sc config VSS start= demand && sc start VSS' },
  { cat: 'Jogos', title: 'Riot Games - Instalação', desc: 'Quando o cliente da Riot Games não consegue instalar ou atualizar jogos, limpa registros e libera serviço.', os: 'Windows 10 / 11', change: 'Configura vgc para manual.', cmd: 'sc config vgc start= demand' },
  { cat: 'Segurança', title: 'Segurança do Windows', desc: 'Quando o painel do Windows Defender está vazio ou não abre, reativa a inicialização do serviço.', os: 'Windows 10 / 11', change: 'Inicia SecurityHealthService.', cmd: 'sc config SecurityHealthService start= demand' },
  { cat: 'Sistema', title: 'Serviços do Windows 11', desc: 'Para evitar erros depois do Windows 11 após a desativação de serviços, restaura o conjunto dependente.', os: 'Windows 11', change: 'Restaura serviços essenciais.', cmd: 'sc config StateRepository start= auto && sc start StateRepository' },
  { cat: 'Dispositivos', title: 'Teclas adicionais do teclado', desc: 'Quando botões de mídia, volume ou macros especiais não respondem, reativa o serviço HID.', os: 'Windows 10 / 11', change: 'Inicia hidserv.', cmd: 'sc config hidserv start= demand && sc start hidserv' },
  { cat: 'Interface', title: 'Tela de bloqueio', desc: 'Se a tela de bloqueio for ocultada ou a troca de imagem estiver bloqueada, restaura a imagem atual.', os: 'Windows 10 / 11', change: 'Remove NoLockScreen.', cmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Personalization" /v NoLockScreen /f' },
  { cat: 'Jogos', title: 'Valorant - CPU / DEP', desc: 'Para erros do Vanguard que pedem DEP ou NX, habilita essas duas proteções de execução no Windows.', os: 'Windows 10 / 11', change: 'Executa bcdedit /set nx OptIn.', cmd: 'bcdedit /set nx OptIn' },
  { cat: 'Rede', title: 'VPN', desc: 'Quando uma VPN não consegue estabelecer o túnel após ajustes de serviços, restaura o Gerenciador de Conexão.', os: 'Windows 10 / 11', change: 'Inicia RasMan.', cmd: 'sc config RasMan start= demand && sc start RasMan' },
  { cat: 'Dispositivos', title: 'Webcam e câmera', desc: 'Se aplicativos com permissão não conseguem abrir a câmera, reativa o serviço de captura.', os: 'Windows 10 / 11', change: 'Inicia FrameServer.', cmd: 'sc config FrameServer start= demand && sc start FrameServer' },
  { cat: 'Rede', title: 'Wi-Fi', desc: 'Quando o Wi-Fi não mostra redes disponíveis, reinicia o serviço WLAN.', os: 'Windows 10 / 11', change: 'Inicia WlanSvc.', cmd: 'sc config WlanSvc start= auto && sc start WlanSvc' },
  { cat: 'Sistema', title: 'Windows Update', desc: 'Quando o Windows Update deixa de buscar atualizações, reativa os serviços que baixam e instalam.', os: 'Windows 10 / 11', change: 'Inicia wuauserv e BITS.', cmd: 'sc config wuauserv start= demand && sc start wuauserv' },
  { cat: 'Sistema', title: 'Windows Update - reset de pastas', desc: 'Quando o Windows Update apresenta erro persistente ou trava na fila, reinicia o serviço wuauserv.', os: 'Windows 10 / 11', change: 'Reinicia wuauserv.', cmd: 'net stop wuauserv && net start wuauserv' },
  { cat: 'Jogos', title: 'Xbox e Gaming Services', desc: 'Quando a instalação de jogos pela loja falha, restaura os serviços de instalação e identidade.', os: 'Windows 10 / 11', change: 'Inicia GamingServices.', cmd: 'sc config GamingServices start= demand' }
];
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

