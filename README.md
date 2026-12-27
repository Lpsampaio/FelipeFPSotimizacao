# FelipeFPS

**Seu PC sob seu controle.**

O FelipeFPS é um aplicativo para Windows que reúne ferramentas de monitoramento, otimização e manutenção em uma interface com identidade visual verde.

## Recursos

- **Início:** resumo do uso do processador, memória e armazenamento, além de atalhos para ações comuns.
- **Otimização:** ajustes do Windows organizados por categoria e ações agrupadas para facilitar a aplicação.
- **Memória:** visualização do uso de RAM e ferramentas para liberar memória ociosa.
- **Rede:** informações da conexão e benchmark de DNS com consultas reais a cinco provedores, cinco amostras por servidor e resultados calculados a partir das respostas obtidas.
- **Jogos:** atalhos e ajustes relacionados à experiência durante jogos.
- **Análise:** monitoramento ao vivo e benchmark local em três rodadas de CPU, GPU via WebGL, memória e armazenamento.
- **Correções:** utilitários de manutenção e ferramentas organizadas por grupo.
- **Tarefas em segundo plano:** consulta e gerenciamento de tarefas agendadas do Windows, com confirmação antes de alterar seu estado.
- **Energia e configurações:** acesso a opções de gerenciamento disponíveis no sistema.

O DNS anterior pode ser salvo antes de uma alteração e restaurado posteriormente no adaptador correspondente. A aplicação e a restauração exigem confirmação. O benchmark apenas consulta os servidores; não altera a configuração de rede.

O benchmark compara resultados locais da mesma versão neste PC. A etapa de GPU requer aceleração WebGL e não mede FPS de jogos nem fornece uma pontuação universal.

## Licença e acesso

A versão atual do FelipeFPS não utiliza planos FREE/PRO nem exige assinatura para acessar seus recursos.

## Segurança (IPC)

O renderer roda sem acesso ao Node (`nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`). A única ponte com o processo principal é o `preload.js`, que expõe `window.felipeApi` com uma allowlist de canais sincronizada com os handlers registrados em `main.js` e com os usos no renderer — essa sincronia é verificada automaticamente por `npm test` (`test-safety-audit.js`). A interface usa delegação de eventos (`data-action`) em vez de handlers inline (`onclick` etc.), o que permite a CSP com `script-src 'self'` sem `'unsafe-inline'`; o `'unsafe-inline'` restante em `style-src` existe apenas para os atributos `style=` já utilizados nas telas.


## Requisitos

- Windows 10 ou Windows 11, 64 bits.
- Permissão de administrador para as ações do Windows que exigirem elevação.
- Node.js e npm para executar ou compilar o projeto a partir do código-fonte.

## Executar em desenvolvimento

Na pasta do projeto:

```powershell
npm install
npm start
```

## Verificações e compilação

```powershell
npm test
npm run build
```

O comando de compilação gera um executável portátil para Windows na pasta `dist`.

## Uso responsável

Leia a descrição e os avisos de cada ação antes de aplicá-la. Alterações no Windows podem afetar recursos, serviços, rede ou consumo de energia. Os resultados variam conforme o hardware, os drivers e a configuração do sistema; o aplicativo não garante um aumento específico de FPS ou uma redução universal de latência.

Mantenha cópias de segurança dos dados importantes. A restauração de DNS cobre as configurações salvas pelo aplicativo, não substituindo um backup completo do sistema.
