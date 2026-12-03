param([string]$Carpeta)
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
  Get-ChildItem $Carpeta -Filter *.docx | ForEach-Object {
    $doc = $word.Documents.Open($_.FullName)
    foreach ($t in $doc.TablesOfContents) { $t.Update() }
    $doc.Fields.Update() | Out-Null
    foreach ($t in $doc.TablesOfContents) { $t.Update() }
    $doc.Save()
    $pdf = [IO.Path]::ChangeExtension($_.FullName, '.pdf')
    $doc.ExportAsFixedFormat($pdf, 17, $false, 0, 0, 0, 0, 0, $true, $true, 1)
    $paginas = $doc.ComputeStatistics(2)
    $doc.Close(0)
    Write-Output ("{0}: {1} paginas" -f $_.Name, $paginas)
  }
} finally {
  $word.Quit()
}
