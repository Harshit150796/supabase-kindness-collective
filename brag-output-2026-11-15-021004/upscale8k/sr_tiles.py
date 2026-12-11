"""x4 one image of any size in overlapping tiles (OpenVINO bf16). Alpha, if any, goes through the model too, as grey.
Usage: sr_tiles.py <model.onnx> <in> <out.png> [tile=192] [pad=16]"""
import sys, numpy as np, openvino as ov
from PIL import Image
mp, src, dst = sys.argv[1:4]
T = int(sys.argv[4]) if len(sys.argv) > 4 else 192
P = int(sys.argv[5]) if len(sys.argv) > 5 else 16
core = ov.Core(); m = core.read_model(mp)
m.reshape({'input': [1, 3, T + 2 * P, T + 2 * P]})
c = core.compile_model(m, 'CPU', {'INFERENCE_PRECISION_HINT': 'bf16'}); r = c.create_infer_request()
def up(a):  # a: HxWx3 float 0..1
    H, W, _ = a.shape
    ap = np.pad(a, ((P, P + T), (P, P + T), (0, 0)), mode='reflect')
    out = np.zeros((H * 4, W * 4, 3), np.float32)
    for y in range(0, H, T):
        for x in range(0, W, T):
            tile = ap[y:y + T + 2 * P, x:x + T + 2 * P].transpose(2, 0, 1)[None].copy()
            o = r.infer({'input': tile})[c.output(0)][0].transpose(1, 2, 0)[P * 4:(P + T) * 4, P * 4:(P + T) * 4]
            h, w = min(T, H - y) * 4, min(T, W - x) * 4
            out[y * 4:y * 4 + h, x * 4:x * 4 + w] = o[:h, :w]
    return np.clip(out, 0, 1)
im = Image.open(src); has_a = im.mode in ('RGBA', 'LA') or 'transparency' in im.info
im = im.convert('RGBA' if has_a else 'RGB'); a = np.asarray(im, np.float32) / 255
rgb = up(a[..., :3])
if has_a:
    al = up(np.repeat(a[..., 3:4], 3, 2)).mean(2, keepdims=True)
    res = np.concatenate([rgb, al], 2); mode = 'RGBA'
else:
    res = rgb; mode = 'RGB'
Image.fromarray((res * 255 + .5).astype(np.uint8), mode).save(dst)
print(dst, Image.open(dst).size)
