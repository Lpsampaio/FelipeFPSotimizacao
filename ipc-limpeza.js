// Handlers de limpeza e sistema: caches, serviços, inicialização,
// aplicativos instalados e tarefas agendadas do Windows.
const { ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const { runCmd, runPowerShellScript, allowedUninstallCommands } = require('./ipc-context');

ipcMain.handle('scan-cleanup', async () => {
  const localApp = process.env.LOCALAPPDATA || '';
  const targets = [
    { id: 'win-temp', cat: 'temporarios', name: 'Arquivos temporários do Windows', desc: 'Arquivos temporários e logs de sessão do usuário.', path: process.env.TEMP },
    { id: 'sys-temp', cat: 'temporarios', name: 'Arquivos temporários do Sistema', desc: 'Temporários globais em C:\\Windows\\Temp.', path: 'C:\\Windows\\Temp' },
    { id: 'wer', cat: 'temporarios', name: 'Relatórios de falhas e erros do Windows', desc: 'Arquivos de despejo e relatórios de diagnóstico.', path: path.join(localApp, 'Microsoft\\Windows\\WER') },
    { id: 'chrome', cat: 'navegadores', name: 'Google Chrome - Cache', desc: 'Somente cache da web (histórico e senhas mantidos).', path: path.join(localApp, 'Google\\Chrome\\User Data\\Default\\Cache') },
    { id: 'edge', cat: 'navegadores', name: 'Microsoft Edge - Cache', desc: 'Cache de páginas e mídia do navegador Edge.', path: path.join(localApp, 'Microsoft\\Edge\\User Data\\Default\\Cache') },
    { id: 'vscode', cat: 'aplicativos', name: 'Visual Studio Code - Cache', desc: 'Cache de interface e extensões.', path: path.join(process.env.APPDATA || '', 'Code\\Cache') },
    { id: 'prefetch', cat: 'sistema', name: 'Cache Prefetch do Windows', desc: 'Dados antigos de pré-carregamento.', path: 'C:\\Windows\\Prefetch' },
    { id: 'dx-cache', cat: 'graficos', name: 'Gráficos de Jogos - DirectX Shader Cache', desc: 'Shaders compilados de jogos DirectX.', path: path.join(localApp, 'D3DSCache') },
    { id: 'amd-cache', cat: 'graficos', name: 'Gráficos de Jogos - AMD Shader Cache', desc: 'Cache de shaders da placa de vídeo AMD.', path: path.join(localApp, 'AMD\\DxCache') }
  ];

  return targets.map(t => {
    let sizeBytes = 0;
    let fileCount = 0;
    try {
      if (t.path && fs.existsSync(t.path)) {
        const scan = (dir, depth = 0) => {
          if (depth > 4) return;
          try {
            for (const name of fs.readdirSync(dir)) {
              try {
                const full = path.join(dir, name);
                const st = fs.statSync(full);
                if (st.isDirectory()) scan(full, depth + 1);
                else if (st.isFile()) { sizeBytes += st.size; fileCount++; }
              } catch {}
            }
          } catch {}
        };
        scan(t.path);
      }
    } catch {}
    return { ...t, sizeMB: (sizeBytes / (1024 * 1024)).toFixed(1), fileCount };
  });
});

ipcMain.handle('clean-target', async (event, folderPath) => {
  if (!folderPath) return { ok: false, stderr: 'Nenhuma pasta informada.' };
  const localApp = process.env.LOCALAPPDATA || '';
  const allowedRoots = [
    process.env.TEMP,
    'C:\\Windows\\Temp',
    path.join(localApp, 'Microsoft\\Windows\\WER'),
    path.join(localApp, 'Google\\Chrome\\User Data\\Default\\Cache'),
    path.join(localApp, 'Microsoft\\Edge\\User Data\\Default\\Cache'),
    path.join(process.env.APPDATA || '', 'Code\\Cache'),
    'C:\\Windows\\Prefetch',
    path.join(localApp, 'D3DSCache'),
    path.join(localApp, 'AMD\\DxCache')
  ].filter(Boolean).map(p => path.resolve(p).toLowerCase());
  const resolved = path.resolve(folderPath).toLowerCase();
  if (!allowedRoots.includes(resolved)) return { ok: false, stderr: 'Pasta fora da lista segura de limpeza.' };
  if (!fs.existsSync(folderPath)) return { ok: true };
  const escapedPath = "'" + folderPath.replace(/'/g, "''") + "'";
  return await runPowerShellScript(`Get-ChildItem -LiteralPath ${escapedPath} -Recurse -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue`);
});

ipcMain.handle('get-services', async () => {
  const res = await runCmd(`powershell -NoProfile -Command "Get-Service | Sort-Object DisplayName | Select-Object Name, DisplayName, @{Name='Status';Expression={$_.Status.ToString()}}, @{Name='StartType';Expression={$_.StartType.ToString()}} | ConvertTo-Json -Compress"`);
  try { return JSON.parse(res.stdout || '[]'); } catch { return []; }
});

ipcMain.handle('get-startup', async () => {
  const script = String.raw`
$items = @(Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue)
$result = foreach ($item in $items) {
  $location = [string]$item.Location
  $approvalPath = $null
  if ($location -match '^(?i)HKU\\(?<sid>S-1-[^\\]+)\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run$') {
    $approvalPath = "Registry::HKEY_USERS\$($Matches.sid)\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"
  } elseif ($location -match '^(?i)HKU\\(?<sid>S-1-[^\\]+)\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run$') {
    $approvalPath = "Registry::HKEY_USERS\$($Matches.sid)\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32"
  } elseif ($location -match '^(?i)HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run$') {
    $approvalPath = 'Registry::HKEY_LOCAL_MACHINE\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run'
  } elseif ($location -match '^(?i)HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run$') {
    $approvalPath = 'Registry::HKEY_LOCAL_MACHINE\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32'
  }
  $enabled = $true
  if ($approvalPath -and (Test-Path -LiteralPath $approvalPath)) {
    $approvalValue = (Get-Item -LiteralPath $approvalPath).GetValue([string]$item.Name, $null)
    if ($approvalValue -and $approvalValue.Length -gt 0) {
      $enabled = $approvalValue[0] -ne 3 -and $approvalValue[0] -ne 6
    }
  }
  [PSCustomObject]@{
    Name = [string]$item.Name
    Command = [string]$item.Command
    Location = $location
    Enabled = [bool]$enabled
    CanToggle = [bool]$approvalPath
    ApprovalPath = $approvalPath
  }
}
$result | ConvertTo-Json -Compress -Depth 3
`;
  const res = await runPowerShellScript(script);
  if (!res.ok) {
    return { ok: false, error: res.stderr || 'Não foi possível consultar os itens de inicialização.' };
  }
  if (!res.stdout) return [];
  try {
    const data = JSON.parse(res.stdout);
    return Array.isArray(data) ? data : [data];
  } catch (error) {
    return { ok: false, error: 'A resposta dos itens de inicialização era inválida: ' + error.message };
  }
});

ipcMain.handle('set-startup-app-enabled', async (event, request) => {
  const { name, approvalPath, enabled } = request || {};
  const fixedApprovalPaths = new Set([
    'Registry::HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run',
    'Registry::HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run32'
  ]);
  const isCurrentUserApprovalPath = typeof approvalPath === 'string' &&
    /^Registry::HKEY_USERS\\S-1-\d+(?:-\d+)+\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run(?:32)?$/i.test(approvalPath);
  if (typeof name !== 'string' || !name.trim() || name.length > 256 ||
      typeof enabled !== 'boolean' ||
      (!fixedApprovalPaths.has(approvalPath) && !isCurrentUserApprovalPath)) {
    return { ok: false, stderr: 'Item de inicialização inválido ou sem suporte.' };
  }

  const escapePowerShellLiteral = value => "'" + value.replace(/'/g, "''") + "'";
  const script = String.raw`
$name = ${escapePowerShellLiteral(name)}
$approvalPath = ${escapePowerShellLiteral(approvalPath)}
$itemExists = @(Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue | Where-Object { $_.Name -ceq $name }).Count -gt 0
if (-not $itemExists) { throw 'O item de inicialização não existe mais.' }
if (-not (Test-Path -LiteralPath $approvalPath)) { New-Item -Path $approvalPath -Force | Out-Null }
$state = [byte[]]@(${enabled ? '2' : '3'}, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
New-ItemProperty -LiteralPath $approvalPath -Name $name -PropertyType Binary -Value $state -Force | Out-Null
`;
  return await runPowerShellScript(script);
});

ipcMain.handle('get-apps', async () => {
  const script = [
    '$storeApps = foreach ($p in (Get-AppxPackage -AllUsers -ErrorAction SilentlyContinue | Where-Object { $_.IsFramework -eq $false -and $_.NonRemovable -eq $false })) {',
    '[PSCustomObject]@{',
    '  Name=[string]$p.Name',
    '  Publisher=[string]$p.Publisher',
    '  Version=[string]$p.Version',
    '  Kind="store"',
    '  PackageFullName=[string]$p.PackageFullName',
    '  RemoveCommand=("powershell.exe -NoProfile -Command " + [char]34 + "Remove-AppxPackage -Package " + [char]39 + [string]$p.PackageFullName + [char]39 + " -ErrorAction Stop" + [char]34)',
    '}',
    '}',
    '$roots = @("HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*", "HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*", "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*")',
    '$desktopApps = foreach ($item in (Get-ItemProperty $roots -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and $_.SystemComponent -ne 1 })) {',
    '$remove = if ($item.QuietUninstallString) { $item.QuietUninstallString } elseif ($item.UninstallString) { $item.UninstallString } else { $null }',
    'if ($remove) {',
    '[PSCustomObject]@{',
    '  Name=[string]$item.DisplayName',
    '  Publisher=[string]$item.Publisher',
    '  Version=[string]$item.DisplayVersion',
    '  Kind="desktop"',
    '  PackageFullName=[string]$item.PSChildName',
    '  RemoveCommand=[string]$remove',
    '}',
    '}',
    '}',
    '$combined = @($storeApps) + @($desktopApps)',
    '$combined = $combined | Sort-Object Kind,Name -Unique',
    '$combined | ConvertTo-Json -Compress -Depth 4'
  ].join('\n');
  const res = await runPowerShellScript(script);
  try {
    const data = JSON.parse(res.stdout || '[]');
    const apps = Array.isArray(data) ? data : [data];
    allowedUninstallCommands.clear();
    for (const item of apps) {
      if (typeof item?.RemoveCommand === 'string' && item.RemoveCommand.trim()) {
        allowedUninstallCommands.add(item.RemoveCommand.trim());
      }
    }
    return apps;
  } catch { return []; }
});

function isValidScheduledTaskPath(taskPath) {
  return typeof taskPath === 'string' &&
    taskPath.length > 1 &&
    taskPath.length <= 512 &&
    taskPath.startsWith('\\') &&
    !/[\u0000-\u001f]/.test(taskPath) &&
    taskPath.split('\\').filter(Boolean).length >= 2;
}

ipcMain.handle('get-scheduled-task-status', async (event, taskPaths) => {
  if (!Array.isArray(taskPaths) || taskPaths.length < 1 || taskPaths.length > 250 ||
    taskPaths.some(taskPath => !isValidScheduledTaskPath(taskPath))) {
    return { ok: false, tasks: [], error: 'A lista de tarefas solicitada é inválida.' };
  }

  const pathsJson = JSON.stringify(taskPaths).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$paths = ConvertFrom-Json -InputObject '${pathsJson}'
$results = foreach ($fullPath in $paths) {
  $separator = $fullPath.LastIndexOf('\\')
  $taskFolder = $fullPath.Substring(0, $separator + 1)
  $taskName = $fullPath.Substring($separator + 1)
  $task = Get-ScheduledTask -TaskName $taskName -TaskPath $taskFolder -ErrorAction SilentlyContinue
  if ($null -eq $task) {
    [PSCustomObject]@{ path = $fullPath; exists = $false; enabled = $false; state = 'Missing' }
  } else {
    $state = $task.State.ToString()
    [PSCustomObject]@{ path = $fullPath; exists = $true; enabled = ($state -ne 'Disabled'); state = $state }
  }
}
$results | ConvertTo-Json -Compress
`;
  const result = await runPowerShellScript(script);
  if (!result.ok) {
    return { ok: false, tasks: [], error: result.stderr || 'Não foi possível consultar o Agendador de Tarefas.' };
  }

  try {
    const parsed = JSON.parse(result.stdout || '[]');
    return { ok: true, tasks: Array.isArray(parsed) ? parsed : [parsed] };
  } catch (error) {
    console.error('Falha ao interpretar o status das tarefas agendadas:', error);
    return { ok: false, tasks: [], error: 'O Windows retornou dados inválidos para as tarefas agendadas.' };
  }
});

ipcMain.handle('set-scheduled-task', async (event, request) => {
  if (!request || !isValidScheduledTaskPath(request.path) || typeof request.enabled !== 'boolean') {
    return { ok: false, stderr: 'A tarefa ou o estado solicitado é inválido.' };
  }

  const requestJson = JSON.stringify({ path: request.path, enabled: request.enabled }).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$request = ConvertFrom-Json -InputObject '${requestJson}'
$separator = $request.path.LastIndexOf('\\')
$taskFolder = $request.path.Substring(0, $separator + 1)
$taskName = $request.path.Substring($separator + 1)
try {
  $task = Get-ScheduledTask -TaskName $taskName -TaskPath $taskFolder -ErrorAction Stop
  if ($request.enabled) {
    Enable-ScheduledTask -InputObject $task -ErrorAction Stop | Out-Null
  } else {
    Disable-ScheduledTask -InputObject $task -ErrorAction Stop | Out-Null
  }
  Write-Output 'OK'
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;
  const result = await runPowerShellScript(script);
  return { ok: result.ok, stderr: result.stderr || '' };
});
