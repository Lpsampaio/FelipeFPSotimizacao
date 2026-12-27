// Handlers de rede: benchmark/alteração de DNS (com backup), hosts e ping.
const { ipcMain } = require('electron');
const fs = require('fs');
const dns = require('dns');
const { runPowerShellScript, readAppState, writeAppState } = require('./ipc-context');

function isValidDnsIPv4Address(value) {
  return typeof value === 'string' &&
    /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(value);
}

function isValidNetworkInterfaceIndex(value) {
  return Number.isSafeInteger(value) && value > 0;
}

ipcMain.handle('ping-dns', async (event, ip) => {
  if (!isValidDnsIPv4Address(ip)) {
    return { ok: false, ms: null, error: 'Endereço IPv4 inválido.' };
  }

  const resolver = new dns.Resolver({ timeout: 1200, tries: 1 });
  resolver.setServers([ip]);
  const startedAt = process.hrtime.bigint();
  return new Promise(resolve => {
    resolver.resolve4('example.com', (error, addresses) => {
      if (error) {
        resolve({ ok: false, ms: null, error: error.code || 'DNS_QUERY_FAILED' });
        return;
      }
      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      resolve({
        ok: true,
        ms: Math.round(elapsedMs * 10) / 10,
        answers: Array.isArray(addresses) ? addresses.length : 0
      });
    });
  });
});

