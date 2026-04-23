param(
  [string]$OutputIco,
  [string]$OutputPng
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
if (-not $OutputIco) {
  $OutputIco = Join-Path $root "app-icon.ico"
}

if (-not $OutputPng) {
  $OutputPng = Join-Path $root "app-icon.png"
}

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;

public static class NativeIconTools
{
    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    public static extern bool DestroyIcon(IntPtr handle);
}
"@

function New-RoundedRectanglePath {
  param(
    [System.Drawing.RectangleF]$Rect,
    [float]$Radius
  )

  $diameter = $Radius * 2
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc($Rect.X, $Rect.Y, $diameter, $diameter, 180, 90)
  $path.AddArc($Rect.Right - $diameter, $Rect.Y, $diameter, $diameter, 270, 90)
  $path.AddArc($Rect.Right - $diameter, $Rect.Bottom - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($Rect.X, $Rect.Bottom - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

$size = 256
$bitmap = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$graphics.Clear([System.Drawing.Color]::Transparent)

$outerRect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
$outerPath = New-RoundedRectanglePath $outerRect 60
$backgroundBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 15, 16, 33))
$graphics.FillPath($backgroundBrush, $outerPath)

$gradientRect = New-Object System.Drawing.RectangleF(28, 28, 200, 200)
$gradientPath = New-RoundedRectanglePath $gradientRect 46
$gradientBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  [System.Drawing.PointF]::new(28, 28),
  [System.Drawing.PointF]::new(228, 228),
  [System.Drawing.Color]::FromArgb(255, 255, 107, 74),
  [System.Drawing.Color]::FromArgb(255, 70, 209, 255)
)
$graphics.FillPath($gradientBrush, $gradientPath)

$screenRect = New-Object System.Drawing.RectangleF(52, 56, 152, 114)
$screenPath = New-RoundedRectanglePath $screenRect 18
$screenBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  [System.Drawing.PointF]::new(52, 56),
  [System.Drawing.PointF]::new(204, 170),
  [System.Drawing.Color]::FromArgb(245, 23, 27, 54),
  [System.Drawing.Color]::FromArgb(255, 12, 13, 24)
)
$graphics.FillPath($screenBrush, $screenPath)

$sunBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 107, 74))
$graphics.FillEllipse($sunBrush, 150, 82, 22, 22)

$hill1 = @(
  [System.Drawing.PointF]::new(72, 146),
  [System.Drawing.PointF]::new(102, 109),
  [System.Drawing.PointF]::new(132, 102),
  [System.Drawing.PointF]::new(159, 118),
  [System.Drawing.PointF]::new(192, 95),
  [System.Drawing.PointF]::new(192, 146)
)
$hill1Brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(245, 255, 179, 71))
$graphics.FillPolygon($hill1Brush, $hill1)

$hill2 = @(
  [System.Drawing.PointF]::new(82, 130),
  [System.Drawing.PointF]::new(108, 95),
  [System.Drawing.PointF]::new(130, 95),
  [System.Drawing.PointF]::new(148, 106),
  [System.Drawing.PointF]::new(168, 112),
  [System.Drawing.PointF]::new(192, 100),
  [System.Drawing.PointF]::new(192, 137),
  [System.Drawing.PointF]::new(82, 137)
)
$hill2Brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(225, 70, 209, 255))
$graphics.FillPolygon($hill2Brush, $hill2)

$timelineBasePath = New-RoundedRectanglePath ([System.Drawing.RectangleF]::new(66, 188, 124, 18)) 9
$timelineBaseBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(235, 246, 239, 232))
$graphics.FillPath($timelineBaseBrush, $timelineBasePath)

$timelineFillPath = New-RoundedRectanglePath ([System.Drawing.RectangleF]::new(66, 188, 50, 18)) 9
$timelineFillBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 115, 224, 169))
$graphics.FillPath($timelineFillBrush, $timelineFillPath)

$penBodyPath = New-RoundedRectanglePath ([System.Drawing.RectangleF]::new(176, 150, 24, 58)) 10
$penBodyBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(250, 246, 239, 232))
$graphics.FillPath($penBodyBrush, $penBodyPath)

$penTip = @(
  [System.Drawing.PointF]::new(188, 131),
  [System.Drawing.PointF]::new(202, 154),
  [System.Drawing.PointF]::new(174, 154)
)
$penTipBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 179, 71))
$graphics.FillPolygon($penTipBrush, $penTip)

$penAccent = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 107, 74))
$graphics.FillRectangle($penAccent, 176, 170, 24, 9)

$shinePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(55, 255, 255, 255), 2)
$graphics.DrawPath($shinePen, $gradientPath)

[System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($OutputPng)) | Out-Null
[System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($OutputIco)) | Out-Null

$bitmap.Save($OutputPng, [System.Drawing.Imaging.ImageFormat]::Png)

$iconHandle = $bitmap.GetHicon()
try {
  $icon = [System.Drawing.Icon]::FromHandle($iconHandle)
  $stream = [System.IO.File]::Open($OutputIco, [System.IO.FileMode]::Create)
  try {
    $icon.Save($stream)
  }
  finally {
    $stream.Dispose()
    $icon.Dispose()
  }
}
finally {
  [NativeIconTools]::DestroyIcon($iconHandle) | Out-Null
}

$shinePen.Dispose()
$penAccent.Dispose()
$penTipBrush.Dispose()
$penBodyBrush.Dispose()
$timelineFillBrush.Dispose()
$timelineBaseBrush.Dispose()
$hill2Brush.Dispose()
$hill1Brush.Dispose()
$sunBrush.Dispose()
$screenBrush.Dispose()
$gradientBrush.Dispose()
$backgroundBrush.Dispose()
$screenPath.Dispose()
$gradientPath.Dispose()
$outerPath.Dispose()
$graphics.Dispose()
$bitmap.Dispose()
