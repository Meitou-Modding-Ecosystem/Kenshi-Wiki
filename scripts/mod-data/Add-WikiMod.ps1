<#
.SYNOPSIS
Adds a Steam Workshop mod to the wiki's data viewer and opens a pull request into beta with its data, pictures and a draft page.

.DESCRIPTION
Runs every step of docs/fcs-viewer.md "Adding a mod from the Workshop":
  1. Looks the item up on Steam and refuses anything that is not a Kenshi (app 233860) item.
  2. Downloads it, and the mods it is built on, with an anonymous SteamCMD of its own (never the one that holds a Workshop login).
  3. Makes a Kenshi install of links in the work folder: the game's own folders, an empty mods folder and the downloaded items as its Workshop.
     The real game, its mods folder and its mods.cfg are never changed.
  4. Builds the exporter (scripts/fcs-export) and draws the mod's pictures.
  5. On a new branch from origin/beta: lists the mod (scripts/mod-data/register.mjs), runs build.mjs, pictures.mjs and build.mjs again, drafts its page
     and runs the mod tests.
  6. Commits, pushes and opens a pull request into beta, left open: the page's opening says only who made the mod, so write what it does first.
A code mod (-Code) gets a page and no data: nothing is downloaded or drawn.
Runs in Windows PowerShell 5.1 and in PowerShell 7.

.EXAMPLE
.\scripts\mod-data\Add-WikiMod.ps1 3847710413

.EXAMPLE
.\scripts\mod-data\Add-WikiMod.ps1 3837593428 -Id kuo -Short KUO -Under 3821084182, 2142406806, 2294357535

.EXAMPLE
.\scripts\mod-data\Add-WikiMod.ps1 3853017634 -Code -Name "PZA's Supply Lines"
#>
[CmdletBinding()]
param(
    # The mod's Steam Workshop item ID, or its Workshop address.
    [Parameter(Mandatory = $true, Position = 0)][string]$WorkshopId,
    # The mod's ID in the viewer's addresses (?mod=<id>): lower case. Default: from its name.
    [string]$Id,
    # The mod's name on the wiki. Default: its Workshop title.
    [string]$Name,
    # A short name for labels such as "New in <short>". Default: the name.
    [string]$Short,
    # Who made it. Default: the author its .mod file names.
    [string]$Author,
    # The page address under /mods/. Default: from its name.
    [string]$Slug,
    # The Workshop items it is built on, in load order. They are loaded before it and what it changes in them shows as a change.
    [string[]]$Under = @(),
    # For a large mod: show only this many of its own entries in each table of its page, and only those in the viewer.
    [int]$Sample = 0,
    # Which .mod file of the item, when it has several.
    [string]$ModFile,
    # A code mod: a page and no viewer data.
    [switch]$Code,
    # The Kenshi install. Default: KENSHI_PATH, else Steam's default folder.
    [string]$KenshiPath,
    # A MeitouClient checkout, which the exporter builds against. Default: MeitouClient beside this repository.
    [string]$MeitouEngine,
    # Where downloads, links, the exporter and its pictures go. Default: %LOCALAPPDATA%\KenshiWikiMods.
    [string]$WorkDir,
    # The branch the new branch starts from, and the pull request's base.
    [string]$Base = 'beta',
    # Make the branch and commit, but don't push or open a pull request.
    [switch]$NoPullRequest,
    # Download, link and draw only: change nothing in the repository.
    [switch]$ExportOnly
)

Set-StrictMode -Version 2
$ErrorActionPreference = 'Stop'
$AppId = '233860'

function Write-Step([string]$Text) { Write-Host ('==> ' + $Text) -ForegroundColor Cyan }

function Invoke-Native {
    # Runs a program, logs its output to $Log when given, and stops on a non-zero exit code.
    param([string]$File, [string[]]$Arguments, [string]$Log)
    # Windows PowerShell turns a program's error output into errors, which 'Stop' would end the script on.
    $ErrorActionPreference = 'Continue'
    if ($Log) {
        & $File @Arguments *>&1 | Out-File -FilePath $Log -Encoding utf8 -Append
    } else {
        & $File @Arguments
    }
    if ($LASTEXITCODE -ne 0) {
        $where = ''
        if ($Log) { $where = ' See ' + $Log + '.' }
        throw ((Split-Path -Leaf $File) + ' ' + ($Arguments -join ' ') + ' failed with exit code ' + $LASTEXITCODE + '.' + $where)
    }
}

