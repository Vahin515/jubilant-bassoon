$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dist = Join-Path $root "dist"
$stage = Join-Path $dist "package-build"
$nativeSource = Join-Path $root "native\FrameForge.cs"
$installerSource = Join-Path $root "native\FrameForgeSetup.cs"
$iconGenerator = Join-Path $root "tools\generate-app-icon.ps1"
$appIcon = Join-Path $root "app-icon.ico"
$cscCandidates = @(
  "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe",
  "C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe"
)

function Get-CompilerPath {
  foreach ($candidate in $cscCandidates) {
    if (Test-Path $candidate) {
      return $candidate
    }
  }

  throw "C# compiler was not found."
}

function Find-WebView2Assembly {
  param([string]$Name)

  $preferred = @(
    (Join-Path ${env:ProgramFiles} "CyberGhost 8\$Name"),
    (Join-Path ${env:ProgramFiles(x86)} "CyberGhost 8\$Name")
  )

  foreach ($candidate in $preferred) {
    if ($candidate -and (Test-Path $candidate)) {
      return $candidate
    }
  }

  $searchRoots = @(${env:ProgramFiles}, ${env:ProgramFiles(x86)}) | Where-Object { $_ -and (Test-Path $_) }
  foreach ($searchRoot in $searchRoots) {
    $match = Get-ChildItem -Path $searchRoot -Recurse -Filter $Name -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($match) {
      return $match.FullName
    }
  }

  throw "Could not find $Name on this machine."
}

function Find-WebView2Loader {
  $preferred = @(
    (Join-Path ${env:ProgramFiles} "CyberGhost 8\Frameworks\WebView2\x64\WebView2Loader.dll"),
    (Join-Path ${env:ProgramFiles} "CyberGhost 8\runtimes\win-x64\native\WebView2Loader.dll"),
    (Join-Path ${env:ProgramFiles(x86)} "CyberGhost 8\Frameworks\WebView2\x64\WebView2Loader.dll"),
    (Join-Path ${env:ProgramFiles(x86)} "CyberGhost 8\runtimes\win-x64\native\WebView2Loader.dll")
  )

  foreach ($candidate in $preferred) {
    if ($candidate -and (Test-Path $candidate)) {
      return $candidate
    }
  }

  $searchRoots = @(${env:ProgramFiles}, ${env:ProgramFiles(x86)}) | Where-Object { $_ -and (Test-Path $_) }
  foreach ($searchRoot in $searchRoots) {
    $match = Get-ChildItem -Path $searchRoot -Recurse -Filter "WebView2Loader.dll" -ErrorAction SilentlyContinue |
      Where-Object { $_.FullName -match '\\(x64|win-x64)\\' } |
      Select-Object -First 1
    if ($match) {
      return $match.FullName
    }
  }

  throw "Could not find WebView2Loader.dll on this machine."
}

Write-Host "Preparing FrameForge build..."

& $iconGenerator -OutputIco $appIcon -OutputPng (Join-Path $root "app-icon.png")

New-Item -ItemType Directory -Path $dist -Force | Out-Null
New-Item -ItemType Directory -Path $stage -Force | Out-Null
Get-ChildItem -Path $stage -Force | Remove-Item -Force -Recurse

$compiler = Get-CompilerPath
$webViewCore = Find-WebView2Assembly -Name "Microsoft.Web.WebView2.Core.dll"
$webViewWinForms = Find-WebView2Assembly -Name "Microsoft.Web.WebView2.WinForms.dll"
$webViewLoader = Find-WebView2Loader
$outputExe = Join-Path $stage "FrameForge.exe"
$setupExe = Join-Path $dist "FrameForgeSetup.exe"

$appBuildArgs = @(
  "/target:winexe",
  "/platform:x64",
  "/nologo",
  "/optimize+",
  "/out:$outputExe",
  "/win32icon:$appIcon",
  "/reference:System.dll",
  "/reference:System.Core.dll",
  "/reference:System.Drawing.dll",
  "/reference:System.Windows.Forms.dll",
  "/reference:$webViewCore",
  "/reference:$webViewWinForms",
  $nativeSource
)

& $compiler $appBuildArgs

if ($LASTEXITCODE -ne 0) {
  throw "Compilation failed."
}

$staticFiles = @(
  "index.html",
  "styles.css",
  "app.js",
  "manifest.webmanifest",
  "service-worker.js",
  "icon.svg",
  "app-icon.ico",
  "app-icon.png"
)

foreach ($file in $staticFiles) {
  Copy-Item (Join-Path $root $file) (Join-Path $stage $file) -Force
}

Copy-Item $webViewCore (Join-Path $stage "Microsoft.Web.WebView2.Core.dll") -Force
Copy-Item $webViewWinForms (Join-Path $stage "Microsoft.Web.WebView2.WinForms.dll") -Force
Copy-Item $webViewLoader (Join-Path $stage "WebView2Loader.dll") -Force

Write-Host "Running smoke test..."
$appSmoke = Start-Process -FilePath $outputExe -ArgumentList "--smoke-test" -Wait -PassThru
if ($appSmoke.ExitCode -ne 0) {
  throw "Smoke test failed."
}

Write-Host "Compiling installer..."
$installerBuildArgs = @(
  "/target:winexe",
  "/platform:x64",
  "/nologo",
  "/optimize+",
  "/out:$setupExe",
  "/win32icon:$appIcon",
  "/reference:System.dll",
  "/reference:System.Core.dll",
  "/reference:System.Windows.Forms.dll",
  $installerSource,
  "/resource:$outputExe,Package.FrameForge.exe",
  "/resource:$(Join-Path $stage 'Microsoft.Web.WebView2.Core.dll'),Package.Microsoft.Web.WebView2.Core.dll",
  "/resource:$(Join-Path $stage 'Microsoft.Web.WebView2.WinForms.dll'),Package.Microsoft.Web.WebView2.WinForms.dll",
  "/resource:$(Join-Path $stage 'WebView2Loader.dll'),Package.WebView2Loader.dll",
  "/resource:$(Join-Path $stage 'index.html'),Package.index.html",
  "/resource:$(Join-Path $stage 'styles.css'),Package.styles.css",
  "/resource:$(Join-Path $stage 'app.js'),Package.app.js",
  "/resource:$(Join-Path $stage 'manifest.webmanifest'),Package.manifest.webmanifest",
  "/resource:$(Join-Path $stage 'service-worker.js'),Package.service-worker.js",
  "/resource:$(Join-Path $stage 'icon.svg'),Package.icon.svg",
  "/resource:$(Join-Path $stage 'app-icon.ico'),Package.app-icon.ico",
  "/resource:$(Join-Path $stage 'app-icon.png'),Package.app-icon.png"
)

& $compiler $installerBuildArgs

if ($LASTEXITCODE -ne 0) {
  throw "Installer compilation failed."
}

$installerSmoke = Start-Process -FilePath $setupExe -ArgumentList "--self-test" -Wait -PassThru
if ($installerSmoke.ExitCode -ne 0) {
  throw "Installer self-test failed."
}

Write-Host "Build complete:"
Write-Host "  App:   $outputExe"
Write-Host "  Setup: $setupExe"
