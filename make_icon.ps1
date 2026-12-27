$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$res = Join-Path $root 'android\app\src\main\res'
$lime = [System.Drawing.Color]::FromArgb(186, 255, 99)
$dark = [System.Drawing.Color]::FromArgb(23, 32, 18)
$densities = @(
    @{ Name = 'mdpi'; Scale = 1 },
    @{ Name = 'hdpi'; Scale = 1.5 },
    @{ Name = 'xhdpi'; Scale = 2 },
    @{ Name = 'xxhdpi'; Scale = 3 },
    @{ Name = 'xxxhdpi'; Scale = 4 }
)

function Draw-DroneMark {
    param(
        [System.Drawing.Graphics] $Graphics,
        [int] $Size,
        [System.Drawing.Color] $Color
    )
    $Graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $pen = [System.Drawing.Pen]::new($Color, [single]($Size * 0.065))
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $brush = [System.Drawing.SolidBrush]::new($Color)
    $cx = [single]($Size * 0.5)
    $cy = [single]($Size * 0.5)
    $r = [single]($Size * 0.27)
    $rotors = @(
        @([single]($Size * 0.25), [single]($Size * 0.25)),
        @([single]($Size * 0.75), [single]($Size * 0.25)),
        @([single]($Size * 0.25), [single]($Size * 0.75)),
        @([single]($Size * 0.75), [single]($Size * 0.75))
    )
    foreach ($rotor in $rotors) {
        $Graphics.DrawLine($pen, $cx, $cy, $rotor[0], $rotor[1])
        $d = [single]($Size * 0.2)
        $Graphics.DrawEllipse($pen, [single]($rotor[0] - $d / 2), [single]($rotor[1] - $d / 2), $d, $d)
        $hub = [single]($Size * 0.045)
        $Graphics.FillEllipse($brush, [single]($rotor[0] - $hub / 2), [single]($rotor[1] - $hub / 2), $hub, $hub)
    }
    $rounded = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $bodyX = [single]($cx - $r / 2)
    $bodyY = [single]($cy - $r / 2)
    $corner = [single]($Size * 0.045)
    $rounded.AddArc($bodyX, $bodyY, $corner * 2, $corner * 2, 180, 90)
    $rounded.AddArc($bodyX + $r - $corner * 2, $bodyY, $corner * 2, $corner * 2, 270, 90)
    $rounded.AddArc($bodyX + $r - $corner * 2, $bodyY + $r - $corner * 2, $corner * 2, $corner * 2, 0, 90)
    $rounded.AddArc($bodyX, $bodyY + $r - $corner * 2, $corner * 2, $corner * 2, 90, 90)
    $rounded.CloseFigure()
    $Graphics.FillPath($brush, $rounded)
    $rounded.Dispose()
    $brush.Dispose()
    $pen.Dispose()
}

foreach ($density in $densities) {
    $folder = Join-Path $res "mipmap-$($density.Name)"
    New-Item -ItemType Directory -Force -Path $folder | Out-Null
    $iconSize = [int](48 * $density.Scale)

    foreach ($kind in @('ic_launcher', 'ic_launcher_round')) {
        $bitmap = [System.Drawing.Bitmap]::new($iconSize, $iconSize)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        if ($kind -eq 'ic_launcher_round') {
            $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
            $bg = [System.Drawing.SolidBrush]::new($lime)
            $graphics.FillEllipse($bg, 0, 0, $iconSize - 1, $iconSize - 1)
            $bg.Dispose()
        } else {
            $graphics.Clear($lime)
        }
        Draw-DroneMark -Graphics $graphics -Size $iconSize -Color $dark
        $bitmap.Save((Join-Path $folder "$kind.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $graphics.Dispose()
        $bitmap.Dispose()
    }

    $foregroundSize = [int](108 * $density.Scale)
    $foreground = [System.Drawing.Bitmap]::new($foregroundSize, $foregroundSize)
    $foregroundGraphics = [System.Drawing.Graphics]::FromImage($foreground)
    $foregroundGraphics.Clear([System.Drawing.Color]::Transparent)
    Draw-DroneMark -Graphics $foregroundGraphics -Size $foregroundSize -Color $dark
    $foreground.Save((Join-Path $folder 'ic_launcher_foreground.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    $foregroundGraphics.Dispose()
    $foreground.Dispose()
}

Write-Host 'Generated FPV Lab launcher icons.'
