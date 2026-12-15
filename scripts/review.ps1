param([string]$Action)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
function ReviewCompose {
    & docker compose -p miza-review09 --env-file .env.review -f compose.review.yaml @args
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose failed.' }
}
function AvailablePort([int]$Port) {
    while (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { $Port++ }
    return $Port
}
try {
    if (!(Test-Path .env.review)) {
        if ($Action -eq 'stop') { exit 0 }
        $volumes = docker volume ls --format '{{.Name}}'
        if ($LASTEXITCODE -ne 0) { throw 'Hay mo Docker Desktop truoc.' }
        if ($volumes -contains 'miza_review09_pg16') { throw 'Da co database mau. Can dung lai file .env.review tu thu muc cu.' }
        @(
            "WEB_PORT=$(AvailablePort 3900)"
            "API_PORT=$(AvailablePort 4900)"
            "MAIL_PORT=$(AvailablePort 8900)"
            "DB_PASSWORD=$([guid]::NewGuid().ToString('N'))"
            "JWT_SECRET=$([guid]::NewGuid().ToString('N'))$([guid]::NewGuid().ToString('N'))"
            "DEMO_PASSWORD=Miza9-$([guid]::NewGuid().ToString('N').Substring(0,12))"
        ) | Set-Content .env.review -Encoding ASCII
    }
    $config = Get-Content .env.review -Raw | ConvertFrom-StringData
    foreach ($key in $config.Keys) { Set-Item -Path "Env:$key" -Value $config[$key] }
    if ($Action -eq 'stop') { ReviewCompose stop; exit 0 }
    ReviewCompose build web
    ReviewCompose up -d --no-build --wait --wait-timeout 240
    $url = "http://localhost:$($config.WEB_PORT)"
    $ready = $false
    for ($n=0; $n -lt 30; $n++) {
        try {
            $health = Invoke-RestMethod "$url/api/health" -TimeoutSec 4
            if ($health.version -eq '0.9.6') { $ready = $true; break }
        } catch {}
        Start-Sleep -Seconds 2
    }
    if (!$ready) { ReviewCompose logs --tail 40 api web; throw 'Ban demo chua san sang.' }
    Write-Host "Miza V0.9.6 - NGHIEM THU: $url"
    Write-Host "Mailpit: http://localhost:$($config.MAIL_PORT)"
    Write-Host "Tai khoan: lan@miza.test, minh@miza.test, an@miza.test, admin@miza.test"
    Write-Host "Dieu phoi: assistant@miza.test, secretary@miza.test, plan@miza.test"
    Write-Host "Lanh dao: ceo@miza.test, chair@miza.test"
    Write-Host "Mat khau chung chi cho demo: $($config.DEMO_PASSWORD)"
    Start-Process $url
} catch {
    Write-Host $_ -ForegroundColor Red
    exit 1
}
