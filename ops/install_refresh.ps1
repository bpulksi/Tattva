# Install the daily refresh of the website's data (site/data/*.json) from the engine.
#
#   powershell -ExecutionPolicy Bypass -File ops\install_refresh.ps1 -Check    # show the job, change nothing
#   powershell -ExecutionPolicy Bypass -File ops\install_refresh.ps1           # install or update it
#   powershell -ExecutionPolicy Bypass -File ops\install_refresh.ps1 -Remove   # remove it
#
# Mon-Sat at 14:00, half an hour after the "NEPSE daily engine" (13:30), or as soon as the PC is on after a
# missed time. It only reads the engine's public data and writes site/data; it publishes nothing.
param([switch]$Check, [switch]$Remove)

$name = "Tattva data refresh"
if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false; "removed: $name"; return }
$runner = Join-Path $PSScriptRoot "refresh.cmd"
$action = New-ScheduledTaskAction -Execute $runner -WorkingDirectory (Split-Path $PSScriptRoot)
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday, Tuesday, Wednesday, Thursday, Friday, Saturday -At "14:00"
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 15)
if ($Check) { "would install: $name"; "runs: $runner"; "at: $($trigger.StartBoundary), Mon-Sat"; return }
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
"installed: $name. Log: reports\refresh.log"
