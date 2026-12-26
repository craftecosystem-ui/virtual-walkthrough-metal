param([string]$From, [string]$To, [int]$Rate = 24000, [int]$Bits = 48000)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.AudioEncodingProperties, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFolder, Windows.Storage, ContentType = WindowsRuntime]
$tasks = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$ofResult = ($tasks | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$ofProgress = ($tasks | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' })[0]
function Wait-Result($op, $type) { $t = $ofResult.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
$folder = Wait-Result ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Resolve-Path $To).Path)) ([Windows.Storage.StorageFolder])
$coder = New-Object Windows.Media.Transcoding.MediaTranscoder
$coder.HardwareAccelerationEnabled = $false
foreach ($wav in Get-ChildItem -Path (Resolve-Path $From).Path -Filter *.wav | Sort-Object Name) {
  $src = Wait-Result ([Windows.Storage.StorageFile]::GetFileFromPathAsync($wav.FullName)) ([Windows.Storage.StorageFile])
  $dst = Wait-Result ($folder.CreateFileAsync($wav.BaseName + '.mp3', [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $profile = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
  $profile.Audio = [Windows.Media.MediaProperties.AudioEncodingProperties]::CreateMp3($Rate, 1, $Bits)
  $ready = Wait-Result ($coder.PrepareFileTranscodeAsync($src, $dst, $profile)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $ready.CanTranscode) { Write-Output ("{0}: {1}" -f $wav.Name, $ready.FailureReason); exit 1 }
  $t = $ofProgress.MakeGenericMethod([double]).Invoke($null, @($ready.TranscodeAsync())); $t.Wait()
  Write-Output ("{0} {1} KB" -f $dst.Name, [math]::Round((Get-Item $dst.Path).Length / 1024))
}
