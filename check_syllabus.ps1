$raw = Get-Content 'chandigarh-university-9dfcd56b-e40f-4b4f-9973-37dedcee2053-syllabus-parsed.json' -Raw
$d = $raw | ConvertFrom-Json
Write-Host "Type: $($d.GetType().Name)"
Write-Host "Keys: $($d.PSObject.Properties.Name -join ', ')"
foreach ($k in $d.PSObject.Properties.Name) {
    $v = $d.$k
    Write-Host "Key: $k Type: $($v.GetType().Name)"
    if ($v -is [Array]) { Write-Host "  Array count: $($v.Count)" }
}