function Write-Utf8([string]$Path, [string]$Text) {
    # Without a byte order mark, which JSON.parse refuses and Windows PowerShell's -Encoding UTF8 would add.
    [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding $false))
}

function Get-ItemId([string]$Text) {
    if ($Text -match '^\d+$') { return $Text }
    if ($Text -match '[?&]id=(\d+)') { return $Matches[1] }
    throw ('Not a Workshop item ID or address: ' + $Text)
}

function Get-WorkshopDetails([string[]]$Ids) {
    # Steam's public item details (no key): https://partner.steamgames.com/doc/webapi/ISteamRemoteStorage#GetPublishedFileDetails
    $body = @{ itemcount = $Ids.Count }
    for ($i = 0; $i -lt $Ids.Count; $i++) { $body['publishedfileids[' + $i + ']'] = $Ids[$i] }
    $answer = Invoke-RestMethod -Method Post -Uri 'https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/' -Body $body -TimeoutSec 60
    foreach ($item in $answer.response.publishedfiledetails) {
        if ($item.result -ne 1) { throw ('Steam has no public Workshop item ' + $item.publishedfileid + ' (result ' + $item.result + ').') }
        if ([string]$item.consumer_app_id -ne $AppId) { throw ('Workshop item ' + $item.publishedfileid + ' (' + $item.title + ') is not a Kenshi item.') }
        $item
    }
}

function Get-ModAuthor([string]$File) {
    # A .mod's header (MeitouClient docs/formats/fcs-mod.md): type 16 is version, author, description, dependencies, references; type 17 has its
    # header's length first, then the same.
    $reader = New-Object IO.BinaryReader ([IO.File]::OpenRead($File))
    try {
        $type = $reader.ReadInt32()
        if ($type -eq 17) { [void]$reader.ReadInt32() } elseif ($type -ne 16) { return '' }
        [void]$reader.ReadInt32()
        $length = $reader.ReadInt32()
        if ($length -le 0 -or $length -gt 200) { return '' }
        return [Text.Encoding]::GetEncoding(1252).GetString($reader.ReadBytes($length)).Trim()
    } catch { return '' } finally { $reader.Close() }
}

function Get-Slug([string]$Text) {
    # Apostrophes, straight or curly, join the words around them; anything else that is not a letter or digit separates words.
    $slug = ($Text.ToLowerInvariant() -replace ("['" + [char]0x2019 + ']'), '' -replace '[^a-z0-9]+', '-').Trim('-')
    if (-not $slug) { throw ('Cannot make an address from "' + $Text + '": give -Slug and -Id.') }
    return $slug
}

function Get-SteamCmd([string]$Folder) {
    $exe = Join-Path $Folder 'steamcmd.exe'
    if (-not (Test-Path $exe)) {
        Write-Step ('Getting SteamCMD from Valve into ' + $Folder)
        New-Item -ItemType Directory -Force -Path $Folder | Out-Null
        $zip = Join-Path $Folder 'steamcmd.zip'
        Invoke-WebRequest -Uri 'https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip' -OutFile $zip -UseBasicParsing
        Expand-Archive -Path $zip -DestinationPath $Folder -Force
        Remove-Item $zip
    }
    return $exe
}

