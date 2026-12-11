"""Turn the upscaled frames into one steady 60 fps stream (1472x2432, 10-bit 4:4:4, near-lossless) for the 8K/4K encodes.
- Every original frame keeps its own upscaled picture; the original's variable timing is mapped to a constant 60 fps
  (each output frame shows the latest original frame at that moment, as a player would).
- Stab (stab.py) blends away AI texture shimmer only where the ORIGINAL frame did not change.
Usage: python3 -I stabilize_cfr.py <native_frames_dir> <x4_dir> <framemd5.txt> <out.mkv>"""
import sys, os, subprocess, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stab import Stab
nat, x4, md5, out = sys.argv[1:5]
pts = [int(l.split(',')[2]) for l in open(md5) if not l.startswith('#')]   # 1/120 s
files = sorted(f for f in os.listdir(nat) if f.endswith('.png'))
assert len(files) == len(pts), (len(files), len(pts))
dur = (pts[-1] + 2) / 120                       # last frame lasts one 60 fps tick
N = round(dur * 60)
# output frame n shows source i = last frame with pts <= n/60 (+ half a 120 Hz tick)
src_t = np.array(pts) / 120
idx = np.searchsorted(src_t, np.arange(N) / 60 + 1 / 240, side='right') - 1
counts = np.bincount(np.clip(idx, 0, len(files) - 1), minlength=len(files))
print(f'{len(files)} source frames -> {N} output frames at 60 fps ({N / 60:.3f} s); unused sources {int((counts == 0).sum())}', flush=True)
w, h = Image.open(os.path.join(x4, files[0])).size
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', '60', '-i', '-',
                       '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv444p10le',
                       '-c:v', 'libx264', '-preset', 'medium', '-crf', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709',
                       '-color_trc', 'bt709', '-color_range', 'tv', out], stdin=subprocess.PIPE)
st = Stab(k=0.6, lo=2.0, hi=6.0)
for i, f in enumerate(files):
    low = np.asarray(Image.open(os.path.join(nat, f)).convert('RGB'))
    up = np.asarray(Image.open(os.path.join(x4, f)).convert('RGB'), np.float32)
    o = st(low, up)                                  # stabilise every source frame, in order
    if counts[i]:
        b = (np.clip(o, 0, 255) + 0.5).astype(np.uint8).tobytes()
        for _ in range(counts[i]): ff.stdin.write(b)
    if i % 200 == 0: print(f'{i}/{len(files)}', flush=True)
ff.stdin.close(); assert ff.wait() == 0
print('STAB-DONE', out, flush=True)
