Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$outDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$icoPath = Join-Path $outDir 'icon.ico'
$pngPath = Join-Path $outDir 'icon.png'

function New-RoundedRectPath {
    param([float]$X, [float]$Y, [float]$Width, [float]$Height, [float]$Radius)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $diameter = $Radius * 2
    $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
    $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
    $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
    $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
    $path.CloseFigure()
    return $path
}

function New-IconPngBytes {
    param([int]$Size)

    $scale = $Size / 256.0
    $bitmap = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bitmap)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
    $g.Clear([System.Drawing.Color]::Transparent)

    $bgRect = New-Object System.Drawing.RectangleF(0, 0, $Size, $Size)
    $bgPath = New-RoundedRectPath (8 * $scale) (8 * $scale) (240 * $scale) (240 * $scale) (55 * $scale)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $bgRect,
        [System.Drawing.ColorTranslator]::FromHtml('#2d463c'),
        [System.Drawing.ColorTranslator]::FromHtml('#15221d'),
        90.0
    )
    $g.FillPath($bgBrush, $bgPath)

    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(38, 255, 255, 255), [float][Math]::Max(1.0, 3 * $scale))
    $g.DrawPath($borderPen, $bgPath)

    $family = New-Object System.Drawing.FontFamily('Segoe UI Black')
    $font = New-Object System.Drawing.Font($family, [float](123 * $scale), [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $format.FormatFlags = [System.Drawing.StringFormatFlags]::NoWrap
    $mRect = New-Object System.Drawing.RectangleF((24 * $scale), (48 * $scale), (128 * $scale), (160 * $scale))
    $cream = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#f5efe2'))
    $g.DrawString('M', $font, $cream, $mRect, $format)

    $points = @(
        (New-Object System.Drawing.PointF((176 * $scale), (72 * $scale))),
        (New-Object System.Drawing.PointF((201 * $scale), (72 * $scale))),
        (New-Object System.Drawing.PointF((201 * $scale), (139 * $scale))),
        (New-Object System.Drawing.PointF((226 * $scale), (139 * $scale))),
        (New-Object System.Drawing.PointF((188.5 * $scale), (198 * $scale))),
        (New-Object System.Drawing.PointF((151 * $scale), (139 * $scale))),
        (New-Object System.Drawing.PointF((176 * $scale), (139 * $scale)))
    )
    $arrowRect = New-Object System.Drawing.RectangleF -ArgumentList @((140 * $scale), (70 * $scale), (100 * $scale), (140 * $scale))
    $arrowBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $arrowRect,
        [System.Drawing.ColorTranslator]::FromHtml('#f39569'),
        [System.Drawing.ColorTranslator]::FromHtml('#dd5a31'),
        90.0
    )
    $g.FillPolygon($arrowBrush, [System.Drawing.PointF[]]$points)

    $stream = New-Object System.IO.MemoryStream
    $bitmap.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
    $bytes = $stream.ToArray()

    $stream.Dispose()
    $arrowBrush.Dispose()
    $cream.Dispose()
    $format.Dispose()
    $font.Dispose()
    $family.Dispose()
    $borderPen.Dispose()
    $bgBrush.Dispose()
    $bgPath.Dispose()
    $g.Dispose()
    $bitmap.Dispose()

    return ,$bytes
}

$sizes = @(256, 128, 64, 48, 32, 16)
$images = @()
foreach ($size in $sizes) {
    $images += ,(New-IconPngBytes -Size $size)
}

$icoStream = New-Object System.IO.MemoryStream
$writer = New-Object System.IO.BinaryWriter($icoStream)
$writer.Write([uint16]0)
$writer.Write([uint16]1)
$writer.Write([uint16]$sizes.Count)

$offset = 6 + (16 * $sizes.Count)
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $size = $sizes[$i]
    $data = $images[$i]
    $writer.Write([byte]($(if ($size -eq 256) { 0 } else { $size })))
    $writer.Write([byte]($(if ($size -eq 256) { 0 } else { $size })))
    $writer.Write([byte]0)
    $writer.Write([byte]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]32)
    $writer.Write([uint32]$data.Length)
    $writer.Write([uint32]$offset)
    $offset += $data.Length
}
foreach ($data in $images) {
    $writer.Write($data)
}
$writer.Flush()
[System.IO.File]::WriteAllBytes($icoPath, $icoStream.ToArray())
$writer.Dispose()
$icoStream.Dispose()

[System.IO.File]::WriteAllBytes($pngPath, $images[0])
$appIconPath = Join-Path (Split-Path -Parent $outDir) 'src\icon.ico'
Copy-Item -Path $icoPath -Destination $appIconPath -Force
Write-Output "Created $icoPath, $pngPath, and $appIconPath"
