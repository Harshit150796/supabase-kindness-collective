"""Upscale every frame x4 with Real-ESRGAN x4plus through OpenVINO bf16 (AMX). A writer thread saves PNGs while the
next frame runs. Resumable: frames already in out_dir are skipped; writes are atomic. Usage: sr_all.py <model.onnx> <in_dir> <out_dir>"""
import sys, os, time, threading, queue, numpy as np, openvino as ov
from PIL import Image
mp, ind, outd = sys.argv[1:4]
os.makedirs(outd, exist_ok=True)
todo = [f for f in sorted(os.listdir(ind)) if f.endswith('.png') and not os.path.exists(os.path.join(outd, f))]
print(f'{len(todo)} frames to do', flush=True)
q = queue.Queue(maxsize=3)
def writer():
    while True:
        item = q.get()
        if item is None: break
        f, arr = item
        o = os.path.join(outd, f)
        Image.fromarray(arr).save(o + '.tmp', format='PNG', compress_level=3)
        os.replace(o + '.tmp', o)
th = threading.Thread(target=writer); th.start()
core = ov.Core(); m = core.read_model(mp); shape = None; t0 = time.time()
for i, f in enumerate(todo, 1):
    x = (np.asarray(Image.open(os.path.join(ind, f)).convert('RGB'), np.float32) / 255).transpose(2, 0, 1)[None].copy()
    if x.shape != shape:
        m.reshape({'input': list(x.shape)}); c = core.compile_model(m, 'CPU', {'INFERENCE_PRECISION_HINT': 'bf16'}); r = c.create_infer_request(); shape = x.shape
    y = r.infer({'input': x})[c.output(0)][0]
    q.put((f, (np.clip(y.transpose(1, 2, 0), 0, 1) * 255 + .5).astype(np.uint8)))
    if i % 20 == 0 or i == len(todo):
        el = time.time() - t0
        print(f'{i}/{len(todo)} {el / i:.2f}s/frame, ~{(len(todo) - i) * el / i / 60:.0f} min left', flush=True)
q.put(None); th.join(); print('SR-ALL-DONE', flush=True)
