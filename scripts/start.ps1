<#
.SYNOPSIS
    Starts the API (http://localhost:5080) and React (http://localhost:5173) for testing, in this one terminal.

.DESCRIPTION
    First stops what is left of an earlier start: whatever listens on the two ports, and this repository's API or
    Vite when it hangs without listening (a running PortfolioApi.exe locks the build). Then starts both, each line
    marked [api] or [web]. Ctrl+C stops both. SQL Server has to run already (README, "Lokaal starten zonder Docker").

.EXAMPLE
    .\scripts\start.ps1
#>

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$ports = 5080, 5173

function Get-Listener {
    Get-NetTCPConnection -State Listen -LocalPort $ports -ErrorAction SilentlyContinue
}

# Stops the processes of an earlier start, and waits until the ports are free.
function Stop-EarlierRun {
    $ids = @()
    $ids += Get-Listener | ForEach-Object OwningProcess
    $ids += Get-Process PortfolioApi -ErrorAction SilentlyContinue |
        Where-Object { $_.Path -like "$root\PortfolioApi\*" } | ForEach-Object Id
    $ids += Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
        Where-Object { $_.CommandLine -like "*$root\client\*vite*" } | ForEach-Object ProcessId

    foreach ($id in $ids | Where-Object { $_ -gt 4 } | Sort-Object -Unique) {
        $process = Get-Process -Id $id -ErrorAction SilentlyContinue
        if ($process) {
            Write-Host "Stopping $($process.ProcessName) ($id)" -ForegroundColor DarkGray
            Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
        }
    }
    for ($tries = 0; $tries -lt 50 -and (Get-Listener); $tries++) { Start-Sleep -Milliseconds 100 }
}

# Stops this script's own programs: every process started under it (job, dotnet, npm, node). Not by port: a newer
# start in another terminal may have them by now.
function Stop-OwnPrograms {
    $all = Get-CimInstance Win32_Process
    $own = @($PID)
    do {
        $children = $all | Where-Object { $own -contains $_.ParentProcessId -and $own -notcontains $_.ProcessId }
        $own += $children | ForEach-Object ProcessId
    } while ($children)
    foreach ($id in $own | Where-Object { $_ -ne $PID }) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
}

# A program in a background job, its output (also stderr) as text lines. UTF-8: Vite prints arrows.
function Start-Program($name, $folder, $command) {
    $job = Start-Job -Name $name -ArgumentList "$root\$folder", $command -ScriptBlock {
        param($folder, $command)
        try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
        Set-Location $folder
        Invoke-Expression "$command 2>&1" | ForEach-Object { "$_" }
    }
    return $job
}

Stop-EarlierRun

$programs = @(
    @{ Name = 'api'; Color = 'Cyan'; Job = Start-Program 'api' 'PortfolioApi' 'dotnet run' },
    @{ Name = 'web'; Color = 'Magenta'; Job = Start-Program 'web' 'client' 'npm run dev' }
)
Write-Host 'API: http://localhost:5080 (Swagger: /swagger)   React: http://localhost:5173   Ctrl+C stops both.' -ForegroundColor Green

try {
    $running = $true
    while ($running) {
        foreach ($program in $programs) {
            foreach ($line in Receive-Job $program.Job) {
                Write-Host "[$($program.Name)] " -ForegroundColor $program.Color -NoNewline
                Write-Host $line
            }
            # One stopped (a build error, a port in use): the other stops too.
            if ($program.Job.State -ne 'Running') {
                Write-Host "[$($program.Name)] stopped." -ForegroundColor Red
                $running = $false
            }
        }
        Start-Sleep -Milliseconds 200
    }
}
finally {
    # Also after Ctrl+C. First the processes, while they still hang under the jobs: removing a job leaves them behind.
    Stop-OwnPrograms
    foreach ($program in $programs) { Remove-Job $program.Job -Force -ErrorAction SilentlyContinue }
}
