param([string]$Action)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
function Compose {
    & docker compose @args
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed: $args" }
}
function Backup {
    Compose up -d --wait db
    $file = 'miza-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.dump'
    Compose exec -T db pg_dump -U miza -d miza -Fc -f "/backup/$file.tmp"
    Compose exec -T db pg_restore -l "/backup/$file.tmp" | Out-Null
    Move-Item "backups/$file.tmp" "backups/$file"
    Write-Host "Backup OK: backups/$file"
}
try {
    docker info --format '{{.OSType}}' | Out-Null
    if ($LASTEXITCODE) { throw 'Hay mo Docker Desktop (Linux containers) va thu lai.' }
    Compose version
    if (!(Test-Path .env)) {
        if ($Action -ne 'install') { throw 'Chay 01-CAI-DAT.bat truoc hoac sao chep .env tu ban cu.' }
        $volumes = docker volume ls --format '{{.Name}}'
        if ($LASTEXITCODE) { throw 'Khong doc duoc Docker volumes.' }
        if ($volumes -contains 'miza_workspace_pg16') { throw 'Da co du lieu. Hay sao chep file .env tu thu muc cu.' }
        $password = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
        "DB_PASSWORD=$password" | Set-Content .env -Encoding ASCII
        foreach ($key in @('WEB_PORT','API_PORT')) {
            $port = if ($key -eq 'WEB_PORT') {3000} else {4000}
            while (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { $port++ }
            "$key=$port" | Add-Content .env -Encoding ASCII
        }
    }
    $settings = Get-Content .env -Raw | ConvertFrom-StringData
    if (!$settings.JWT_SECRET) {
        $keyValue = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
        Add-Content .env "`r`nJWT_SECRET=$keyValue" -Encoding ASCII
    }
    if (!$settings.MAIL_PORT) {
        $mailPort = 8025
        while (Get-NetTCPConnection -LocalPort $mailPort -State Listen -ErrorAction SilentlyContinue) { $mailPort++ }
        Add-Content .env "MAIL_PORT=$mailPort" -Encoding ASCII
    }
    New-Item -Type Directory -Force backups | Out-Null
    switch ($Action) {
        'routes' {
            $email = Read-Host 'Nhap email Admin duy nhat de cap tuyen Tong Giam doc va Chu tich, bat tiep nhan va duyet lich'
            if ($email -notmatch '^[^@ ]+@[^@ ]+$') { throw 'Email khong hop le' }
            Compose exec -T api node dist/admin-routes.js $email
            exit 0
        }
        'admin' {
            $email = Read-Host 'Nhap email da xac thuc cua quan tri vien dau tien'
            Compose exec -T api node dist/bootstrap-admin.js $email
            exit 0
        }
        'stop' { Compose stop; exit 0 }
        'logs' { Compose ps; Compose logs --tail 80; exit 0 }
        'backup' { Backup; exit 0 }
        'restore' {
            Get-ChildItem backups -Filter '*.dump' | Select-Object -ExpandProperty Name
            $file = Read-Host 'Nhap ten file .dump'
            if ($file -notmatch '^miza-[0-9-]+\.dump$' -or !(Test-Path "backups/$file")) { throw 'File khong hop le' }
            if ((Read-Host 'Nhap RESTORE de thay the du lieu hien tai') -cne 'RESTORE') { exit 0 }
            Backup
            Compose stop web api worker
            Compose exec -T db pg_restore -U miza -d miza --clean --if-exists --single-transaction "/backup/$file"
        }
        'update' { Backup; Compose build web; Compose stop web api worker }
        'install' { Compose build web }
        'restart' { Compose stop }
        'start' {}
        default { throw 'Invalid command' }
    }
    Compose up -d --no-build --wait --wait-timeout 180
    $url = "http://127.0.0.1:$($settings.WEB_PORT)"
    for ($i=0; $i -lt 30; $i++) {
        try {
            $health = Invoke-RestMethod "$url/api/health" -TimeoutSec 4
            if ($health.database -eq 'ok') {
                Write-Host "Miza Workspace: $url"
                Start-Process $url
                exit 0
            }
        } catch { Start-Sleep -Seconds 2 }
    }
    throw 'Web chua san sang. Chay 08-KIEM-TRA-LOI.bat.'
} catch {
    Write-Host $_ -ForegroundColor Red
    exit 1
}
