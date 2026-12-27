window.TelaOtimizacao = `
  <section id="page-otimizacao" class="page">
    <aside class="sub-sidebar">
      <div class="side-group-label">Geral</div>
      <button class="side-btn active" data-sub="oneclick">${iconSvg('bolt')} 1 CLICK</button>
      <button class="side-btn" data-sub="ajustes">${iconSvg('tune')} Ajustes</button>
      <button class="side-btn" data-sub="energia">${iconSvg('battery')} Energia</button>
      <button class="side-btn" data-sub="privacidade">${iconSvg('shield')} Privacidade</button>

      <div class="side-group-label">Sistema</div>
      <button class="side-btn" data-sub="aplicativos">${iconSvg('package')} Aplicativos</button>
      <button class="side-btn" data-sub="inicializacao">${iconSvg('rocket')} Inicialização</button>
      <button class="side-btn" data-sub="limpeza">${iconSvg('clean')} Limpeza</button>

      <div class="side-group-label">Avançado</div>
      <button class="side-btn" data-sub="servicos">${iconSvg('settings')} Serviços</button>
      <button class="side-btn" data-sub="tarefas">${iconSvg('clipboard')} Tarefas</button>
    </aside>

    <div class="sub-content" id="optSubContainer"></div>
  </section>
`;

