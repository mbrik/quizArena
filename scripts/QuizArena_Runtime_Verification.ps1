<#
QuizArena 5bf1480 - local verification plan, Windows PowerShell 5.1+
Run from a NEW terminal while backend is already running at 127.0.0.1:8000.
  powershell -NoProfile -File "$HOME\Downloads\QuizArena_Runtime_Verification.ps1"
Default: metadata/health/login/read checks only. No migration or database writes by script.
Optional, on an isolated DEV database ONLY:
  powershell -NoProfile -File "$HOME\Downloads\QuizArena_Runtime_Verification.ps1" -AllowFixtureWrites
Prompts for local demo passwords; no tokens/passwords printed. The optional phase creates
uniquely named quiz fixtures and consumes one student attempt on its own new quiz.
Fixtures are intentionally retained for review; never deletes pre-existing records.
The script checks known local container and DB metadata, but cannot prove the running
API uses that DB. Confirm the server's DATABASE_URL and APP_ENV before enabling writes.
Run in a fresh PowerShell process; if execution policy prevents running downloaded
scripts, review the file then use Unblock-File on this file only, according to your policy.
Do not paste secret-bearing .env, raw JWTs or complete logs into chat.
#>
[CmdletBinding()]
param([switch]$AllowFixtureWrites)
$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:8000'
$api = "$base/api/v1"
$run = 'AUDIT-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + ([guid]::NewGuid().ToString('N').Substring(0,6))
$script:passed = 0
$script:failed = 0
$script:fixtures = @()
function Check([string]$Name, [bool]$Pass, [string]$Detail = '') {
    if ($Pass) { $script:passed++; Write-Host "PASS $Name $Detail" -ForegroundColor Green }
    else { $script:failed++; Write-Host "FAIL $Name $Detail" -ForegroundColor Yellow }
}
function Call-Api {
    param([string]$Method, [string]$Path, [string]$Token = '', $Body = $null, [switch]$Root)
    $uri = if ($Root) { "$base$Path" } else { "$api$Path" }
    $args = @{ Uri=$uri; Method=$Method; UseBasicParsing=$true; TimeoutSec=20; MaximumRedirection=0; ErrorAction='Stop' }
    if ($Token) { $args.Headers=@{Authorization="Bearer $Token"} }
    if ($null -ne $Body) { $args.ContentType='application/json'; $args.Body=ConvertTo-Json -InputObject $Body -Depth 16 -Compress }
    try {
        $r = Invoke-WebRequest @args
        $data = $null
        if ($r.Content) { try { $data = ConvertFrom-Json -InputObject $r.Content } catch {} }
        return [pscustomobject]@{Status=[int]$r.StatusCode; Data=$data}
    } catch {
        if ($_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode
            $data = $null
            if ($_.ErrorDetails.Message) { try { $data = ConvertFrom-Json -InputObject $_.ErrorDetails.Message } catch {} }
            return [pscustomobject]@{Status=$status; Data=$data}
        }
        throw "Local HTTP request failed: $Method $Path (check server and port)."
    }
}
function Login([string]$Email) {
    $credential = Get-Credential -UserName $Email -Message "Enter LOCAL demo password for $Email"
    if ($null -eq $credential) { throw 'Login cancelled' }
    $pw = $credential.GetNetworkCredential().Password
    try {
        $r=Call-Api -Method POST -Path '/auth/login' -Body @{email=$Email; password=$pw}
        Check "Login $Email" ($r.Status -eq 200 -and [bool]$r.Data.accessToken) "HTTP $($r.Status)"
        if ($r.Status -ne 200 -or -not $r.Data.accessToken) { throw 'Demo login failed; check local seed.' }
        return $r.Data
    } finally { $pw=$null; $credential=$null }
}
function Has-Route([object]$Spec,[string]$Path,[string]$Method) {
    $prop=$Spec.paths.PSObject.Properties[$Path]
    if ($null -eq $prop) { return $false }
    return ($null -ne $prop.Value.PSObject.Properties[$Method])
}
Write-Host "=== Local verification: $run ==="
$health=Call-Api -Method GET -Path '/health' -Root
Check 'Health' ($health.Status -eq 200 -and $health.Data.status -eq 'ok') "HTTP $($health.Status); env=$($health.Data.environment)"
if ($health.Status -ne 200) { throw 'Backend not healthy' }
$open=Call-Api -Method GET -Path '/openapi.json' -Root
if ($open.Status -ne 200) { throw 'No OpenAPI document' }
$spec=$open.Data
$routes=@(
    @('post','/api/v1/auth/register'), @('get','/api/v1/auth/me'),
    @('post','/api/v1/auth/login'), @('get','/api/v1/quizzes'), @('post','/api/v1/quizzes'),
    @('get','/api/v1/quizzes/{quiz_id}'), @('patch','/api/v1/quizzes/{quiz_id}'), @('delete','/api/v1/quizzes/{quiz_id}'),
    @('get','/api/v1/quizzes/{quiz_id}/questions'), @('post','/api/v1/quizzes/{quiz_id}/questions'),
    @('patch','/api/v1/quizzes/{quiz_id}/questions/{question_id}'), @('delete','/api/v1/quizzes/{quiz_id}/questions/{question_id}'),
    @('post','/api/v1/quizzes/{quiz_id}/attempts'), @('get','/api/v1/attempts/{attempt_id}'),
    @('post','/api/v1/attempts/{attempt_id}/submit'), @('get','/api/v1/attempts/{attempt_id}/result'),
    @('post','/api/v1/quizzes/import'), @('post','/api/v1/integrations/opentdb/import'), @('get','/api/v1/leaderboard')
)
foreach($route in $routes) {
    # Ignore spelling of OpenAPI path variable names, not path structure.
    $matches = @($spec.paths.PSObject.Properties.Name | Where-Object {
        ($_ -replace '\{[^}]+\}','{}') -eq ($route[1] -replace '\{[^}]+\}','{}')
    })
    $exists = $false
    foreach($match in $matches) { if (Has-Route $spec $match $route[0]) { $exists=$true } }
    Check ("Route "+$route[0].ToUpper()+" "+$route[1]) $exists
}
$teacher=Login 'teacher@quizarena.dev'
$student=Login 'student@quizarena.dev'
$t=$teacher.accessToken; $s=$student.accessToken
Check 'Teacher role' ($teacher.user.role -eq 'teacher')
Check 'Student role' ($student.user.role -eq 'student')
foreach($who in @($teacher,$student)) {
    $me=Call-Api -Method GET -Path '/auth/me' -Token $who.accessToken
    Check "Auth/me $($who.user.role)" ($me.Status -eq 200 -and $me.Data.id -eq $who.user.id) "HTTP $($me.Status)"
}
$invalid=Call-Api -Method POST -Path '/auth/login' -Body @{email='teacher@quizarena.dev';password=('invalid-'+[guid]::NewGuid())}
Check 'Wrong password' ($invalid.Status -eq 401) "HTTP $($invalid.Status)"
$anon=Call-Api -Method GET -Path '/quizzes'
Check 'Anonymous list denied' ($anon.Status -eq 401) "HTTP $($anon.Status)"
$bad=Call-Api -Method GET -Path '/quizzes' -Token 'invalid-audit-token'
Check 'Invalid bearer denied' ($bad.Status -eq 401) "HTTP $($bad.Status)"
foreach($who in @($teacher,$student)) {
    $r=Call-Api -Method GET -Path '/quizzes' -Token $who.accessToken
    Check "List $($who.user.role)" ($r.Status -eq 200) "HTTP $($r.Status)"
}
$lb=Call-Api -Method GET -Path '/leaderboard'
Check 'Mandatory leaderboard quiz_id' ($lb.Status -eq 422) "HTTP $($lb.Status)"
$lb=Call-Api -Method GET -Path '/leaderboard?quiz_id=invalid'
Check 'Malformed leaderboard quiz_id' ($lb.Status -eq 422) "HTTP $($lb.Status)"

