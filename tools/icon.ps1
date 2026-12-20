param([string]$Path)
Add-Type -AssemblyName System.Drawing
# Match the in-app pixel landscape at Windows taskbar and Explorer sizes.
$tile = @(
'..############..',
'.##############.',
'####yy##########',
'###yyyy#########',
'###yyyy####g####',
'####yy####ggg###',
'#########ggggg##',
'######ggggggggg#',
'###gggggwwwgggg#',
'##ggggggggwwggg#',
'#ggggggggwwwggg#',
'#ggggggwwwggggg#',
'#gggggwwwgggggg#',
'####wwww########',
'.##############.',
'..############..')
$colors=@{'#'='#215a50';y='#ffd479';g='#a8d6ae';w='#fffbe9'}
$images = foreach($n in 16,32,48,64,128,256) {
    $img=New-Object System.Drawing.Bitmap($n,$n)
    $d=[Drawing.Graphics]::FromImage($img)
    $u=[int]($n/16)
    foreach ($k in $colors.Keys) {
        $b=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($colors[$k]))
        for ($i=0;$i -lt 256;$i++) {
            $x=$i%16
            $y=$i -shr 4
            if ($tile[$y][$x] -eq $k) { $d.FillRectangle($b,$x*$u,$y*$u,$u,$u) }
        }
        $b.Dispose()
    }
    $m=[IO.MemoryStream]::new()
    $img.Save($m,[Drawing.Imaging.ImageFormat]::Png)
    [pscustomobject]@{Size=$n%256;Bytes=$m.ToArray()}
    $d.Dispose(); $img.Dispose(); $m.Dispose()
}
$out=[IO.BinaryWriter]::new([IO.File]::Create($Path))
try {
    $out.Write([uint16]0);$out.Write([uint16]1);$out.Write([uint16]$images.Count)
    $offset=6+16*$images.Count
    foreach ($img in $images) {
        $out.Write([byte]$img.Size); $out.Write([byte]$img.Size)
        $out.Write([uint16]0);$out.Write([uint16]1);$out.Write([uint16]32)
        $out.Write([int]$img.Bytes.Length); $out.Write([int]$offset)
        $offset+=$img.Bytes.Length
    }
    foreach ($img in $images) { $out.Write([byte[]]$img.Bytes) }
} finally { $out.Dispose() }
