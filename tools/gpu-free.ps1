# waits (max 45 s) until nothing else is using the 3D engine; prints the last load seen
for($i=0;$i -lt 15;$i++){$u=((Get-Counter '\GPU Engine(*engtype_3D)\Utilization Percentage' -ErrorAction SilentlyContinue).CounterSamples|Measure-Object CookedValue -Sum).Sum;if($u -lt 25){"GPU free ($([int]$u)%)";exit 0};Start-Sleep 2};"GPU busy ($([int]$u)%)";exit 1