if ($AllowFixtureWrites) {
    if ($health.Data.environment -ne 'development') { throw 'Refusing writes outside development.' }
    $port = docker port quizarena-db 5432/tcp
    if ($LASTEXITCODE -ne 0 -or $port -notcontains '127.0.0.1:5433') { throw 'Expected isolated Docker mapping 127.0.0.1:5433 not found.' }
    docker exec quizarena-db psql -U quizarena_local -d quizarena_dev -v ON_ERROR_STOP=1 -c "SELECT current_database(), current_user; SELECT version_num FROM alembic_version;"
    if ($LASTEXITCODE -ne 0) { throw 'Database check failed' }
    $confirmation=Read-Host 'Confirm running API points to quizarena_dev at 127.0.0.1:5433, and accept fixture writes. Type LOCAL-DEV'
    if ($confirmation -ne 'LOCAL-DEV') { throw 'Fixture writes cancelled.' }
    function New-Fixture($Suffix,$Fields) {
        $payload=@{title="$run $Suffix";durationSeconds=120;description='Disposable local audit fixture'}
        foreach($k in $Fields.Keys) { $payload[$k]=$Fields[$k] }
        $r=Call-Api -Method POST -Path '/quizzes' -Token $t -Body $payload
        if ($r.Status -eq 201 -and $r.Data.id) {
            $script:fixtures += [pscustomobject]@{Name=$payload.title;Id=$r.Data.id}
        }
        return $r
    }
    $stringQ=@{prompt='Audit question';options=@('A','B','C','D');correctIndex=0;weight=2;difficulty='easy'}
    $objectQ=@{prompt='Audit question';options=@(@{label='A'},@{label='B'},@{label='C'},@{label='D'});correctIndex=0;weight=2;difficulty='easy'}
    $q=New-Fixture 'contract-options' @{status='draft';questions=@($stringQ)}
    Check 'Contract authoring string options (B07)' ($q.Status -eq 201) "HTTP $($q.Status)"
    # Use whichever DTO the running API supports for remaining independent probes.
    $qPayload = if ($q.Status -eq 201) { $stringQ } else { $objectQ }
    $q=New-Fixture 'status-only' @{status='published';questions=@($qPayload)}
    Check 'Status-only consistency (B04)' ($q.Status -eq 201 -and $q.Data.status -eq 'published' -and $q.Data.isPublished -eq $true) "HTTP $($q.Status); status=$($q.Data.status); published=$($q.Data.isPublished)"
    $q=New-Fixture 'boolean-only' @{isPublished=$true;questions=@($qPayload)}
    Check 'Boolean-only consistency (B04)' ($q.Status -eq 201 -and $q.Data.status -eq 'published' -and $q.Data.isPublished -eq $true) "HTTP $($q.Status); status=$($q.Data.status); published=$($q.Data.isPublished)"
    $q=New-Fixture 'patch-settings' @{status='draft';questions=@($qPayload)}
    if ($q.Status -eq 201) {
        $id=$q.Data.id
        foreach($payload in @(@{scoring=@{wrongAnswerPenalty=1}},@{selection=@{mode='byDifficulty';easy=1;medium=0;hard=0}})) {
            $a=Call-Api -Method PATCH -Path "/quizzes/$id" -Token $t -Body $payload
            Check "PATCH $($payload.Keys -join ',') (B05)" ($a.Status -eq 200) "HTTP $($a.Status)"
        }
        # Separate fixture below so an unexpected accepted null does not poison the main patch fixture.
        $qnull=New-Fixture 'null-settings' @{status='draft'}
        if ($qnull.Status -eq 201) {
            $a=Call-Api -Method PATCH -Path "/quizzes/$($qnull.Data.id)" -Token $t -Body @{scoring=$null}
            Check 'Explicit scoring null rejected (B06)' ($a.Status -eq 422) "HTTP $($a.Status)"
        }
        $a=Call-Api -Method DELETE -Path "/quizzes/$id" -Token $t
        Check 'Delete own fixture with questions (B09)' ($a.Status -eq 204) "HTTP $($a.Status)"
    } else { Write-Host 'SKIP patch/delete: fixture creation failed' }
    $q=New-Fixture 'attempt' @{status='published';isPublished=$true;questions=@($qPayload)}
    if ($q.Status -eq 201) {
        $id=$q.Data.id
        $a=Call-Api -Method GET -Path "/quizzes/$id/questions" -Token $s
        Check 'Student cannot read answer-key endpoint' ($a.Status -in @(403,404)) "HTTP $($a.Status)"
        $a=Call-Api -Method POST -Path "/quizzes/$id/attempts" -Token $t
        Check 'Teacher cannot start' ($a.Status -eq 403) "HTTP $($a.Status)"
        $a=Call-Api -Method POST -Path "/quizzes/$id/attempts" -Token $s
        Check 'Student start' ($a.Status -eq 201) "HTTP $($a.Status)"
        if ($a.Status -eq 201) {
            $attempt=$a.Data
            Check 'Start complete DTO (B10)' ([bool]$attempt.serverTimeUtc -and @($attempt.questions).Count -eq 1 -and $null -ne $attempt.questions)
            $json=ConvertTo-Json -InputObject $attempt -Depth 20
            Check 'Start has no answer-key field' ($json -notmatch '"(correctIndex|correctOptionId|isCorrect|is_correct|correct_index)"\s*:')
            $a=Call-Api -Method POST -Path "/quizzes/$id/attempts" -Token $s
            Check 'Repeat start (active)' ($a.Status -eq 409 -and $a.Data.detail.code -eq 'ATTEMPT_ACTIVE' -and $a.Data.detail.attemptId -eq $attempt.attemptId) "HTTP $($a.Status)"
            $a=Call-Api -Method GET -Path "/attempts/$($attempt.attemptId)" -Token $s
            Check 'Resume same ID/deadline (B11)' ($a.Status -eq 200 -and $a.Data.attemptId -eq $attempt.attemptId -and $a.Data.expiresAt -eq $attempt.expiresAt) "HTTP $($a.Status)"
            $a=Call-Api -Method DELETE -Path "/quizzes/$id" -Token $t
            Check 'Cannot delete quiz with attempt' ($a.Status -eq 409) "HTTP $($a.Status)"
        }
    } else { Write-Host 'SKIP attempts: publication fixture failed' }
    Write-Host 'Fixtures (some may already have been deleted by the isolated delete probe):'
    $script:fixtures | Format-Table -AutoSize | Out-Host
}
$t=$null; $s=$null; $teacher=$null; $student=$null
Write-Host "Checks: $script:passed passed / $script:failed failed. FAIL is an audit observation, not necessarily a script failure."
<#
REMAINING RUNTIME ACCEPTANCE PLAN (after teammates implement fixes):
1. With backend stopped only if needed, inspect local migration head safely:
   cd C:\Users\ADMIN\Documents\quizArena\backend
   $py = Join-Path (Get-Location) ".venv\Scripts\python.exe"
   & $py -m alembic heads
   & $py -m alembic current
   docker exec quizarena-db psql -U quizarena_local -d quizarena_dev -c "\dt"
   Do NOT run downgrade, drop, seed resets or schema tests against quizarena_dev.
   Backend team: run pytest with DATABASE_URL pointing ONLY to a distinct disposable test DB.
   Provision separate throwaway DB/container for old-schema populated upgrade and races;
   test old published quiz, four options, duplicate attempt preflight. Never use prod.
