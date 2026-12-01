$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "Checking local Ollama service on port 11434..."
$ollamaRunning = $false
try {
    $null = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2
    $ollamaRunning = $true
} catch {
    $ollamaRunning = $false
}

if (-not $ollamaRunning) {
    $ollamaExe = "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe"
    if (-not (Test-Path $ollamaExe)) {
        $ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
        if ($ollamaCmd) { $ollamaExe = $ollamaCmd.Source }
    }
    if (Test-Path $ollamaExe) {
        Write-Host "Starting Ollama server in background..."
        Start-Process -FilePath $ollamaExe -ArgumentList "serve" -WindowStyle Hidden
        for ($i = 0; $i -lt 15; $i++) {
            Start-Sleep -Seconds 1
            try {
                $null = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2
                $ollamaRunning = $true
                break
            } catch {}
        }
    }
}

if ($ollamaRunning) {
    Write-Host "Ollama is running! Checking qwen2.5vl:3b..."
    $tags = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 3
    $hasQwen = $tags.models | Where-Object { $_.name -like "qwen2.5vl*" }
    if (-not $hasQwen) {
        Write-Warning "qwen2.5vl:3b not found in Ollama. Run: ollama pull qwen2.5vl:3b"
    } else {
        Write-Host "qwen2.5vl:3b is ready."
    }
} else {
    Write-Warning "Could not start Ollama automatically. Make sure Ollama is running before scanning resumes."
}

if (-not (Test-Path ".next\BUILD_ID")) {
    Write-Host "Building Next.js production app..."
    npm run build
}

Write-Host "Starting ResumeLens at http://localhost:3000 ..."
Start-Process "http://localhost:3000"
npm run start
