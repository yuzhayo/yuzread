# Build the Library's UI-thread addon against the public, ABI-stable Node-API.
# Only the .node file and its build stamp belong in electron-built/ (also copied by portable).
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot)
$out = Join-Path $root 'electron-built/library'
$source = Join-Path $PSScriptRoot 'LibraryColorPickerFrame.cpp'
$addon = Join-Path $out 'LibraryColorPickerFrame.node'
$stamp = "$addon.sha256"
$fingerprint = (Get-FileHash -LiteralPath $source).Hash + (Get-FileHash -LiteralPath $PSCommandPath).Hash
if ((Test-Path -LiteralPath $addon) -and (Test-Path -LiteralPath $stamp) -and (Get-Content -LiteralPath $stamp -Raw).Trim() -eq $fingerprint) { exit 0 }

$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
if (!(Test-Path -LiteralPath $vswhere)) { throw 'Install the Visual C++ x64 build tools and Windows SDK to build the Library picker.' }
$vs = & $vswhere -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (!$vs) { throw 'The Library picker build requires the Visual C++ x64 build tools and Windows SDK.' }
$node = Split-Path (Get-Command node).Source
$candidates = @($env:YUZREAD_NODE_INCLUDE, (Join-Path $node 'include/node'))
if ($env:npm_config_nodedir) { $candidates += Join-Path $env:npm_config_nodedir 'include/node' }
$cache = Join-Path $env:LOCALAPPDATA 'node-gyp/Cache'
if (Test-Path -LiteralPath $cache) { $candidates += Get-ChildItem -LiteralPath $cache -Directory | Sort-Object Name -Descending | ForEach-Object { Join-Path $_.FullName 'include/node' } }
$headers = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath (Join-Path $_ 'node_api.h')) } | Select-Object -First 1
if (!$headers) { throw 'Set YUZREAD_NODE_INCLUDE to the Node SDK include/node directory containing node_api.h.' }
$gyp = if ($env:npm_config_node_gyp) { Split-Path (Split-Path $env:npm_config_node_gyp) } else { Join-Path $node 'node_modules/npm/node_modules/node-gyp' }
$hook = Join-Path $gyp 'src/win_delay_load_hook.cc'
if (!(Test-Path -LiteralPath $hook)) { throw 'Cannot find npm node-gyp Windows delay-load hook.' }

$tempRoot = Join-Path $root '.agents-temp'
$job = New-Item -ItemType Directory -Path (Join-Path $tempRoot ('picker-build-' + [guid]::NewGuid().ToString('N')))
try {
    $env:TEMP = $job.FullName; $env:TMP = $job.FullName
    $env:PICKER_VC = Join-Path $vs 'VC/Auxiliary/Build/vcvars64.bat'
    $env:PICKER_INCLUDE = $headers; $env:PICKER_HOOK = $hook; $env:PICKER_SOURCE = $source
    # Import only documented Node-API functions exported by the running branded Electron EXE.
    @('LIBRARY node.exe','EXPORTS','napi_create_function','napi_get_boolean','napi_get_buffer_info','napi_get_cb_info','napi_is_buffer') | Set-Content -Encoding ascii -LiteralPath (Join-Path $job 'node.def')
    @'
@echo off
call "%PICKER_VC%" >nul
if errorlevel 1 exit /b 1
lib /nologo /machine:x64 /def:node.def /out:node.lib
if errorlevel 1 exit /b 1
cl /nologo /std:c++17 /EHsc /MT /O2 /LD /DNAPI_VERSION=8 /DHOST_BINARY=\"node.exe\" /I"%PICKER_INCLUDE%" "%PICKER_SOURCE%" "%PICKER_HOOK%" /link /out:picker.node /DELAYLOAD:node.exe node.lib delayimp.lib user32.lib gdi32.lib comctl32.lib
'@ | Set-Content -Encoding ascii -LiteralPath (Join-Path $job 'build.cmd')
    Push-Location $job.FullName
    try { & cmd.exe /d /c build.cmd; if ($LASTEXITCODE -ne 0) { throw 'Library color picker compilation failed.' } } finally { Pop-Location }
    [IO.Directory]::CreateDirectory($out) | Out-Null
    [IO.File]::Move((Join-Path $job 'picker.node'), $addon, $true)
    Set-Content -Encoding ascii -LiteralPath $stamp -Value $fingerprint
} finally {
    Remove-Item -LiteralPath $job.FullName -Recurse -Force
    if (@(Get-ChildItem -LiteralPath $tempRoot -Force).Count -eq 0) { [IO.Directory]::Delete($tempRoot,$false) }
}
