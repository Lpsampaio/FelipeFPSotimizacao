// Handlers de jogos: processos em execução, status ao vivo e
// descoberta/lançamento de jogos instalados (Steam/Epic/GOG/Riot/Ubisoft).
const { ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { runCmd, runPowerShellScript } = require('./ipc-context');

ipcMain.handle('get-running-procs', async () => {
  const res = await runCmd('tasklist /FO CSV /NH');
  const names = [];
  for (const line of (res.stdout || '').split(/\r?\n/)) {
    const m = line.match(/^"([^"]+)"/);
    if (m) names.push(m[1].replace(/\.exe$/i, ''));
  }
  return Array.from(new Set(names));
});

ipcMain.handle('get-live-game-status', async (event, tracked) => {
  const res = await runCmd('powershell -NoProfile -Command "$p=Get-CimInstance Win32_Process | Where-Object {$_.ExecutablePath}; $p | Select-Object Name,ProcessId,ExecutablePath | ConvertTo-Json -Compress"');
  let processes = [];
  try {
    const parsed = JSON.parse(res.stdout || '[]');
    processes = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return { detected: null, processes: [] };
  }

  const names = Array.isArray(tracked) ? tracked : [];
  const knownGames = {
    'PUBG: BATTLEGROUNDS': ['TslGame'],
    'Counter-Strike 2': ['cs2'],
    'VALORANT': ['VALORANT-Win64-Shipping'],
    'Fortnite': ['FortniteClient-Win64-Shipping']
  };
  for (const [gameName, executables] of Object.entries(knownGames)) {
    for (const executable of executables) {
      const hit = processes.find(p =>
        (p.Name || '').replace(/\.exe$/i, '').toLowerCase() === executable.toLowerCase()
      );
      if (hit) return { detected: gameName, executable: executable, processId: hit.ProcessId, processes };
    }
  }

  for (const name of names) {
    const clean = String(name).replace(/\.exe$/i, '').trim();
    const hit = processes.find(p =>
      (p.Name || '').replace(/\.exe$/i, '').toLowerCase() === clean.toLowerCase()
    );
    if (hit) return { detected: clean, executable: clean, processId: hit.ProcessId, processes };
  }
  return { detected: null, processes };
});

ipcMain.handle('get-installed-games', async () => {
  const games = [];
  const seen = new Set();
  const addGame = (name, store, executable = '', installLocation = '') => {
    const cleanName = (name || '').trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!seen.has(key)) {
      seen.add(key);
      games.push({ name: cleanName, store, executable, installLocation });
    }
  };

  const steamRoots = [
    'C:\\Program Files (x86)\\Steam',
    'C:\\Program Files\\Steam',
    path.join(process.env.LOCALAPPDATA || '', 'Steam'),
    'F:\\Steam'
  ];
  const steamReg = await runCmd('powershell -NoProfile -Command "$out=@(); @(\'HKCU:\\SOFTWARE\\Valve\\Steam\',\'HKLM:\\SOFTWARE\\WOW6432Node\\Valve\\Steam\',\'HKLM:\\SOFTWARE\\Valve\\Steam\') | ForEach-Object { if(Test-Path $_){ $p=Get-ItemProperty $_ -ErrorAction SilentlyContinue; if($p.SteamPath){$out += $p.SteamPath}; if($p.InstallPath){$out += $p.InstallPath} } }; $out | Select-Object -Unique | ConvertTo-Json -Compress"');
  try {
    const parsed = JSON.parse(steamReg.stdout || '[]');
    for (const root of (Array.isArray(parsed) ? parsed : [parsed])) if (root) steamRoots.push(root);
  } catch {}

  for (const steamRoot of Array.from(new Set(steamRoots))) {
    if (!steamRoot || !fs.existsSync(steamRoot)) continue;
    const libraries = [steamRoot];
    const libraryFile = path.join(steamRoot, 'config', 'libraryfolders.vdf');
    if (fs.existsSync(libraryFile)) {
      try {
        const text = fs.readFileSync(libraryFile, 'utf8');
        for (const match of text.matchAll(/"path"\s+"([^"]+)"/gi)) {
          if (match[1]) libraries.push(match[1].replace(/\\\\/g, '\\'));
        }
      } catch {}
    }
    for (const library of Array.from(new Set(libraries))) {
      const manifestDir = path.join(library, 'steamapps');
      if (!fs.existsSync(manifestDir)) continue;
      try {
        for (const file of fs.readdirSync(manifestDir)) {
          if (!/^appmanifest_\d+\.acf$/i.test(file)) continue;
          const text = fs.readFileSync(path.join(manifestDir, file), 'utf8');
          const name = text.match(/"name"\s+"([^"]+)"/i)?.[1];
          const appId = text.match(/"appid"\s+"([^"]+)"/i)?.[1];
          if (name && !/redistribut|dedicated server|software development kit|common redistribut/i.test(name)) {
            addGame(name, 'Steam', appId ? 'steam://rungameid/' + appId : '', manifestDir);
          }
        }
      } catch {}
    }
  }

  const epicManifest = path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  if (fs.existsSync(epicManifest)) {
    try {
      for (const file of fs.readdirSync(epicManifest)) {
        if (!file.toLowerCase().endsWith('.item')) continue;
        try {
          const manifest = JSON.parse(fs.readFileSync(path.join(epicManifest, file), 'utf8'));
          if (manifest.DisplayName) {
            const executable = manifest.InstallLocation && manifest.LaunchExecutable
              ? path.join(manifest.InstallLocation, manifest.LaunchExecutable)
              : '';
            addGame(manifest.DisplayName, 'Epic', executable, manifest.InstallLocation || '');
          }
        } catch {}
      }
    } catch {}
  }

  const gogRes = await runCmd('powershell -NoProfile -Command "@(\'HKLM:\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\',\'HKLM:\\SOFTWARE\\GOG.com\\Games\') | Where-Object { Test-Path $_ } | ForEach-Object { Get-ChildItem $_ -ErrorAction SilentlyContinue | ForEach-Object { $p=Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue; [PSCustomObject]@{name=if($p.gamename){$p.gamename}else{$_.PSChildName};executable=$p.PATH;location=$p.Path} } } | ConvertTo-Json -Compress"');
  try {
    const parsed = JSON.parse(gogRes.stdout || '[]');
    for (const g of (Array.isArray(parsed) ? parsed : [parsed])) addGame(g.name, 'GOG', g.executable || '', g.location || '');
  } catch {}

  const riotInstalls = path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'Riot Games', 'RiotClientInstalls.json');
  if (fs.existsSync(riotInstalls)) {
    try {
      const riot = JSON.parse(fs.readFileSync(riotInstalls, 'utf8'));
      const assoc = riot?.associated_client && typeof riot.associated_client === 'object' ? riot.associated_client : {};
      for (const [installDir, clientExe] of Object.entries(assoc)) {
        const cleanDir = String(installDir || '').replace(/[\\/]+$/, '');
        const gameName = path.basename(cleanDir);
        if (gameName) addGame(gameName, 'Riot', typeof clientExe === 'string' ? clientExe : '', cleanDir);
      }
    } catch {}
  }

  const ubisoftRes = await runPowerShellScript(`
$roots = @('HKLM:\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs', 'HKLM:\\SOFTWARE\\Ubisoft\\Launcher\\Installs')
$items = foreach ($root in $roots) {
  if (Test-Path $root) {
    Get-ChildItem $root -ErrorAction SilentlyContinue | ForEach-Object {
      $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue
      if ($p.InstallDir) {
        [PSCustomObject]@{ name = Split-Path ($p.InstallDir.TrimEnd('\\','/')) -Leaf; location = $p.InstallDir }
      }
    }
  }
}
$items | ConvertTo-Json -Compress
`);
  if (ubisoftRes.ok && ubisoftRes.stdout) {
    try {
      const parsed = JSON.parse(ubisoftRes.stdout);
      for (const u of (Array.isArray(parsed) ? parsed : [parsed])) addGame(u.name, 'Ubisoft', '', u.location || '');
    } catch {}
  }

  return games.sort((a, b) => a.store.localeCompare(b.store) || a.name.localeCompare(b.name));
});

