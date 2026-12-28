$json = Get-Content 'docs/course-manifest.json' | ConvertFrom-Json
$modules = $json.modules
Write-Host "Total modules: $($modules.Count)"
$total_lessons = 0
$video_lessons = 0
foreach ($module in $modules) {
    $lessons = $module.lessons
    $total_lessons += $lessons.Count
    foreach ($lesson in $lessons) {
        if ($lesson.type -eq 'video') {
            $video_lessons++
        }
    }
}
Write-Host "Total lessons: $total_lessons"
Write-Host "Video lessons: $video_lessons"