function Get-WorkshopItem([string]$SteamCmd, [string]$Library, [string]$ItemId, [string]$Log) {
    # The first run of a new SteamCMD only updates SteamCMD itself, so a missing item is asked for once more.
    $folder = Join-Path $Library ('steamapps\workshop\content\' + $AppId + '\' + $ItemId)
    $ErrorActionPreference = 'Continue'
    for ($try = 1; $try -le 2; $try++) {
        & $SteamCmd +force_install_dir $Library +login anonymous +workshop_download_item $AppId $ItemId validate +quit *>&1 | Out-File -FilePath $Log -Encoding utf8 -Append
        if (Test-Path $folder) { return $folder }
    }
    throw ('SteamCMD did not download Workshop item ' + $ItemId + '. See ' + $Log + '.')
}

function Get-ModFiles([string]$Folder, [string]$Pick) {
    $files = @(Get-ChildItem -Path $Folder -Filter '*.mod' -File | Sort-Object Name)
    if ($Pick) {
        $files = @($files | Where-Object { $_.Name -eq $Pick -or $_.BaseName -eq $Pick })
        if (-not $files.Count) { throw ('No ' + $Pick + ' in ' + $Folder) }
    }
    return $files
}

function New-LinkedInstall([string]$Kenshi, [string]$Target) {
    # The game's folders as junctions and its files as hard links (copies when the drive differs), with an empty mods folder of its own: the exporter
    # then sees only the base game and the Workshop items beside it.
    New-Item -ItemType Directory -Force -Path $Target | Out-Null
    New-Item -ItemType Directory -Force -Path (Join-Path $Target 'mods') | Out-Null
    $skip = @('mods', 'save', 'logs', '_screens', 'RE_Kenshi')
    foreach ($entry in Get-ChildItem -LiteralPath $Kenshi -Force) {
        if ($skip -contains $entry.Name) { continue }
        $link = Join-Path $Target $entry.Name
        if (Test-Path -LiteralPath $link) { continue }
        if ($entry.PSIsContainer) {
            New-Item -ItemType Junction -Path $link -Target $entry.FullName | Out-Null
        } else {
            try { New-Item -ItemType HardLink -Path $link -Target $entry.FullName -ErrorAction Stop | Out-Null }
            catch { Copy-Item -LiteralPath $entry.FullName -Destination $link }
        }
    }
}

# --- Where things are --------------------------------------------------------------------------------------------------------------------------

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$WorkshopId = Get-ItemId $WorkshopId
$Under = @($Under | ForEach-Object { Get-ItemId $_ })
if (-not $WorkDir) { $WorkDir = Join-Path $env:LOCALAPPDATA 'KenshiWikiMods' }
if (-not $KenshiPath) { $KenshiPath = $env:KENSHI_PATH }
if (-not $KenshiPath) { $KenshiPath = Join-Path ${env:ProgramFiles(x86)} 'Steam\steamapps\common\Kenshi' }
if (-not (Test-Path (Join-Path $KenshiPath 'data'))) { throw ('No Kenshi install at ' + $KenshiPath + ': give -KenshiPath.') }
if (-not $MeitouEngine) { $MeitouEngine = Join-Path (Split-Path -Parent (git -C $repo rev-parse --path-format=absolute --git-common-dir | Split-Path -Parent)) 'MeitouClient' }
$logs = Join-Path $WorkDir 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'

if (-not $ExportOnly) {
    foreach ($tool in 'git', 'node') { if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw ($tool + ' is not on PATH.') } }
    if (-not $NoPullRequest -and -not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'gh (GitHub CLI) is not on PATH: install it or use -NoPullRequest.' }
    if (git -C $repo status --porcelain) { throw ('The repository at ' + $repo + ' has uncommitted changes: commit or set them aside first.') }
}

# --- 1. Steam ----------------------------------------------------------------------------------------------------------------------------------

Write-Step ('Looking up Workshop item ' + $WorkshopId)
$details = @(Get-WorkshopDetails (@($WorkshopId) + $Under))
$item = $details[0]
$updated = ([DateTimeOffset]::FromUnixTimeSeconds([long]$item.time_updated)).UtcDateTime.ToString('yyyy-MM-dd')
Write-Host ('    ' + $item.title + ', updated ' + $updated)
foreach ($other in ($details | Select-Object -Skip 1)) { Write-Host ('    built on: ' + $other.title) }
if (-not $Name) { $Name = ([string]$item.title).Trim() }
if (-not $Slug) { $Slug = Get-Slug $Name }
if (-not $Id) { $Id = $Slug }

