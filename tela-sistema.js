window.TelaMemoria = `
  <section id="page-memoria" class="page">
    <div class="section-header">
      <div>
        <h2>Memória</h2>
        <p style="font-size:12px;color:var(--text-muted)">Acompanhe o uso da RAM em tempo real e libere memória ociosa.</p>
      </div>
      <button class="btn-neon" data-action="openMemoryReview">${iconSvg('bolt')} Atualizar memória</button>
    </div>

    <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:16px;margin-top:14px;">
      <div class="glass-card">
        <div class="section-header">
          <span>Maiores consumidores de memória</span>
          <span style="font-size:11px;color:var(--text-muted);">Por processo</span>
        </div>
        <div id="memProcessList"></div>
      </div>

      <div>
        <div class="cards-2" style="margin-bottom:14px;">
          <div class="glass-card"><div class="card-label">Em uso</div><div class="card-val" id="memPctCard" style="color:var(--gamer-glow)">--%</div></div>
          <div class="glass-card"><div class="card-label">Usada</div><div class="card-val" id="memUsedCard">-- GB</div></div>
          <div class="glass-card"><div class="card-label">Disponível</div><div class="card-val" id="memFreeCard">-- GB</div></div>
          <div class="glass-card"><div class="card-label">Total</div><div class="card-val" id="memTotalCard">-- GB</div></div>
        </div>

        <div class="glass-card">
          <h4 style="font-size:13.5px;margin-bottom:6px;">Boas práticas</h4>
          <p style="font-size:12px;color:var(--text-muted);line-height:1.5;">
            Evite executar a limpeza a cada minuto; use antes de abrir jogos para liberar memória ociosa sem travar processos essenciais.
          </p>
        </div>
      </div>
    </div>
  </section>
`;

window.ScheduledTasksDB = [
  { group: 'Recursos do Windows', name: 'Windows Insider (Flighting)', desc: 'Atualiza configurações de registro do programa Insider.', path: '\\Microsoft\\Windows\\Flighting\\FeatureConfig\\ReconcileFeatures' },
  { group: 'Recursos do Windows', name: 'Mapas e localização', desc: 'Carrega e atualiza mapas offline e dados de localização.', path: '\\Microsoft\\Windows\\Maps\\MapsUpdateTask' },
  { group: 'Recursos do Windows', name: 'Calibração de cores', desc: 'Carrega a calibração de cor do monitor.', path: '\\Microsoft\\Windows\\WindowsColorSystem\\Calibration Loader' },
  { group: 'Recursos do Windows', name: 'Modelos de voz', desc: 'Baixa modelos usados pelo reconhecimento de fala.', path: '\\Microsoft\\Windows\\Speech\\SpeechModelDownloadTask' },
  { group: 'Diagnóstico e análise', name: 'Informações de diagnóstico', desc: 'Atualiza informações sobre dispositivos do PC na conta.', path: '\\Microsoft\\Windows\\Device Information\\Device' },
  { group: 'Diagnóstico e análise', name: 'Tarefas para diagnóstico', desc: 'Verifica memória, espaço em disco e problemas do sistema.', path: '\\Microsoft\\Windows\\Diagnosis\\Scheduled' },
  { group: 'Diagnóstico e análise', name: 'Relatórios de Autoteste (Proxy)', desc: 'Envia dados de verificação de disco quando a conta participa do CEIP.', path: '\\Microsoft\\Windows\\Autochk\\Proxy' },
  { group: 'Diagnóstico e análise', name: 'Autoverificação de desempenho', desc: 'Executa avaliação de desempenho e relatórios de diagnóstico.', path: '\\Microsoft\\Windows\\Maintenance\\WinSAT' },
  { group: 'Atualizações e instalação', name: 'Avisos de inicialização', desc: 'Verifica se há aplicativos iniciando com o Windows.', path: '\\Microsoft\\Windows\\Application Experience\\StartupAppTask' },
  { group: 'Atualizações e instalação', name: 'Instalação e remoção de idiomas', desc: 'Verifica e remove componentes de linguagem.', path: '\\Microsoft\\Windows\\LanguageComponentsInstaller\\Installation' },
  { group: 'Ecossistema Microsoft', name: 'Microsoft Store', desc: 'Registra o PC para receber instalações remotas da Store.', path: '\\Microsoft\\Windows\\PushToInstall\\Registration' },
  { group: 'Ecossistema Microsoft', name: 'Xbox', desc: 'Sincroniza jogos salvos pelo Xbox entre dispositivos.', path: '\\Microsoft\\XblGameSave\\XblGameSaveTask' }
];
window.ScheduledTasksDB.push(
  { group: 'Ecossistema Microsoft', name: 'Lista de aplicativos', desc: 'Verifica quais aplicativos podem abrir links da web.', path: '\\Microsoft\\Windows\\Shell\\FamilySafetyMonitor' },
  { group: 'Ecossistema Microsoft', name: 'Tarefas de aplicativos em segundo plano', desc: 'Gerencia tarefas de registro de aplicativos modernos.', path: '\\Microsoft\\Windows\\BrokerInfrastructure\\BgTaskRegistrationMaintenanceTask' },
  { group: 'Ecossistema Microsoft', name: 'Configuração da conta na nuvem', desc: 'Atualiza dados de configuração do CloudExperienceHost.', path: '\\Microsoft\\Windows\\CloudExperienceHost\\CreateObjectTask' },
  { group: 'Rede e funções corporativas', name: 'Gerenciamento remoto', desc: 'Controla a tarefa da Assistência Remota do Windows.', path: '\\Microsoft\\Windows\\RemoteAssistance\\RemoteAssistanceTask' },
  { group: 'Rede e funções corporativas', name: 'Atualização de políticas', desc: 'Atualiza modelos de diretivas de acesso a recursos corporativos.', path: '\\Microsoft\\Windows\\Workplace Join\\Automatic-Device-Join' },
  { group: 'Rede e funções corporativas', name: 'Perfis e pastas de trabalho', desc: 'Sincroniza pastas corporativas e dados de perfil.', path: '\\Microsoft\\Windows\\Work Folders\\Work Folders Logon Synchronization' },
  { group: 'Rede e funções corporativas', name: 'Sincronização do relógio', desc: 'Mantém a data e o horário sincronizados pela rede.', path: '\\Microsoft\\Windows\\Time Synchronization\\SynchronizeTime' },
  { group: 'Manutenção do sistema', name: 'Tarefas de limpeza', desc: 'Limpa arquivos temporários, cache e componentes antigos do Windows.', path: '\\Microsoft\\Windows\\DiskCleanup\\SilentCleanup' },
  { group: 'Manutenção do sistema', name: 'Otimização de unidades (HDD e SSD)', desc: 'Controla desfragmentação agendada e manutenção de armazenamento.', path: '\\Microsoft\\Windows\\Defrag\\ScheduledDefrag' },
  { group: 'Manutenção do sistema', name: 'Integridade dos volumes', desc: 'Executa verificação periódica de integridade dos discos.', path: '\\Microsoft\\Windows\\Chkdsk\\ProactiveScan' },
  { group: 'Manutenção do sistema', name: 'Avisos e lista de aplicativos do backup', desc: 'Salva a lista de aplicativos instalados antes da configuração do backup.', path: '\\Microsoft\\Windows\\WindowsBackup\\ConfigNotification' },
  { group: 'Manutenção do sistema', name: 'Histórico de Arquivos', desc: 'Gerencia a tarefa de cópia agendada do Histórico de Arquivos.', path: '\\Microsoft\\Windows\\FileHistory\\File History (maintenance mode)' }
);