window.TweaksDB = [
  {
    id: 'game-mode',
    cat: 'jogos',
    title: 'Ativar o Modo de Jogo',
    desc: 'Permite que o Windows priorize recursos durante jogos.',
    impact: 'Melhora estabilidade de FPS e reduz tarefas em segundo plano.',
    warn: 'Nenhum efeito negativo conhecido.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\GameBar" /v AutoGameModeEnabled /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\GameBar" /v AutoGameModeEnabled /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 'game-dvr',
    cat: 'jogos',
    title: 'Não abrir a Game Bar pelo controle / Desativar Game DVR',
    desc: 'Impede gravação oculta e sobreposição do Xbox durante jogos.',
    impact: 'Pode mudar a resposta e o consumo de recursos no cenário descrito.',
    warn: 'Atalhos da Game Bar no controle Xbox ficam desativados.',
    onCmd: 'reg add "HKCU\\System\\GameConfigStore" /v GameDVR_Enabled /t REG_DWORD /d 0 /f && reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" /v AllowGameDVR /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\System\\GameConfigStore" /v GameDVR_Enabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'gamebar-tips',
    cat: 'jogos',
    title: 'Ocultar dicas iniciais da Game Bar',
    desc: 'Dispensa o painel de dicas que pode aparecer ao abrir um jogo.',
    impact: 'Elimina notificações sobrepostas na abertura do jogo.',
    warn: 'Nenhum efeito negativo conhecido.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\GameBar" /v ShowStartupPanel /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\GameBar" /v ShowStartupPanel /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'hags',
    cat: 'jogos',
    title: 'Ativar agendamento de GPU por hardware (HAGS)',
    desc: 'Melhora a latência de renderização na fila da placa de vídeo.',
    impact: 'Reduz latência entre CPU e GPU em jogos DirectX 12 / Vulkan.',
    warn: 'Requer reinicialização do Windows para entrar em vigor.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v HwSchMode /t REG_DWORD /d 2 /f',
    offCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v HwSchMode /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'mpo-off',
    cat: 'jogos',
    title: 'Desativar Multiplane Overlay (MPO)',
    desc: 'Corrige travamentos e cintilação de tela em jogos competitivos.',
    impact: 'Frametime mais estável em tela cheia e janela sem borda.',
    warn: 'Nenhum impacto negativo conhecido.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\Dwm" /v OverlayTestMode /t REG_DWORD /d 5 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Microsoft\\Windows\\Dwm" /v OverlayTestMode /f',
    active: false
  },
  {
    id: 'mouse-accel',
    cat: 'jogos',
    title: 'Desativar a aceleração do mouse',
    desc: 'Mantém a velocidade do ponteiro uniforme ao mover o mouse.',
    impact: 'Precisão 1:1 para mira em jogos FPS.',
    warn: 'O cursor pode parecer mais lento no uso comum.',
    onCmd: 'reg add "HKCU\\Control Panel\\Mouse" /v MouseSpeed /t REG_SZ /d 0 /f && reg add "HKCU\\Control Panel\\Mouse" /v MouseThreshold1 /t REG_SZ /d 0 /f && reg add "HKCU\\Control Panel\\Mouse" /v MouseThreshold2 /t REG_SZ /d 0 /f',
    offCmd: 'reg add "HKCU\\Control Panel\\Mouse" /v MouseSpeed /t REG_SZ /d 1 /f',
    active: false
  },
  {
    id: 'mmcss-games',
    cat: 'jogos',
    title: 'Prioridade máxima de CPU e GPU para jogos (MMCSS)',
    desc: 'Configura prioridade de GPU 8 e prioridade de processo 6 para jogos.',
    impact: 'Maior estabilidade de quadros e menor latência.',
    warn: 'Processos em segundo plano recebem menos tempo de CPU.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "GPU Priority" /t REG_DWORD /d 8 /f && reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v Priority /t REG_DWORD /d 6 /f && reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v SystemResponsiveness /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "GPU Priority" /t REG_DWORD /d 2 /f && reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v Priority /t REG_DWORD /d 2 /f && reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v SystemResponsiveness /t REG_DWORD /d 20 /f',
    active: false
  }
];
window.TweaksDB.push(
  {
    id: 'win-transp',
    cat: 'aparencia',
    title: 'Desativar transparências nativas pesadas do Explorer',
    desc: 'Reduz uso de DWM e GPU em janelas e menus do sistema.',
    impact: 'Libera recursos gráficos para jogos em tela cheia/janela.',
    warn: 'Menus nativos do Windows ficam sólidos.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize" /v EnableTransparency /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize" /v EnableTransparency /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'win-anim',
    cat: 'aparencia',
    title: 'Desativar animações de janelas e menus',
    desc: 'Deixa a abertura de janelas e menus instantânea.',
    impact: 'Resposta visual imediata na área de trabalho.',
    warn: 'Remove efeitos de transição ao minimizar/maximizar.',
    onCmd: 'reg add "HKCU\\Control Panel\\Desktop\\WindowMetrics" /v MinAnimate /t REG_SZ /d 0 /f',
    offCmd: 'reg add "HKCU\\Control Panel\\Desktop\\WindowMetrics" /v MinAnimate /t REG_SZ /d 1 /f',
    active: false
  },
  {
    id: 'menu-show-delay',
    cat: 'aparencia',
    title: 'Tempo de abertura dos submenus instantâneo (MenuShowDelay = 0)',
    desc: 'Remove o atraso padrão de 400ms ao passar o mouse sobre menus.',
    impact: 'Interface do Windows responde instantaneamente.',
    warn: 'Nenhum efeito negativo conhecido.',
    onCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v MenuShowDelay /t REG_SZ /d 0 /f',
    offCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v MenuShowDelay /t REG_SZ /d 400 /f',
    active: false
  },
  {
    id: 'taskbar-widgets',
    cat: 'aparencia',
    title: 'Ocultar botão de Widgets e Chat na Barra de Tarefas',
    desc: 'Remove widgets de notícias e clima que consomem RAM em segundo plano.',
    impact: 'Libera memória RAM e limpa a barra de tarefas.',
    warn: 'O painel de Widgets fica oculto.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v TaskbarDa /t REG_DWORD /d 0 /f && reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v TaskbarMn /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v TaskbarDa /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'aero-shake',
    cat: 'aparencia',
    title: 'Desativar minimizar janelas ao agitar (Aero Shake)',
    desc: 'Impede que outras janelas minimizem acidentalmente ao arrastar uma janela.',
    impact: 'Evita minimizações indesejadas na área de trabalho.',
    warn: 'Nenhum impacto funcional.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v DisallowShaking /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v DisallowShaking /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 'power-throttling',
    cat: 'energia',
    title: 'Desativar Power Throttling da CPU',
    desc: 'Impede que o Windows reduza o clock dos núcleos em jogos e aplicativos.',
    impact: 'Mantém frequência máxima constante no processador.',
    warn: 'Aumenta levemente o consumo energético em notebooks.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling" /v PowerThrottlingOff /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling" /v PowerThrottlingOff /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 'usb-suspend',
    cat: 'energia',
    title: 'Desativar suspensão seletiva de USB (Mouse/Teclado 2000Hz+)',
    desc: 'Garante entrega de energia e polling rate máximos constantes nas portas USB.',
    impact: 'Elimina micro-engasgos no mouse de alta taxa de atualização.',
    warn: 'Portas USB permanecem energizadas continuamente.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\USB" /v DisableSelectiveSuspend /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKLM\\SYSTEM\\CurrentControlSet\\Services\\USB" /v DisableSelectiveSuspend /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 'nagle-off',
    cat: 'rede',
    title: 'Desativar Algoritmo de Nagle (TCPNoDelay)',
    desc: 'Envia pacotes de rede imediatamente sem atraso de agrupamento.',
    impact: 'Reduz latência e jitter em partidas online.',
    warn: 'Pode aumentar levemente o número de pacotes pequenos na rede.',
    onCmd: 'powershell -NoProfile -Command "Get-ChildItem \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\' | ForEach-Object { Set-ItemProperty -Path $_.PSPath -Name TcpAckFrequency -Value 1 -Type DWord -Force; Set-ItemProperty -Path $_.PSPath -Name TCPNoDelay -Value 1 -Type DWord -Force }"',
    offCmd: 'powershell -NoProfile -Command "Get-ChildItem \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\' | ForEach-Object { Remove-ItemProperty -Path $_.PSPath -Name TcpAckFrequency -ErrorAction SilentlyContinue; Remove-ItemProperty -Path $_.PSPath -Name TCPNoDelay -ErrorAction SilentlyContinue }"',
    active: false
  },
  {
    id: 'net-throttling',
    cat: 'rede',
    title: 'Remover limitação de tráfego de rede (NetworkThrottlingIndex)',
    desc: 'Remove o limite de pacotes/ms durante reprodução multimídia e jogos.',
    impact: 'Melhora resposta de rede em tempo real.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v NetworkThrottlingIndex /t REG_DWORD /d 4294967295 /f',
    offCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile" /v NetworkThrottlingIndex /t REG_DWORD /d 10 /f',
    active: false
  },
  {
    id: 'ntfs-lastaccess',
    cat: 'armazenamento',
    title: 'Desativar carimbo de último acesso NTFS',
    desc: 'Evita gravações contínuas no SSD NVMe a cada leitura de arquivo.',
    impact: 'Melhora leitura em jogos e preserva a vida útil do SSD.',
    warn: 'Nenhum efeito negativo para uso doméstico.',
    onCmd: 'fsutil behavior set disablelastaccess 1',
    offCmd: 'fsutil behavior set disablelastaccess 0',
    active: false
  },
  {
    id: 'storage-sense-off',
    cat: 'armazenamento',
    title: 'Desativar varredura automática do Sensor de Armazenamento durante jogos',
    desc: 'Evita uso inesperado de disco em segundo plano.',
    impact: 'Impede quedas de FPS causadas por leitura de disco.',
    warn: 'A limpeza deve ser feita manualmente na aba Limpeza.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy" /v 01 /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy" /v 01 /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'priv-usage',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Reduzir pedidos de avaliação e telemetria',
    desc: 'Desativa envio de dados de diagnóstico e feedback da Microsoft.',
    impact: 'Reduz tráfego e processos em segundo plano.',
    warn: 'Dados de diagnóstico opcionais não serão enviados.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection" /v AllowTelemetry /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection" /v AllowTelemetry /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'priv-ads',
    cat: 'privacidade',
    subCat: 'Anúncios e sugestões',
    title: 'Bloquear identificador de anúncios desta conta',
    desc: 'Impede rastreamento publicitário entre aplicativos.',
    impact: 'Aumenta privacidade e elimina sugestões promocionais.',
    warn: 'Nenhum impacto funcional.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo" /v Enabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo" /v Enabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'priv-tailored',
    cat: 'privacidade',
    subCat: 'Anúncios e sugestões',
    title: 'Desativar experiências personalizadas e sugestões no Iniciar',
    desc: 'Remove recomendações de aplicativos e anúncios na tela de bloqueio e Iniciar.',
    impact: 'Menu Iniciar mais rápido e livre de propaganda.',
    warn: 'Nenhum impacto funcional.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Privacy" /v TailoredExperiencesWithDiagnosticDataEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Privacy" /v TailoredExperiencesWithDiagnosticDataEnabled /t REG_DWORD /d 1 /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 'priv-search',
    cat: 'privacidade',
    subCat: 'Pesquisa',
    title: 'Bloquear resultados web na pesquisa do Windows',
    desc: 'Deixa o menu Iniciar instantâneo buscando apenas arquivos locais.',
    impact: 'Elimina atraso ao digitar na busca do Windows.',
    warn: 'Resultados do Bing não aparecem no menu Iniciar.',
    onCmd: 'reg add "HKCU\\Software\\Policies\\Microsoft\\Windows\\Explorer" /v DisableSearchBoxSuggestions /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKCU\\Software\\Policies\\Microsoft\\Windows\\Explorer" /v DisableSearchBoxSuggestions /f',
    active: false
  },
  {
    id: 'priv-voice',
    cat: 'privacidade',
    subCat: 'Voz e digitação',
    title: 'Limitar coleta de digitação e fala online',
    desc: 'Desativa o reconhecimento de voz online e personalização de escrita.',
    impact: 'Impede envio de amostras de voz e texto.',
    warn: 'Ditado online do Windows fica desativado.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Speech_OneCore\\Settings\\OnlineSpeechPrivacy" /v HasAccepted /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Speech_OneCore\\Settings\\OnlineSpeechPrivacy" /v HasAccepted /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'priv-history',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar histórico de atividades na linha do tempo',
    desc: 'Impede que o Windows registre e sincronize aplicativos e arquivos abertos.',
    impact: 'Maior privacidade e menor gravação em disco.',
    warn: 'Histórico de atividades entre dispositivos fica desativado.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System" /v PublishUserActivities /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System" /v PublishUserActivities /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'wu-drivers',
    cat: 'atualizacoes',
    title: 'Não incluir drivers no Windows Update',
    desc: 'Impede o Windows de sobrescrever drivers da placa de vídeo.',
    impact: 'Evita conflitos com drivers NVIDIA/AMD instalados manualmente.',
    warn: 'Drivers novos devem ser atualizados manualmente.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" /v ExcludeWUDriversInQualityUpdate /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" /v ExcludeWUDriversInQualityUpdate /f',
    active: false
  },
  {
    id: 'wu-delivery',
    cat: 'atualizacoes',
    title: 'Desativar Otimização de Entrega P2P do Windows Update',
    desc: 'Impede que seu PC envie atualizações pela internet para outros computadores.',
    impact: 'Evita picos de ping e perda de pacotes durante jogos online.',
    warn: 'Downloads de atualizações vêm apenas dos servidores da Microsoft.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization" /v DODownloadMode /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization" /v DODownloadMode /f',
    active: false
  },
  {
    id: 'sec-uac',
    cat: 'seguranca',
    title: 'Otimizar prompt UAC sem escurecer área de trabalho',
    desc: 'Evita travamento de tela ao abrir ferramentas de sistema.',
    impact: 'Abertura mais rápida de programas administrativos.',
    warn: 'Mantém aviso UAC sem alternar para área de trabalho segura.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v PromptOnSecureDesktop /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v PromptOnSecureDesktop /t REG_DWORD /d 1 /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 'j-ctrl-speed',
    cat: 'jogos',
    title: 'Responder ao ponteiro após 250 ms',
    desc: 'Reduz o atraso de resposta ao mover o ponteiro do mouse.',
    impact: 'Melhora tempo de resposta inicial de periféricos.',
    warn: 'Nenhum efeito negativo conhecido.',
    onCmd: 'reg add "HKCU\\Control Panel\\Mouse" /v MouseHoverTime /t REG_SZ /d 10 /f',
    offCmd: 'reg add "HKCU\\Control Panel\\Mouse" /v MouseHoverTime /t REG_SZ /d 400 /f',
    active: false
  },
  {
    id: 'j-key-repeat',
    cat: 'jogos',
    title: 'Repetir teclas com menor espera',
    desc: 'Reduz o atraso antes de repetir uma tecla mantida pressionada.',
    impact: 'Resposta mais rápida de movimentação e ações no teclado.',
    warn: 'Pode repetir caracteres mais rápido ao digitar textos.',
    onCmd: 'reg add "HKCU\\Control Panel\\Keyboard" /v KeyboardDelay /t REG_SZ /d 0 /f && reg add "HKCU\\Control Panel\\Keyboard" /v KeyboardSpeed /t REG_SZ /d 31 /f',
    offCmd: 'reg add "HKCU\\Control Panel\\Keyboard" /v KeyboardDelay /t REG_SZ /d 1 /f',
    active: false
  },
  {
    id: 'j-clip-cursor',
    cat: 'jogos',
    title: 'Gravar clipes sem o cursor',
    desc: 'Oculta o ponteiro do mouse nos vídeos gravados pela Game Bar.',
    impact: 'Reduz overhead de captura de overlay.',
    warn: 'O cursor não aparece em gravações nativas.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" /v CursorCaptureEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" /v CursorCaptureEnabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'j-clip-audio',
    cat: 'jogos',
    title: 'Gravar clipes sem áudio',
    desc: 'Remove a faixa de áudio das gravações automáticas da Game Bar.',
    impact: 'Economiza ciclos de CPU de codificação em segundo plano.',
    warn: 'Clipes salvos ficam sem som.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" /v AudioCaptureEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR" /v AudioCaptureEnabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'j-fullscreen-opt',
    cat: 'jogos',
    title: 'Desativar otimizações de tela cheia globais legadas',
    desc: 'Evita interferência do DWM em jogos DirectX antigos.',
    impact: 'Menor input lag em jogos competitivos.',
    warn: 'Alt+Tab pode levar 1 segundo a mais em tela cheia exclusiva.',
    onCmd: 'reg add "HKCU\\System\\GameConfigStore" /v GameDVR_FSEBehaviorMode /t REG_DWORD /d 2 /f && reg add "HKCU\\System\\GameConfigStore" /v GameDVR_HonorUserFSEBehaviorMode /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\System\\GameConfigStore" /v GameDVR_FSEBehaviorMode /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 'a-ext-files',
    cat: 'aparencia',
    title: 'Mostrar extensões dos arquivos',
    desc: 'Exibe extensões como .exe e .dll para facilitar identificação.',
    impact: 'Maior controle e segurança ao gerenciar arquivos.',
    warn: 'Exibe o sufixo após o ponto nos nomes.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v HideFileExt /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v HideFileExt /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'a-this-pc',
    cat: 'aparencia',
    title: 'Abrir o Explorador em Este Computador',
    desc: 'Mostra unidades e dispositivos diretamente ao abrir o Explorer.',
    impact: 'Abertura mais rápida sem carregar arquivos recentes da nuvem.',
    warn: 'Substitui a tela Início do Explorador de Arquivos.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v LaunchTo /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v LaunchTo /t REG_DWORD /d 2 /f',
    active: false
  },
  {
    id: 'a-thumbnail',
    cat: 'aparencia',
    title: 'Mostrar miniaturas dos arquivos',
    desc: 'Exibe prévias de imagens e vídeos no Explorador de Arquivos.',
    impact: 'Facilita visualização de mídia.',
    warn: 'Usa pequena quantidade de cache de miniaturas.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v IconsOnly /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v IconsOnly /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'a-compress-color',
    cat: 'aparencia',
    title: 'Identificar arquivos compactados por cor',
    desc: 'Mostra os nomes de arquivos NTFS compactados em cor diferente.',
    impact: 'Ajuda a identificar pastas compactadas.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ShowCompColor /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ShowCompColor /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 'a-taskbar-anim',
    cat: 'aparencia',
    title: 'Desativar animações da barra de tarefas',
    desc: 'Remove transições visuais da barra de tarefas ao alternar janelas.',
    impact: 'Reduz uso de DWM e acelera alternância de foco.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v TaskbarAnimations /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v TaskbarAnimations /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'a-win-controls-anim',
    cat: 'aparencia',
    title: 'Remover animações dos controles e elementos das janelas',
    desc: 'Deixa botões, caixas e listas dentro das janelas sem atraso visual.',
    impact: 'Interface mais responsiva.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v UserPreferencesMask /t REG_BINARY /d 9012038010000000 /f',
    offCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v UserPreferencesMask /t REG_BINARY /d 9E3E078012000000 /f',
    active: false
  },
  {
    id: 'a-drag-full-win',
    cat: 'aparencia',
    title: 'Arrastar janelas pelo contorno',
    desc: 'Mostra apenas a borda da janela enquanto ela é movida pelo mouse.',
    impact: 'Economiza processamento gráfico ao mover janelas.',
    warn: 'O conteúdo interno só aparece ao soltar o botão do mouse.',
    onCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v DragFullWindows /t REG_SZ /d 0 /f',
    offCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v DragFullWindows /t REG_SZ /d 1 /f',
    active: false
  },
  {
    id: 'a-cursor-shadow',
    cat: 'aparencia',
    title: 'Remover a sombra do ponteiro do mouse',
    desc: 'Desativa o efeito de sombra projetada abaixo do cursor.',
    impact: 'Reduz renderização de camada do cursor.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v CursorShadow /t REG_SZ /d 0 /f',
    offCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v CursorShadow /t REG_SZ /d 1 /f',
    active: false
  },
  {
    id: 'a-win-shadow',
    cat: 'aparencia',
    title: 'Desativar sombra das janelas',
    desc: 'Remove as sombras externas que acompanham cada janela aberta.',
    impact: 'Libera recursos de composição da GPU.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ListviewShadow /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ListviewShadow /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 'a-task-view',
    cat: 'aparencia',
    title: 'Ocultar o botão Visão de Tarefas',
    desc: 'Retira o botão Visão de Tarefas da barra de tarefas.',
    impact: 'Barra de tarefas mais limpa e menos processos de desktop virtual.',
    warn: 'Use Win+Tab para abrir a Visão de Tarefas.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ShowTaskViewButton /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ShowTaskViewButton /t REG_DWORD /d 1 /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 't43-vrr-win',
    cat: 'jogos',
    title: 'Ativar Taxa de Atualização Variável (VRR) no Windows',
    desc: 'Reduz screen tearing e engasgos em monitores compatíveis.',
    impact: 'Fluidez visual superior em jogos com FPS variável.',
    warn: 'Requer monitor e GPU compatíveis com FreeSync ou G-Sync.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences" /v DirectXUserGlobalSettings /t REG_SZ /d "VRROptimizeEnable=1;" /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences" /v DirectXUserGlobalSettings /t REG_SZ /d "VRROptimizeEnable=0;" /f',
    active: false
  },
  {
    id: 't44-gpu-perf',
    cat: 'jogos',
    title: 'Priorizar GPU dedicada de alto desempenho por padrão',
    desc: 'Evita que jogos abram na placa integrada da CPU.',
    impact: 'Garante uso máximo da placa de vídeo dedicada.',
    warn: 'Aumenta consumo de bateria em notebooks.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v PlatformSupportMiracast /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v PlatformSupportMiracast /f',
    active: false
  },
  {
    id: 't45-game-audio-duck',
    cat: 'jogos',
    title: 'Não reduzir volume de outros sons durante chamadas',
    desc: 'Impede o Windows de abaixar o som do jogo quando o Discord/mic ativa.',
    impact: 'Mantém passos e áudio do jogo em 100% do volume.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Multimedia\\Audio" /v UserDuckingPreference /t REG_DWORD /d 3 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Multimedia\\Audio" /v UserDuckingPreference /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't46-mouse-smooth',
    cat: 'jogos',
    title: 'Aplicar curva linear 1:1 de precisão do mouse',
    desc: 'Elimina suavização de movimento no registro do Windows.',
    impact: 'Resposta instantânea e previsível em tiros rápidos.',
    warn: 'Nenhum efeito negativo.',
    onCmd: 'reg add "HKCU\\Control Panel\\Mouse" /v SmoothMouseXCurve /t REG_BINARY /d 000000000000000000a0000000000000004001000000000000e00100000000000080020000000000 /f',
    offCmd: 'reg delete "HKCU\\Control Panel\\Mouse" /v SmoothMouseXCurve /f',
    active: false
  },
  {
    id: 't47-xbox-presence',
    cat: 'jogos',
    title: 'Desativar rastreamento de presença Xbox Live em segundo plano',
    desc: 'Evita requisições de rede do aplicativo Xbox durante partidas.',
    impact: 'Libera RAM e evita micro-travamentos.',
    warn: 'Status online no app Xbox pode não atualizar automaticamente.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\GameBar" /v AllowAutoGameMode /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKCU\\Software\\Microsoft\\GameBar" /v AllowAutoGameMode /f',
    active: false
  },
  {
    id: 't49-selection-translucent',
    cat: 'aparencia',
    title: 'Usar retângulo de seleção sólido na área de trabalho',
    desc: 'Remove o efeito translúcido azul ao arrastar o mouse no desktop.',
    impact: 'Menor uso de composição gráfica do DWM.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ListviewAlphaSelect /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ListviewAlphaSelect /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't50-tooltip-fade',
    cat: 'aparencia',
    title: 'Remover animação de dicas de ferramentas (Tooltips)',
    desc: 'Exibe legendas ao passar o mouse sem efeito de transição.',
    impact: 'Interface mais rápida.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ShowInfoTip /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ShowInfoTip /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't51-peek-desktop',
    cat: 'aparencia',
    title: 'Desativar pré-visualização Aero Peek na barra de tarefas',
    desc: 'Evita renderizar miniaturas transparentes ao encostar no canto direito.',
    impact: 'Economiza memória de vídeo (VRAM).',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v DisablePreviewDesktop /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v DisablePreviewDesktop /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 't52-taskbar-search-icon',
    cat: 'aparencia',
    title: 'Compactar barra de pesquisa para ícone na barra de tarefas',
    desc: 'Libera espaço na barra de tarefas e reduz consumo do processo SearchHost.',
    impact: 'Barra mais limpa e menor uso de RAM.',
    warn: 'A busca continua acessível pelo ícone ou tecla Windows.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Search" /v SearchboxTaskbarMode /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Search" /v SearchboxTaskbarMode /t REG_DWORD /d 2 /f',
    active: false
  },
  {
    id: 't53-lock-tips',
    cat: 'aparencia',
    title: 'Desativar curiosidades e dicas na tela de bloqueio',
    desc: 'Remove textos promocionais e anúncios do Windows Spotlight.',
    impact: 'Tela de bloqueio limpa e sem downloads ocultos.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v RotatingLockScreenOverlayEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v RotatingLockScreenOverlayEnabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't54-explorer-recent-files',
    cat: 'aparencia',
    title: 'Ocultar arquivos recentes no Acesso Rápido do Explorer',
    desc: 'Evita travamentos ao abrir pastas quando há arquivos de rede no histórico.',
    impact: 'Explorador de Arquivos abre instantaneamente.',
    warn: 'Arquivos recentes não ficam listados na tela inicial do Explorer.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v ShowRecent /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v ShowRecent /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't55-explorer-frequent-folders',
    cat: 'aparencia',
    title: 'Ocultar pastas frequentes no Acesso Rápido',
    desc: 'Mantém apenas suas pastas fixadas no menu lateral do Explorer.',
    impact: 'Interface mais organizada e rápida.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v ShowFrequent /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v ShowFrequent /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't56-shortcut-suffix',
    cat: 'aparencia',
    title: 'Remover sufixo "- Atalho" ao criar novos atalhos',
    desc: 'Cria atalhos com o nome limpo do programa.',
    impact: 'Área de trabalho mais organizada.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v link /t REG_BINARY /d 00000000 /f',
    offCmd: 'reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer" /v link /f',
    active: false
  },
  {
    id: 't57-wallpaper-quality',
    cat: 'aparencia',
    title: 'Usar qualidade máxima de imagem no papel de parede (100%)',
    desc: 'Desativa a compressão JPEG automática de 85% do Windows.',
    impact: 'Papel de parede nítido sem perda de qualidade.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Control Panel\\Desktop" /v JPEGImportQuality /t REG_DWORD /d 100 /f',
    offCmd: 'reg delete "HKCU\\Control Panel\\Desktop" /v JPEGImportQuality /f',
    active: false
  },
  {
    id: 't58-taskbar-endtask',
    cat: 'aparencia',
    title: 'Ativar botão "Finalizar Tarefa" ao clicar com botão direito na barra',
    desc: 'Permite fechar jogos ou apps travados direto pela barra de tarefas.',
    impact: 'Agilidade sem precisar abrir o Gerenciador de Tarefas.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced\\TaskbarDeveloperSettings" /v TaskbarEndTask /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced\\TaskbarDeveloperSettings" /v TaskbarEndTask /t REG_DWORD /d 0 /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 't59-screen-timeout',
    cat: 'energia',
    title: 'Apagar a tela bloqueada após 1 minuto',
    desc: 'Desliga o vídeo um minuto depois do bloqueio quando o computador está na tomada.',
    impact: 'Economiza energia e preserva a vida útil do monitor.',
    warn: 'Nenhum efeito negativo durante o uso ativo.',
    onCmd: 'powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_VIDEO VIDEOIDLE 60 && powercfg /SETACTIVE SCHEME_CURRENT',
    offCmd: 'powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_VIDEO VIDEOIDLE 600 && powercfg /SETACTIVE SCHEME_CURRENT',
    active: false
  },
  {
    id: 't60-cpu-boost-ac',
    cat: 'energia',
    title: 'Garantir modo agressivo de Turbo Boost da CPU na tomada',
    desc: 'Mantém os núcleos atingindo o clock máximo instantaneamente em jogos.',
    impact: 'Aumenta FPS em jogos que dependem de single-core.',
    warn: 'Aumenta levemente a temperatura do processador.',
    onCmd: 'powercfg -setacvalueindex scheme_current sub_processor perfboostmode 2 && powercfg -setactive scheme_current',
    offCmd: 'powercfg -setacvalueindex scheme_current sub_processor perfboostmode 1 && powercfg -setactive scheme_current',
    active: false
  },
  {
    id: 't61-core-parking',
    cat: 'energia',
    title: 'Manter 100% dos núcleos da CPU ativos (Desativar Core Parking)',
    desc: 'Impede que o Windows coloque núcleos do processador em repouso.',
    impact: 'Elimina engasgos (stuttering) causados ao acordar núcleos.',
    warn: 'Consumo energético em repouso sobe levemente.',
    onCmd: 'powercfg -setacvalueindex scheme_current sub_processor CPMINCORES 100 && powercfg -setactive scheme_current',
    offCmd: 'powercfg -setacvalueindex scheme_current sub_processor CPMINCORES 5 && powercfg -setactive scheme_current',
    active: false
  },
  {
    id: 't62-cpu-min-state',
    cat: 'energia',
    title: 'Definir estado mínimo do processador em 100% na tomada',
    desc: 'Evita quedas bruscas de frequência da CPU durante cenas leves.',
    impact: 'Frametime mais constante sem oscilação de clock.',
    warn: 'Mantém o clock alto mesmo na área de trabalho.',
    onCmd: 'powercfg -setacvalueindex scheme_current sub_processor PROCTHROTTLEMIN 100 && powercfg -setactive scheme_current',
    offCmd: 'powercfg -setacvalueindex scheme_current sub_processor PROCTHROTTLEMIN 5 && powercfg -setactive scheme_current',
    active: false
  },
  {
    id: 't63-pcie-aspm',
    cat: 'energia',
    title: 'Desativar economia de energia do barramento PCI Express',
    desc: 'Mantém a placa de vídeo e o SSD NVMe com largura de banda total.',
    impact: 'Evita latência de comunicação entre CPU, GPU e SSD.',
    warn: 'Desativa economia PCIe ASPM.',
    onCmd: 'powercfg -setacvalueindex scheme_current SUB_PCIEXPRESS ASPM 0 && powercfg -setactive scheme_current',
    offCmd: 'powercfg -setacvalueindex scheme_current SUB_PCIEXPRESS ASPM 2 && powercfg -setactive scheme_current',
    active: false
  },
  {
    id: 't64-disk-idle',
    cat: 'energia',
    title: 'Nunca desligar discos rígidos ou SSDs por ociosidade',
    desc: 'Evita congelamento de 1 segundo ao carregar arquivos em discos secundários.',
    impact: 'Acesso imediato a todos os discos instalados.',
    warn: 'Nenhum efeito negativo em desktops.',
    onCmd: 'powercfg -setacvalueindex scheme_current SUB_DISK DISKIDLE 0 && powercfg -setactive scheme_current',
    offCmd: 'powercfg -setacvalueindex scheme_current SUB_DISK DISKIDLE 1200 && powercfg -setactive scheme_current',
    active: false
  },
  {
    id: 't65-fast-startup',
    cat: 'energia',
    title: 'Desativar Inicialização Rápida para limpeza de kernel',
    desc: 'Garante que o Windows reinicie o kernel e drivers do zero ao desligar.',
    impact: 'Evita acúmulo de erros de driver e latência.',
    warn: 'O boot pode levar 2 segundos a mais.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power" /v HiberbootEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power" /v HiberbootEnabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't66-tcp-rsc',
    cat: 'rede',
    title: 'Desativar coalescência de segmentos recebidos (RSC)',
    desc: 'Evita agrupamento de pacotes na placa de rede que aumenta o ping.',
    impact: 'Reduz latência em jogos competitivos online.',
    warn: 'Pode usar 1% a mais de CPU em downloads gigabit.',
    onCmd: 'powershell -NoProfile -Command "Disable-NetAdapterRsc -Name * -ErrorAction SilentlyContinue"',
    offCmd: 'powershell -NoProfile -Command "Enable-NetAdapterRsc -Name * -ErrorAction SilentlyContinue"',
    active: false
  },
  {
    id: 't67-tcp-autotuning',
    cat: 'rede',
    title: 'Otimizar janela de recepção automática TCP',
    desc: 'Ajusta o autotuning da pilha TCP/IP para resposta rápida e estável.',
    impact: 'Melhora throughput e estabilidade de conexão.',
    warn: 'Nenhum efeito negativo conhecido.',
    onCmd: 'netsh int tcp set global autotuninglevel=normal',
    offCmd: 'netsh int tcp set global autotuninglevel=normal',
    active: false
  },
  {
    id: 't68-tcp-ecn',
    cat: 'rede',
    title: 'Desativar Notificação Explícita de Congestionamento (ECN)',
    desc: 'Evita atrasos em roteadores domésticos que não suportam ECN.',
    impact: 'Menor perda de pacotes e jitter.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'netsh int tcp set global ecncapability=disabled',
    offCmd: 'netsh int tcp set global ecncapability=default',
    active: false
  },
  {
    id: 't69-tcp-timestamps',
    cat: 'rede',
    title: 'Desativar carimbos de data/hora TCP (Timestamps)',
    desc: 'Reduz o cabeçalho de cada pacote enviado pela rede.',
    impact: 'Menor overhead por pacote em jogos online.',
    warn: 'Nenhum efeito negativo em conexões domésticas.',
    onCmd: 'netsh int tcp set global timestamps=disabled',
    offCmd: 'netsh int tcp set global timestamps=default',
    active: false
  },
  {
    id: 't70-llmnr-off',
    cat: 'rede',
    title: 'Desativar resolução de nomes local multicast (LLMNR)',
    desc: 'Elimina consultas desnecessárias na rede local e aumenta a segurança.',
    impact: 'Menos tráfego de broadcast na placa de rede.',
    warn: 'Nenhum impacto em jogos ou navegação.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\DNSClient" /v EnableMulticast /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\DNSClient" /v EnableMulticast /f',
    active: false
  },
  {
    id: 't71-netbios-off',
    cat: 'rede',
    title: 'Desativar NetBIOS sobre TCP/IP',
    desc: 'Desativa protocolo legado antigo que gera tráfego em segundo plano.',
    impact: 'Rede mais limpa e segura.',
    warn: 'Compartilhamentos antigos deixam de aparecer.',
    onCmd: 'powershell -NoProfile -Command "Get-CimInstance Win32_NetworkAdapterConfiguration -Filter \'IPEnabled=True\' | Invoke-CimMethod -MethodName SetTcpipNetbios -Arguments @{TcpipNetbiosOptions=2}"',
    offCmd: 'powershell -NoProfile -Command "Get-CimInstance Win32_NetworkAdapterConfiguration -Filter \'IPEnabled=True\' | Invoke-CimMethod -MethodName SetTcpipNetbios -Arguments @{TcpipNetbiosOptions=0}"',
    active: false
  },
  {
    id: 't72-qos-bandwidth',
    cat: 'rede',
    title: 'Remover reserva de 20% de largura de banda do QoS',
    desc: 'Libera 100% da velocidade da sua internet sem reserva oculta do sistema.',
    impact: 'Toda a banda disponível para jogos e downloads.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Psched" /v NonBestEffortLimit /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Psched" /v NonBestEffortLimit /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 't73-ntfs-8dot3',
    cat: 'armazenamento',
    title: 'Desativar criação de nomes curtos legados (8.3) no NTFS',
    desc: 'Evita gravações extras no SSD ao criar pastas e arquivos.',
    impact: 'Melhora velocidade de leitura e escrita em jogos.',
    warn: 'Nenhum impacto em programas modernos.',
    onCmd: 'fsutil behavior set disable8dot3 1',
    offCmd: 'fsutil behavior set disable8dot3 0',
    active: false
  },
  {
    id: 't74-ntfs-mem-usage',
    cat: 'armazenamento',
    title: 'Aumentar cache de tabela de arquivos NTFS na RAM (MemoryUsage = 2)',
    desc: 'Mantém índices de pastas na memória RAM para acesso instantâneo.',
    impact: 'Reduz tempo de carregamento de texturas e mapas.',
    warn: 'Usa uma pequena fração extra de RAM livre.',
    onCmd: 'fsutil behavior set memoryusage 2',
    offCmd: 'fsutil behavior set memoryusage 1',
    active: false
  },
  {
    id: 't75-trim-enable',
    cat: 'armazenamento',
    title: 'Garantir comando TRIM ativo para SSDs NVMe e SATA',
    desc: 'Mantém o desempenho máximo de escrita do SSD ao apagar blocos.',
    impact: 'Evita queda de velocidade do SSD com o tempo.',
    warn: 'Nenhum efeito negativo.',
    onCmd: 'fsutil behavior set DisableDeleteNotify 0',
    offCmd: 'fsutil behavior set DisableDeleteNotify 0',
    active: false
  },
  {
    id: 't76-search-index-off',
    cat: 'armazenamento',
    title: 'Pausar indexação pesada do Windows Search em segundo plano',
    desc: 'Impede que o disco fique em 100% indexando arquivos durante partidas.',
    impact: 'Elimina picos de uso de disco e travamentos.',
    warn: 'Pesquisas profundas dentro de documentos podem demorar 1 segundo a mais.',
    onCmd: 'sc stop WSearch && sc config WSearch start= demand',
    offCmd: 'sc config WSearch start= auto && sc start WSearch',
    active: false
  },
  {
    id: 't77-sysmain-off',
    cat: 'armazenamento',
    title: 'Desativar pré-carregamento SysMain (Superfetch) em SSD NVMe',
    desc: 'Em SSDs rápidos, o SysMain apenas consome disco e RAM sem ganho real.',
    impact: 'Libera RAM e evita leituras aleatórias em segundo plano.',
    warn: 'Nenhum impacto negativo em sistemas com SSD.',
    onCmd: 'sc stop SysMain && sc config SysMain start= disabled',
    offCmd: 'sc config SysMain start= auto && sc start SysMain',
    active: false
  },
  {
    id: 't78-hibernation-off',
    cat: 'armazenamento',
    title: 'Desativar Hibernação e liberar espaço do arquivo hiberfil.sys',
    desc: 'Libera gigabytes no disco C: e evita gravações pesadas de memória no SSD.',
    impact: 'Economiza espaço em disco e preserva o SSD.',
    warn: 'A opção Hibernar deixa de aparecer no menu Desligar.',
    onCmd: 'powercfg -h off',
    offCmd: 'powercfg -h on',
    active: false
  },
  {
    id: 't79-compress-os-off',
    cat: 'armazenamento',
    title: 'Desativar compactação automática de sistema (CompactOS)',
    desc: 'Evita que a CPU precise descompactar arquivos do Windows em tempo real.',
    impact: 'Menor carga de CPU durante carregamentos.',
    warn: 'Usa cerca de 2 GB extras no disco C:.',
    onCmd: 'compact /CompactOS:never',
    offCmd: 'compact /CompactOS:query',
    active: false
  },
  {
    id: 't80-wu-no-auto-reboot',
    cat: 'atualizacoes',
    title: 'Impedir reinicialização automática após atualizações do Windows',
    desc: 'Evita que o PC reinicie sozinho enquanto você está jogando.',
    impact: 'Controle total sobre quando reiniciar o computador.',
    warn: 'Você deve reiniciar manualmente quando quiser concluir um update.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" /v NoAutoRebootWithLoggedOnUsers /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" /v NoAutoRebootWithLoggedOnUsers /f',
    active: false
  },
  {
    id: 't81-wu-notify-only',
    cat: 'atualizacoes',
    title: 'Notificar antes de baixar e instalar atualizações',
    desc: 'Evita downloads pesados do Windows Update consumindo sua banda no meio da partida.',
    impact: 'Ping estável sem picos de download em segundo plano.',
    warn: 'Atualizações precisam ser iniciadas manualmente.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" /v AUOptions /t REG_DWORD /d 2 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" /v AUOptions /f',
    active: false
  },
  {
    id: 't82-store-auto-update-off',
    cat: 'atualizacoes',
    title: 'Desativar atualização automática silenciosa de apps da Microsoft Store',
    desc: 'Impede que aplicativos da loja baixem pacotes enquanto você joga.',
    impact: 'Evita perda de pacotes e uso inesperado de CPU/disco.',
    warn: 'Atualize os apps manualmente na Microsoft Store.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\WindowsStore" /v AutoDownload /t REG_DWORD /d 2 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\WindowsStore" /v AutoDownload /f',
    active: false
  },
  {
    id: 't83-wu-mrt-off',
    cat: 'atualizacoes',
    title: 'Não oferecer Ferramenta de Remoção de Software Mal-intencionado via Update',
    desc: 'Evita varreduras longas e pesadas logo após atualizações mensais.',
    impact: 'Menor consumo de disco após updates.',
    warn: 'O Windows Defender continua funcionando normalmente.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\MRT" /v DontOfferThroughWUAU /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\MRT" /v DontOfferThroughWUAU /f',
    active: false
  },
  {
    id: 't84-wu-target-version',
    cat: 'atualizacoes',
    title: 'Bloquear atualizações forçadas de versão grande do Windows',
    desc: 'Mantém a estabilidade da sua build atual sem upgrades surpresa.',
    impact: 'Evita quebra de drivers e perda de FPS após updates grandes.',
    warn: 'Upgrades de build devem ser feitos manualmente.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" /v TargetReleaseVersion /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" /v TargetReleaseVersion /f',
    active: false
  },
  {
    id: 't85-wu-defer-quality',
    cat: 'atualizacoes',
    title: 'Adiar atualizações de qualidade por 7 dias para evitar bugs recém-lançados',
    desc: 'Aguarda correções de emergência antes de instalar patches semanais.',
    impact: 'Maior estabilidade do sistema.',
    warn: 'Patches chegam com 7 dias de intervalo.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" /v DeferQualityUpdatesPeriodInDays /t REG_DWORD /d 7 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" /v DeferQualityUpdatesPeriodInDays /f',
    active: false
  },
  {
    id: 't86-edge-update-bg',
    cat: 'atualizacoes',
    title: 'Reduzir frequência de verificação em segundo plano do Microsoft Edge',
    desc: 'Evita processos do EdgeUpdate rodando durante jogos.',
    impact: 'Menos processos em segundo plano.',
    warn: 'O Edge atualiza quando você o abre.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\EdgeUpdate" /v AutoUpdateCheckPeriodMinutes /t REG_DWORD /d 10080 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\EdgeUpdate" /v AutoUpdateCheckPeriodMinutes /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 't87-priv-diagtrack-svc',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar serviço Experiências de Usuário Conectado e Telemetria (DiagTrack)',
    desc: 'Interrompe o serviço principal de envio de dados de uso da Microsoft.',
    impact: 'Reduz processos em segundo plano e tráfego de rede.',
    warn: 'Diagnósticos opcionais não são enviados.',
    onCmd: 'sc stop DiagTrack && sc config DiagTrack start= disabled',
    offCmd: 'sc config DiagTrack start= auto && sc start DiagTrack',
    active: false
  },
  {
    id: 't88-priv-dmwappush',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar serviço de roteamento de mensagens WAP (dmwappushservice)',
    desc: 'Desativa serviço auxiliar de telemetria e coleta do Windows.',
    impact: 'Libera memória RAM e ciclos de CPU.',
    warn: 'Nenhum efeito negativo para jogos.',
    onCmd: 'sc stop dmwappushservice && sc config dmwappushservice start= disabled',
    offCmd: 'sc config dmwappushservice start= demand',
    active: false
  },
  {
    id: 't89-priv-feedback-freq',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Nunca solicitar feedback do Windows (NumberOfSIUFInPeriod = 0)',
    desc: 'Impede que o Windows abra pop-ups pedindo avaliação do sistema.',
    impact: 'Evita interrupções durante o uso ou jogos.',
    warn: 'Nenhum impacto funcional.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Siuf\\Rules" /v NumberOfSIUFInPeriod /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKCU\\Software\\Microsoft\\Siuf\\Rules" /v NumberOfSIUFInPeriod /f',
    active: false
  },
  {
    id: 't90-priv-ceip',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Sair do Programa de Aperfeiçoamento da Experiência do Cliente (CEIP)',
    desc: 'Desativa coleta estatística de hardware e uso de aplicativos.',
    impact: 'Maior privacidade e menor uso de disco.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\SQMClient\\Windows" /v CEIPEnable /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\SQMClient\\Windows" /v CEIPEnable /f',
    active: false
  },
  {
    id: 't91-priv-wer-off',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar envio automático de Relatórios de Erros do Windows (WER)',
    desc: 'Impede que o Windows compacte e envie dumps de falha pela rede.',
    impact: 'Evita travamentos após fechamento de algum aplicativo.',
    warn: 'Relatórios de falha não são enviados à Microsoft.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Error Reporting" /v Disabled /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Error Reporting" /v Disabled /f',
    active: false
  },
  {
    id: 't92-priv-pc-name-diag',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Ocultar o nome do PC nos diagnósticos enviados',
    desc: 'Impede a inclusão do nome do dispositivo nos logs de sistema.',
    impact: 'Mais anonimato e privacidade.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection" /v AllowDeviceNameInTelemetry /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection" /v AllowDeviceNameInTelemetry /f',
    active: false
  },
  {
    id: 't93-priv-edge-diag',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Bloquear envio de dados de uso do Microsoft Edge',
    desc: 'Desativa métricas de navegação e diagnósticos opcionais do Edge.',
    impact: 'Menor consumo de rede em segundo plano.',
    warn: 'Nenhum impacto na navegação.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge" /v DiagnosticData /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge" /v DiagnosticData /f',
    active: false
  },
  {
    id: 't94-priv-ps7-telemetry',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar telemetria do PowerShell (POWERSHELL_TELEMETRY_OPTOUT)',
    desc: 'Impede envio de estatísticas de execução de scripts PowerShell.',
    impact: 'Execução mais limpa de scripts e ferramentas.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'setx POWERSHELL_TELEMETRY_OPTOUT 1 /M',
    offCmd: 'reg delete "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment" /v POWERSHELL_TELEMETRY_OPTOUT /f',
    active: false
  },
  {
    id: 't95-priv-start-suggestions',
    cat: 'privacidade',
    subCat: 'Anúncios e sugestões',
    title: 'Ocultar sugestões no painel do Menu Iniciar',
    desc: 'Remove aplicativos patrocinados e recomendações do Iniciar.',
    impact: 'Menu Iniciar mais rápido e limpo.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SubscribedContent-338388Enabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SubscribedContent-338388Enabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't96-priv-tips-notifications',
    cat: 'privacidade',
    subCat: 'Anúncios e sugestões',
    title: 'Ocultar dicas de primeiros passos e notificações promocionais',
    desc: 'Desativa balões de sugestões do Windows após atualizações.',
    impact: 'Zero pop-ups promocionais durante o uso.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SubscribedContent-338389Enabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SubscribedContent-338389Enabled /t REG_DWORD /d 1 /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 't97-priv-silent-apps',
    cat: 'privacidade',
    subCat: 'Anúncios e sugestões',
    title: 'Impedir instalação silenciosa de aplicativos sugeridos',
    desc: 'Bloqueia o Windows de baixar jogos e apps patrocinados sozinho.',
    impact: 'Economiza banda de internet e espaço em disco.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SilentInstalledAppsEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SilentInstalledAppsEnabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't98-priv-settings-ads',
    cat: 'privacidade',
    subCat: 'Anúncios e sugestões',
    title: 'Ocultar conteúdo sugerido no aplicativo Configurações',
    desc: 'Remove banners promocionais dentro das Configurações do Windows.',
    impact: 'Interface mais limpa.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SubscribedContent-338393Enabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" /v SubscribedContent-338393Enabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't99-priv-search-cloud',
    cat: 'privacidade',
    subCat: 'Pesquisa',
    title: 'Desativar conteúdo da nuvem na busca do Windows',
    desc: 'Impede que a pesquisa consulte serviços online da Microsoft.',
    impact: 'Busca instantânea no menu Iniciar.',
    warn: 'Resultados online da conta Microsoft não aparecem na busca.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\SearchSettings" /v IsDeviceSearchHistoryEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\SearchSettings" /v IsDeviceSearchHistoryEnabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't100-priv-search-highlights',
    cat: 'privacidade',
    subCat: 'Pesquisa',
    title: 'Ocultar destaques de pesquisa (Search Highlights)',
    desc: 'Remove ilustrações e notícias da caixa de pesquisa da barra de tarefas.',
    impact: 'Menor consumo de memória do SearchHost.exe.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\SearchSettings" /v IsDynamicSearchBoxEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\SearchSettings" /v IsDynamicSearchBoxEnabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't101-priv-typing-insights',
    cat: 'privacidade',
    subCat: 'Voz e digitação',
    title: 'Desativar coleta de escrita à mão e digitação',
    desc: 'Impede que o Windows crie perfil local de palavras digitadas.',
    impact: 'Maior privacidade ao digitar.',
    warn: 'Sugestões personalizadas de texto ficam desativadas.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v RestrictImplicitTextCollection /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v RestrictImplicitTextCollection /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 't102-priv-ink-collection',
    cat: 'privacidade',
    subCat: 'Voz e digitação',
    title: 'Desativar reconhecimento de escrita à mão',
    desc: 'Desativa coleta de traços e caneta digital.',
    impact: 'Mais privacidade.',
    warn: 'Nenhum impacto em desktops.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v RestrictImplicitInkCollection /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v RestrictImplicitInkCollection /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 't103-priv-bg-apps-uwp',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Impedir aplicativos da Loja de rodar em segundo plano',
    desc: 'Bloqueia apps UWP (Clima, Notícias, Mapas, Xbox) de consumirem CPU/RAM ociosos.',
    impact: 'Reduz significativamente processos ocultos no Windows.',
    warn: 'Notificações de apps da Loja só chegam quando você os abre.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications" /v GlobalUserDisabled /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications" /v GlobalUserDisabled /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 't104-priv-location-off',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar rastreamento de localização do dispositivo',
    desc: 'Impede que aplicativos e serviços do Windows consultem sua localização.',
    impact: 'Mais privacidade e menos serviços ativos.',
    warn: 'Apps de mapas e clima não detectam sua cidade automaticamente.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\LocationAndSensors" /v DisableLocation /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\LocationAndSensors" /v DisableLocation /f',
    active: false
  },
  {
    id: 't105-priv-clipboard-history-off',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar sincronização na nuvem da área de transferência',
    desc: 'Impede que textos copiados sejam enviados para outros dispositivos.',
    impact: 'Protege senhas e textos copiados.',
    warn: 'Histórico local continua funcionando se ativado.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System" /v AllowCrossDeviceClipboard /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System" /v AllowCrossDeviceClipboard /f',
    active: false
  },
  {
    id: 't106-priv-sync-settings-off',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar sincronização de configurações da conta Microsoft',
    desc: 'Evita tráfego contínuo de sincronização de temas e preferências.',
    impact: 'Menor atividade de rede em segundo plano.',
    warn: 'Preferências ficam salvas apenas localmente neste PC.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\SettingSync" /v DisableSettingSync /t REG_DWORD /d 2 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\SettingSync" /v DisableSettingSync /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 't107-priv-activity-feed',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar feed de histórico de atividades da Linha do Tempo',
    desc: 'Impede o Windows de registrar apps e arquivos abertos na linha do tempo.',
    impact: 'Mais privacidade e menor uso de disco.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System" /v EnableActivityFeed /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System" /v EnableActivityFeed /f',
    active: false
  },
  {
    id: 't109-priv-wifi-sense',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Desativar Wi-Fi Sense e conexão automática a hotspots abertos',
    desc: 'Evita compartilhamento de redes e busca contínua de pontos abertos.',
    impact: 'Mais segurança e estabilidade de rede.',
    warn: 'Nenhum impacto em conexões cabeadas ou Wi-Fi doméstico.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\PolicyManager\\default\\WiFi\\AllowWiFiHotSpotReporting" /v value /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\PolicyManager\\default\\WiFi\\AllowWiFiHotSpotReporting" /v value /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't110-priv-camera-lockscreen',
    cat: 'privacidade',
    subCat: 'Dados de uso',
    title: 'Bloquear acesso à câmera na tela de bloqueio',
    desc: 'Impede que aplicativos acionem a webcam com o PC bloqueado.',
    impact: 'Maior segurança física e privacidade.',
    warn: 'Nenhum impacto durante o uso normal.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Personalization" /v NoLockScreenCamera /t REG_DWORD /d 1 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Personalization" /v NoLockScreenCamera /f',
    active: false
  },
  {
    id: 't111-priv-lock-notifications',
    cat: 'privacidade',
    subCat: 'Anúncios e sugestões',
    title: 'Ocultar notificações na tela de bloqueio',
    desc: 'Evita exibição de mensagens e alertas antes de desbloquear o PC.',
    impact: 'Mais privacidade e tela de bloqueio mais rápida.',
    warn: 'Apenas visual.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings" /v NOC_GLOBAL_SETTING_ALLOW_TOASTS_ABOVE_LOCK /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings" /v NOC_GLOBAL_SETTING_ALLOW_TOASTS_ABOVE_LOCK /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't112-priv-voice-activation',
    cat: 'privacidade',
    subCat: 'Voz e digitação',
    title: 'Desativar ativação por voz em segundo plano (Cortana / Assistente)',
    desc: 'Impede que o microfone fique escutando palavras de ativação.',
    impact: 'Libera RAM e evita uso constante do driver de áudio.',
    warn: 'Ativação por voz do Windows fica desativada.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Speech_OneCore\\Settings\\VoiceActivation\\UserPreferenceForAllApps" /v AgentActivationEnabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Speech_OneCore\\Settings\\VoiceActivation\\UserPreferenceForAllApps" /v AgentActivationEnabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't114-priv-targeted-ads',
    cat: 'privacidade',
    subCat: 'Anúncios e sugestões',
    title: 'Desativar rastreamento de abertura de aplicativos para anúncios',
    desc: 'Impede o Windows de montar perfil com os programas que você usa.',
    impact: 'Maior privacidade e menos gravações no registro.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v Start_TrackProgs /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v Start_TrackProgs /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't115-sec-remote-assist',
    cat: 'seguranca',
    title: 'Desativar Assistência Remota do Windows',
    desc: 'Fecha portas e serviços de convite de acesso remoto.',
    impact: 'Aumenta a segurança contra conexões externas.',
    warn: 'Assistência Remota nativa do Windows fica desativada.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Remote Assistance" /v fAllowToGetHelp /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Remote Assistance" /v fAllowToGetHelp /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't116-sec-autoplay-off',
    cat: 'seguranca',
    title: 'Desativar Reprodução Automática (AutoPlay) de mídias e pendrives',
    desc: 'Impede execução automática ao conectar dispositivos USB.',
    impact: 'Protege contra scripts automáticos em pendrives.',
    warn: 'Abra o pendrive manualmente pelo Explorador.',
    onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\AutoplayHandlers" /v DisableAutoplay /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\AutoplayHandlers" /v DisableAutoplay /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 't117-sec-autorun-off',
    cat: 'seguranca',
    title: 'Desativar AutoRun em todas as unidades externas',
    desc: 'Bloqueia leitura automática de arquivos autorun.inf.',
    impact: 'Camada extra de proteção contra malware USB.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer" /v NoDriveTypeAutoRun /t REG_DWORD /d 255 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer" /v NoDriveTypeAutoRun /f',
    active: false
  }
);
window.TweaksDB.push(
  {
    id: 't118-sec-rdp-off',
    cat: 'seguranca',
    title: 'Bloquear conexões de Área de Trabalho Remota (RDP) não utilizadas',
    desc: 'Desativa o acesso remoto externo ao seu computador.',
    impact: 'Reduz superfície de ataque na rede.',
    warn: 'Ative novamente se precisar acessar o PC remotamente.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server" /v fDenyTSConnections /t REG_DWORD /d 1 /f',
    offCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server" /v fDenyTSConnections /t REG_DWORD /d 0 /f',
    active: false
  },
  {
    id: 't119-sec-smb1-off',
    cat: 'seguranca',
    title: 'Desativar protocolo antigo SMBv1 vulnerável',
    desc: 'Remove o protocolo legado de compartilhamento de arquivos.',
    impact: 'Protege a rede local contra exploits antigos.',
    warn: 'Nenhum impacto em sistemas modernos.',
    onCmd: 'powershell -NoProfile -Command "Disable-WindowsOptionalFeature -Online -FeatureName SMB1Protocol -NoRestart -ErrorAction SilentlyContinue"',
    offCmd: 'powershell -NoProfile -Command "Enable-WindowsOptionalFeature -Online -FeatureName SMB1Protocol -NoRestart -ErrorAction SilentlyContinue"',
    active: false
  },
  {
    id: 't120-sec-wsh-off',
    cat: 'seguranca',
    title: 'Desativar execução automática de scripts VBS/JS externos (Windows Script Host)',
    desc: 'Impede que scripts maliciosos baixados da internet rodem com duplo clique.',
    impact: 'Alta proteção contra scripts maliciosos.',
    warn: 'Scripts .vbs antigos precisam ser executados via terminal.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows Script Host\\Settings" /v Enabled /t REG_DWORD /d 0 /f',
    offCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows Script Host\\Settings" /v Enabled /t REG_DWORD /d 1 /f',
    active: false
  },
  {
    id: 't121-sec-lock-smb-guest',
    cat: 'seguranca',
    title: 'Bloquear logons de convidados inseguros em pastas compartilhadas',
    desc: 'Exige autenticação válida em conexões de rede local.',
    impact: 'Rede local mais segura.',
    warn: 'Nenhum impacto em jogos.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\LanmanWorkstation" /v AllowInsecureGuestAuth /t REG_DWORD /d 0 /f',
    offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\LanmanWorkstation" /v AllowInsecureGuestAuth /f',
    active: false
  },
  {
    id: 't122-net-ipv6-teredo',
    cat: 'rede',
    title: 'Desativar túnel legado Teredo (IPv6 sobre IPv4)',
    desc: 'Elimina encapsulamento antigo que gera latência extra.',
    impact: 'Roteamento de pacotes mais direto.',
    warn: 'Alguns jogos antigos da Xbox Live podem usar Teredo.',
    onCmd: 'netsh interface teredo set state disabled',
    offCmd: 'netsh interface teredo set state default',
    active: false
  },
  {
    id: 't123-net-isatap-off',
    cat: 'rede',
    title: 'Desativar adaptador de transição ISATAP',
    desc: 'Remove interface virtual de transição IPv6 não utilizada.',
    impact: 'Pilha de rede mais limpa.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'netsh interface isatap set state disabled',
    offCmd: 'netsh interface isatap set state default',
    active: false
  },
  {
    id: 't124-net-6to4-off',
    cat: 'rede',
    title: 'Desativar túnel 6to4 legado',
    desc: 'Desativa encapsulamento antigo de rede.',
    impact: 'Menor sobrecarga de adaptadores virtuais.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'netsh interface 6to4 set state disabled',
    offCmd: 'netsh interface 6to4 set state default',
    active: false
  },
  {
    id: 't125-net-dns-cache-ttl',
    cat: 'rede',
    title: 'Otimizar tempo de cache DNS local para respostas instantâneas',
    desc: 'Mantém resoluções de domínios válidos por mais tempo na memória.',
    impact: 'Abertura mais rápida de servidores e launchers.',
    warn: 'Nenhum efeito negativo.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\Dnscache\\Parameters" /v MaxCacheTtl /t REG_DWORD /d 86400 /f',
    offCmd: 'reg delete "HKLM\\SYSTEM\\CurrentControlSet\\Services\\Dnscache\\Parameters" /v MaxCacheTtl /f',
    active: false
  },
  {
    id: 't126-game-win32-prio',
    cat: 'jogos',
    title: 'Priorizar janela em primeiro plano (Win32PrioritySeparation = 38)',
    desc: 'Dedica quantum curto e variável com prioridade máxima ao jogo ativo.',
    impact: 'Resposta de mouse e teclado mais rápida (menor input lag).',
    warn: 'Programas em segundo plano recebem menos tempo de CPU.',
    onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl" /v Win32PrioritySeparation /t REG_DWORD /d 38 /f',
    offCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl" /v Win32PrioritySeparation /t REG_DWORD /d 2 /f',
    active: false
  },
  {
    id: 't129-game-io-priority',
    cat: 'jogos',
    title: 'Definir prioridade alta de I/O para processos de jogos',
    desc: 'Garante leitura prioritária de arquivos de mapa e áudio durante a partida.',
    impact: 'Reduz travamentos rápidos ao carregar recursos.',
    warn: 'Nenhum impacto negativo.',
    onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "IO Priority" /t REG_SZ /d High /f',
    offCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games" /v "IO Priority" /t REG_SZ /d Normal /f',
    active: false
  }
);
window.TweaksDB.push(
  { id: 't130', cat: 'jogos', title: 'Desativar economia de energia do controlador USB', desc: 'Evita micro-atrasos no mouse e teclado gamer.', impact: 'Polling rate de 1000Hz/4000Hz mais estável.', warn: 'Nenhum impacto negativo.', onCmd: 'powercfg -setacvalueindex scheme_current 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0 && powercfg -setactive scheme_current', offCmd: 'powercfg -setacvalueindex scheme_current 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 1 && powercfg -setactive scheme_current', active: false },
  { id: 't131', cat: 'jogos', title: 'Priorizar threads de áudio em tempo real (Pro Audio)', desc: 'Evita estalos de som em jogos pesados.', impact: 'Áudio limpo e sem atraso.', warn: 'Nenhum efeito negativo.', onCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Pro Audio" /v Priority /t REG_DWORD /d 1 /f', offCmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Pro Audio" /v Priority /t REG_DWORD /d 2 /f', active: false },
  { id: 't133', cat: 'aparencia', title: 'Acelerar exibição de miniaturas na barra de tarefas', desc: 'Reduz o tempo de espera ao passar o mouse nos ícones.', impact: 'Resposta visual imediata.', warn: 'Apenas visual.', onCmd: 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ExtendedUIHoverTime /t REG_DWORD /d 100 /f', offCmd: 'reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v ExtendedUIHoverTime /f', active: false },
  { id: 't135', cat: 'rede', title: 'Aumentar buffer de recepção UDP para jogos online', desc: 'Evita perda de pacotes em tiroteios intensos.', impact: 'Registro de tiros mais preciso.', warn: 'Usa poucos KB extras de RAM.', onCmd: 'netsh int udp set global uro=enabled', offCmd: 'netsh int udp set global uro=disabled', active: false },
  { id: 't136', cat: 'armazenamento', title: 'Desativar desfragmentação agendada automática em SSD', desc: 'Evita gravações desnecessárias em segundo plano.', impact: 'Maior vida útil do SSD NVMe.', warn: 'Nenhum efeito negativo.', onCmd: 'schtasks /Change /TN "\\Microsoft\\Windows\\Defrag\\ScheduledDefrag" /Disable', offCmd: 'schtasks /Change /TN "\\Microsoft\\Windows\\Defrag\\ScheduledDefrag" /Enable', active: false },
  { id: 't137', cat: 'atualizacoes', title: 'Desativar reinício automático fora do horário ativo', desc: 'Garante que o PC nunca reinicie sozinho durante a madrugada.', impact: 'Controle total do sistema.', warn: 'Reinicie manualmente quando desejar.', onCmd: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" /v AlwaysAutoRebootAtScheduledTime /t REG_DWORD /d 0 /f', offCmd: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" /v AlwaysAutoRebootAtScheduledTime /f', active: false },
  { id: 't139', cat: 'seguranca', title: 'Ativar proteção contra adulteração de processos críticos', desc: 'Mantém estabilidade do kernel durante jogos competitivos.', impact: 'Sistema mais estável.', warn: 'Nenhum impacto negativo.', onCmd: 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel" /v DisableExceptionChainValidation /t REG_DWORD /d 0 /f', offCmd: 'reg delete "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel" /v DisableExceptionChainValidation /f', active: false }
);