ipcMain.handle('get-network-info', async () => {
  const script = `
$ErrorActionPreference = 'Stop'
try {
  $routes = @(Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric, InterfaceMetric)
  $adapter = $null
  if ($routes.Count -gt 0) {
    $adapter = Get-NetAdapter -InterfaceIndex $routes[0].InterfaceIndex -ErrorAction SilentlyContinue
  }
  if ($null -eq $adapter -or $adapter.Status.ToString() -ne 'Up') {
    $adapter = Get-NetAdapter -ErrorAction Stop | Where-Object { $_.Status.ToString() -eq 'Up' } | Select-Object -First 1
  }
  if ($null -eq $adapter) {
    [PSCustomObject]@{ ok = $false; error = 'Nenhum adaptador de rede ativo foi encontrado.'; name = ''; interfaceIndex = $null; dns = @(); gateway = @(); localIp = '' } | ConvertTo-Json -Compress
    exit 0
  }
  $dnsConfig = Get-DnsClientServerAddress -InterfaceIndex $adapter.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue
  $dnsServers = @()
  if ($dnsConfig) { $dnsServers = @($dnsConfig.ServerAddresses) }
  $gateways = @(Get-NetRoute -InterfaceIndex $adapter.ifIndex -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -ExpandProperty NextHop -Unique)
  $localIp = Get-NetIPAddress -InterfaceIndex $adapter.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress
  [PSCustomObject]@{
    ok = $true
    name = $adapter.Name
    description = $adapter.InterfaceDescription
    status = $adapter.Status.ToString()
    interfaceIndex = [int]$adapter.ifIndex
    dns = $dnsServers
    gateway = $gateways
    localIp = $localIp
  } | ConvertTo-Json -Compress
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;
  const result = await runPowerShellScript(script);
  if (!result.ok) {
    return { ok: false, error: result.stderr || 'Não foi possível consultar a conexão de rede.' };
  }
  try {
    const info = JSON.parse(result.stdout || '{}');
    if (info && info.ok === true && isValidNetworkInterfaceIndex(info.interfaceIndex)) return info;
    return {
      ok: false,
      error: info?.error || 'O Windows não retornou um adaptador de rede válido.'
    };
  } catch (error) {
    console.error('Falha ao interpretar os dados de rede:', error);
    return { ok: false, error: 'O Windows retornou dados de rede inválidos.' };
  }
});

ipcMain.handle('save-dns-backup', async (event, backup) => {
  if (!backup || typeof backup.adapterName !== 'string' || !backup.adapterName.trim() ||
    !isValidNetworkInterfaceIndex(backup.interfaceIndex) || !Array.isArray(backup.dns) ||
    backup.dns.some(address => !isValidDnsIPv4Address(address))) {
    return { ok: false, error: 'Os dados do backup DNS são inválidos.' };
  }
  const state = readAppState();
  state.networkDnsBackup = {
    adapterName: backup.adapterName,
    interfaceIndex: backup.interfaceIndex,
    dns: backup.dns,
    savedAt: typeof backup.savedAt === 'string' ? backup.savedAt : new Date().toISOString()
  };
  writeAppState(state);
  return { ok: true, backup: state.networkDnsBackup };
});

ipcMain.handle('get-dns-backup', () => readAppState().networkDnsBackup || null);

ipcMain.handle('set-network-dns', async (event, request) => {
  if (!request || !isValidNetworkInterfaceIndex(request.interfaceIndex) ||
    typeof request.adapterName !== 'string' || !request.adapterName.trim() ||
    !Array.isArray(request.servers) || request.servers.length < 1 || request.servers.length > 2 ||
    request.servers.some(address => !isValidDnsIPv4Address(address))) {
    return { ok: false, error: 'O adaptador ou os endereços DNS são inválidos.' };
  }
  const requestJson = JSON.stringify(request).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$request = ConvertFrom-Json -InputObject '${requestJson}'
try {
  $adapter = Get-NetAdapter -InterfaceIndex ([int]$request.interfaceIndex) -ErrorAction Stop
  if ($adapter.Name -ne $request.adapterName -or $adapter.Status.ToString() -ne 'Up') {
    throw 'O adaptador selecionado mudou ou não está ativo.'
  }
  Set-DnsClientServerAddress -InterfaceIndex ([int]$request.interfaceIndex) -ServerAddresses ([string[]]$request.servers) -ErrorAction Stop
  Write-Output 'OK'
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;
  const result = await runPowerShellScript(script);
  return { ok: result.ok, error: result.stderr || '' };
});

ipcMain.handle('restore-network-dns', async (event, request) => {
  if (!request || !isValidNetworkInterfaceIndex(request.interfaceIndex) ||
    typeof request.adapterName !== 'string' || !request.adapterName.trim() ||
    !Array.isArray(request.servers) || request.servers.length > 2 ||
    request.servers.some(address => !isValidDnsIPv4Address(address))) {
    return { ok: false, error: 'Os dados salvos para restaurar o DNS são inválidos.' };
  }
  const requestJson = JSON.stringify(request).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$request = ConvertFrom-Json -InputObject '${requestJson}'
try {
  $adapter = Get-NetAdapter -InterfaceIndex ([int]$request.interfaceIndex) -ErrorAction Stop
  if ($adapter.Name -ne $request.adapterName) {
    throw 'O adaptador salvo não corresponde ao adaptador atual.'
  }
  if ($request.servers.Count -gt 0) {
    Set-DnsClientServerAddress -InterfaceIndex ([int]$request.interfaceIndex) -ServerAddresses ([string[]]$request.servers) -ErrorAction Stop
  } else {
    Set-DnsClientServerAddress -InterfaceIndex ([int]$request.interfaceIndex) -ResetServerAddresses -ErrorAction Stop
  }
  Write-Output 'OK'
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;
  const result = await runPowerShellScript(script);
  return { ok: result.ok, error: result.stderr || '' };
});

ipcMain.handle('read-hosts', async () => {
  try { return fs.readFileSync('C:\\Windows\\System32\\drivers\\etc\\hosts', 'utf8'); } catch { return ''; }
});

ipcMain.handle('save-hosts', async (event, content) => {
  if (typeof content !== 'string' || content.includes('\0') || content.length > 1024 * 1024) {
    return { ok: false, error: 'Conteúdo inválido para o arquivo hosts.' };
  }
  const hostsPath = 'C:\\Windows\\System32\\drivers\\etc\\hosts';
  const backupPath = hostsPath + '.felipefps.bak';
  try {
    if (fs.existsSync(hostsPath) && !fs.existsSync(backupPath)) {
      fs.copyFileSync(hostsPath, backupPath);
    }
    fs.writeFileSync(hostsPath, content, 'utf8');
    return { ok: true };
  } catch {
    return { ok: false };
  }
});