2. Register unique test email in disposable DB, verify student and invited teacher,
   reject invalid invite & duplicate case-insensitive email; test malformed/missing
   JWT, expired token with a test-only secret, no-exp test token. Verify 401 vs 403.
3. Use two teacher accounts and two student accounts in disposable DB: cross-owner
   quiz/attempt/result denied; verify all student quiz/read payloads omit answer keys.
   Try PATCH feasible and impossible quotas (including combined status + selection);
   both null settings rejected, invalid question edits rolled back.
4. Publish a quiz with 2 easy, 2 medium, 1 hard, select 1/1/0; start and assert exactly
   2 selected questions with persisted order and maximum. Close quiz, resume active
   attempt. Submit before expiry, at expiry +3s and >3s using deterministic server
   clock fixtures (not altering actual clock); verify expiry resolution. Use separate
   quizzes for each scenario, since each student has only one attempt per quiz.
   Test correct weighted answer, wrong penalty, blank 0, negative score, rounding,
   wrong question/option membership, invalid UUID, forged client score (422).
5. Concurrent HTTP starts and submits from separate connections against disposable
   PostgreSQL: only one attempt row and one terminal result; race start vs edit/delete.
   Verify duration and score frozen; result aggregate only until closed + all terminal.
6. Leaderboard public query per quiz; no global, test ties and no active attempts;
   correction release after close and all terminal, including grace. Test exposed IDs.
7. Dirty CSV/JSON imports: valid + malformed + duplicate/blank labels, quoted commas,
   size/row boundaries; OpenTDB success, timeout, malformed response, cache and
   unavailable with no cache (mock external service, no network dependency).
8. Frontend npm run format:check, typecheck, lint, build; then API mode:
   login and refresh, create/edit/publish/close, attempt start/refresh/submit/result,
   leaderboard per challenge, registration. Test browser clock changes, network loss,
   401/403/404/409 and cold-start banner. No silent switch to mock.
9. Save sanitized status/response contract observations, not raw auth tokens or hashes.
   Each team PR targets develop; attach test evidence and resolve P0s before release.
#>