# --- 2-4. Download, link and draw --------------------------------------------------------------------------------------------------------------

$library = Join-Path $WorkDir 'library'
$modFiles = @(); $underFiles = @(); $levels = @(); $out = Join-Path $WorkDir ('export\' + $Id)
if (-not $Code) {
    $steamCmd = Get-SteamCmd (Join-Path $WorkDir 'steamcmd')
    $folders = @{}
    foreach ($itemId in (@($WorkshopId) + $Under)) {
        Write-Step ('Downloading Workshop item ' + $itemId)
        $folders[$itemId] = Get-WorkshopItem $steamCmd $library $itemId (Join-Path $logs ('steamcmd-' + $stamp + '.log'))
    }
    $modFiles = @(Get-ModFiles $folders[$WorkshopId] $ModFile)
    if (-not $modFiles.Count) { throw ('Workshop item ' + $WorkshopId + ' has no .mod file: if it is a code mod, use -Code.') }
    if ($modFiles.Count -gt 1) { throw ('Workshop item ' + $WorkshopId + ' has several .mod files (' + (($modFiles | ForEach-Object Name) -join ', ') + '): pick one with -ModFile.') }
    foreach ($itemId in $Under) {
        $files = @(Get-ModFiles $folders[$itemId] '')
        if ($files.Count -ne 1) { throw ('Workshop item ' + $itemId + ' has ' + $files.Count + ' .mod files: only one each is supported for -Under.') }
        $underFiles += $files[0]
    }
    if (-not $Author) { $Author = Get-ModAuthor $modFiles[0].FullName }
    if (-not $Author) { throw ('The .mod file names no author: give -Author.') }
    # Base game levels, then each mod's in load order: build.mjs places towns by the last level that lists them.
    $levels = @('Newwworld', 'rebirth', 'Dialogue' | ForEach-Object { Join-Path $KenshiPath ('data\newland\leveldata\' + $_ + '\leveldata.level') })
    foreach ($itemId in (@($Under) + $WorkshopId)) {
        $level = Join-Path $folders[$itemId] 'leveldata\leveldata.level'
        if (Test-Path $level) { $levels += $level }
    }

    Write-Step 'Linking a Kenshi install for the exporter'
    $install = Join-Path $library 'steamapps\common\Kenshi'
    New-LinkedInstall $KenshiPath $install

    Write-Step ('Building the exporter against ' + $MeitouEngine)
    if (-not (Test-Path (Join-Path $MeitouEngine 'src'))) { throw ('No MeitouClient checkout at ' + $MeitouEngine + ': give -MeitouEngine.') }
    $exporter = Join-Path $WorkDir 'exporter'
    Invoke-Native 'dotnet' @('build', (Join-Path $repo 'scripts\fcs-export'), '-c', 'Release', ('-p:MeitouEngine=' + $MeitouEngine), '-o', $exporter) (Join-Path $logs ('exporter-build-' + $stamp + '.log'))

    Write-Step ('Drawing pictures into ' + $out + ' (a large mod takes a while)')
    if (Test-Path $out) { Remove-Item -Recurse -Force $out }
    $scope = @()
    foreach ($file in $underFiles) { $scope += @('--under', $file.BaseName) }
    foreach ($file in $modFiles) { $scope += @('--mod', $file.BaseName) }
    $previous = $env:KENSHI_PATH
    $env:KENSHI_PATH = $install
    try {
        foreach ($kind in 'objects', 'characters', 'heads', 'weapons') {
            Write-Host ('    ' + $kind)
            Invoke-Native (Join-Path $exporter 'meitou-tools.exe') (@($kind, (Join-Path $out $kind)) + $scope) (Join-Path $logs ('draw-' + $Id + '-' + $kind + '-' + $stamp + '.log'))
        }
    } finally { $env:KENSHI_PATH = $previous }
}
if (-not $Author) { throw 'Give -Author: a code mod has no .mod file to name one.' }
if ($ExportOnly) { Write-Step ('Done: pictures in ' + $out + '. The repository is unchanged.'); return }

# --- 5. The branch -----------------------------------------------------------------------------------------------------------------------------

$branch = 'add-mod/' + $Id
Push-Location $repo
try {
    Write-Step ('Branch ' + $branch + ' from origin/' + $Base)
    Invoke-Native 'git' @('fetch', '--quiet', 'origin', $Base)
    Invoke-Native 'git' @('switch', '--quiet', '-c', $branch, ('origin/' + $Base))

    $spec = [ordered]@{ id = $Id; name = $Name; short = $Short; author = $Author; workshop = $WorkshopId; updated = $updated; slug = $Slug }
    if ($Code) { $spec.code = $true } else { $spec.file = $modFiles[0].Name }
    if ($underFiles.Count) { $spec.under = @($underFiles | ForEach-Object Name) }
    if ($Sample -gt 0) { $spec.sample = $Sample }
    $specFile = Join-Path $WorkDir ('spec-' + $Id + '.json')
    Write-Utf8 $specFile ($spec | ConvertTo-Json -Depth 4)
    Write-Step 'Listing the mod'
    Invoke-Native 'node' @('scripts/mod-data/register.mjs', 'entry', $specFile)

    if (-not $Code) {
        $buildArgs = @('scripts/mod-data/build.mjs', $Id)
        foreach ($file in $underFiles) { $buildArgs += @('--under', $file.FullName) }
        $buildArgs += @($modFiles | ForEach-Object FullName) + $levels
        Write-Step 'Building its data, then its pictures, then its data again with them'
        Invoke-Native 'node' $buildArgs
        Invoke-Native 'node' @('scripts/mod-data/pictures.mjs', $Id, (Join-Path $out 'objects'), (Join-Path $out 'characters'), (Join-Path $out 'heads'), (Join-Path $out 'weapons'))
        Invoke-Native 'node' $buildArgs
        Write-Step 'Drafting its page'
        Invoke-Native 'node' @('scripts/mod-data/register.mjs', 'page', $Id)
    }

    Write-Step 'Running the mod tests'
    & node --test tests/mod-data.test.mjs tests/fcs-viewer.test.mjs tests/mod-register.test.mjs
    if ($LASTEXITCODE -ne 0) { throw ('The tests failed. The branch ' + $branch + ' keeps the work, uncommitted: fix it there, or delete the branch to start over.') }

    $kind = 'data viewer'
    if ($Code) { $kind = 'wiki' }
    $title = 'Add ' + $Name + ' to the ' + $kind
    Invoke-Native 'git' @('add', '--all', 'src', 'public/fcs-viewer')
    Invoke-Native 'git' @('commit', '--quiet', '-m', ($title + "`n`nWorkshop item " + $WorkshopId + ', version of ' + $updated + ', added with scripts/mod-data/Add-WikiMod.ps1.'))
    if ($NoPullRequest) { Write-Step ('Committed on ' + $branch + '. Not pushed.'); return }

    Invoke-Native 'git' @('push', '--quiet', '-u', 'origin', $branch)
    $what = 'its data and pictures in the data viewer (`/fcs-viewer?mod=' + $Id + '`) and a draft page at `/mods/' + $Slug + '`'
    if ($Code) { $what = 'a page at `/mods/' + $Slug + '`, with no viewer data' }
    $body = @(
        ('Adds [' + $Name + '](https://steamcommunity.com/sharedfiles/filedetails/?id=' + $WorkshopId + ') by ' + $Author + ' (version of ' + $updated + '): ' + $what + '.'),
        '',
        'Made with `scripts/mod-data/Add-WikiMod.ps1`. The page opens by saying only who made the mod: write what it does before merging.',
        '',
        'Tested: `node --test tests/mod-data.test.mjs tests/fcs-viewer.test.mjs tests/mod-register.test.mjs` passed locally.'
    ) -join "`n"
    $bodyFile = Join-Path $WorkDir ('pr-' + $Id + '.md')
    Write-Utf8 $bodyFile $body
    Invoke-Native 'gh' @('pr', 'create', '--base', $Base, '--head', $branch, '--title', $title, '--body-file', $bodyFile)
} finally { Pop-Location }