ipcMain.handle('launch-installed-game', async (event, game) => {
  if (!game) return { ok: false };
  if (typeof game.executable === 'string' && game.executable.trim()) {
    if (/^steam:\/\/rungameid\/\d+$/i.test(game.executable.trim())) {
      const match = game.executable.trim().match(/rungameid\/(\d+)/i);
      if (!match) return { ok: false };

      const steamRoots = [
        'C:\\Program Files (x86)\\Steam',
        'C:\\Program Files\\Steam',
        path.join(process.env.LOCALAPPDATA || '', 'Steam'),
        'F:\\Steam'
      ];
      const steamReg = await runCmd('powershell -NoProfile -Command "@(\'HKCU:\\SOFTWARE\\Valve\\Steam\',\'HKLM:\\SOFTWARE\\WOW6432Node\\Valve\\Steam\',\'HKLM:\\SOFTWARE\\Valve\\Steam\') | ForEach-Object { if(Test-Path $_){ $p=Get-ItemProperty $_ -ErrorAction SilentlyContinue; if($p.SteamPath){$p.SteamPath}; if($p.InstallPath){$p.InstallPath} } } | Select-Object -Unique | ConvertTo-Json -Compress"');
      try {
        const parsed = JSON.parse(steamReg.stdout || '[]');
        for (const root of (Array.isArray(parsed) ? parsed : [parsed])) if (root) steamRoots.push(root);
      } catch {}

      for (const root of Array.from(new Set(steamRoots))) {
        const steamExe = path.join(root, 'Steam.exe');
        if (fs.existsSync(steamExe)) {
          const child = spawn(steamExe, ['-applaunch', match[1]], {
            detached: true,
            windowsHide: false,
            stdio: 'ignore'
          });
          child.unref();
          return { ok: true };
        }
      }
      return { ok: false };
    }
    const exeExt = path.extname(game.executable).toLowerCase();
    if (['.exe', '.lnk', '.url'].includes(exeExt) && fs.existsSync(game.executable)) {
      const result = await shell.openPath(game.executable);
      return { ok: !result };
    }
  }
  if (typeof game.installLocation === 'string' && game.installLocation && fs.existsSync(game.installLocation)) {
    await shell.openPath(game.installLocation);
    return { ok: true };
  }
  return { ok: false };
});
