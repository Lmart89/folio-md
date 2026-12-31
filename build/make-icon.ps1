Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$outDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$icoPath = Join-Path $outDir 'icon.ico'
$pngPath = Join-Path $outDir 'icon.png'

# Draws the Folio mark (build/folio-mark.svg) with GDI+ and writes a multi-size ICO.
function New-IconPngBytes {
    param([int]$Size)

    $scale = $Size / 512.0
    $bitmap = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bitmap)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $ink = [System.Drawing.ColorTranslator]::FromHtml('#111111')
    $inkBrush = New-Object System.Drawing.SolidBrush($ink)
    $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)

    # Page: rounded white square with a black outline.
    $page = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = [float](144 * $scale)
    $x = [float](24 * $scale)
    $y = [float](24 * $scale)
    $w = [float](464 * $scale)
    $h = [float](464 * $scale)
    $page.AddArc($x, $y, $d, $d, 180, 90)
    $page.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $page.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $page.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $page.CloseFigure()
    $g.FillPath($whiteBrush, $page)
    $pagePen = New-Object System.Drawing.Pen($ink, [float][Math]::Max(1.0, 14 * $scale))
    $g.DrawPath($pagePen, $page)

    # Letter F built from bars (group is shifted +8 in the SVG).
    $bars = @(
        @(204, 110, 170, 30),
        @(354, 110, 20, 58),
        @(236, 110, 40, 190),
        @(276, 204, 64, 24),
        @(326, 192, 14, 48)
    )
    foreach ($bar in $bars) {
        $g.FillRectangle($inkBrush, [float]($bar[0] * $scale), [float]($bar[1] * $scale), [float]($bar[2] * $scale), [float]($bar[3] * $scale))
    }

    # Nib of the pen under the F.
    $nib = New-Object System.Drawing.Drawing2D.GraphicsPath
    $nib.StartFigure()
    $nib.AddLine([float](236 * $scale), [float](290 * $scale), [float](276 * $scale), [float](290 * $scale))
    $nib.AddBezier(
        [float](276 * $scale), [float](290 * $scale),
        [float](308 * $scale), [float](330 * $scale),
        [float](304 * $scale), [float](360 * $scale),
        [float](256 * $scale), [float](420 * $scale)
    )
    $nib.AddBezier(
        [float](256 * $scale), [float](420 * $scale),
        [float](208 * $scale), [float](360 * $scale),
        [float](204 * $scale), [float](330 * $scale),
        [float](236 * $scale), [float](290 * $scale)
    )
    $nib.CloseFigure()
    $g.FillPath($inkBrush, $nib)

    $g.FillEllipse($whiteBrush, [float](246 * $scale), [float](328 * $scale), [float](20 * $scale), [float](20 * $scale))
    $nibPen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, [float][Math]::Max(1.0, 5 * $scale))
    $nibPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $nibPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($nibPen, [float](256 * $scale), [float](348 * $scale), [float](256 * $scale), [float](416 * $scale))

    $basePen = New-Object System.Drawing.Pen($ink, [float][Math]::Max(1.0, 6 * $scale))
    $basePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $basePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($basePen, [float](158 * $scale), [float](434 * $scale), [float](388 * $scale), [float](434 * $scale))

    $stream = New-Object System.IO.MemoryStream
    $bitmap.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)
    $bytes = $stream.ToArray()

    $stream.Dispose()
    $basePen.Dispose()
    $nibPen.Dispose()
    $nib.Dispose()
    $whiteBrush.Dispose()
    $inkBrush.Dispose()
    $pagePen.Dispose()
    $page.Dispose()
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
