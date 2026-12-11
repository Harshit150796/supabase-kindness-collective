"""Motion-adaptive temporal stabiliser for upscaled frames. Where the ORIGINAL low-res frame did not change (compression
noise only), the upscaled frame is blended with the previous stabilised one, so AI texture cannot shimmer; where the
original moved, the new frame is used as it is (no ghosting). The motion decision is made on the original pixels."""
import numpy as np
from scipy import ndimage
class Stab:
    def __init__(self, k=0.6, lo=2.0, hi=6.0):
        self.k, self.lo, self.hi = k, lo, hi; self.prev_in = None; self.prev_out = None
    def __call__(self, lowres, up):  # lowres HxWx3 uint8 original, up (4H)x(4W)x3 float32
        if self.prev_in is None:
            self.prev_in, self.prev_out = lowres.astype(np.float32), up; return up
        cur = lowres.astype(np.float32)
        d = np.abs(cur - self.prev_in).max(2)              # per-pixel change in the original (0..255)
        d = ndimage.maximum_filter(d, 3)                     # be conservative around moving edges
        d = ndimage.gaussian_filter(d, 1.0)
        w = self.k * np.clip((self.hi - d) / (self.hi - self.lo), 0, 1)   # 1 = static, 0 = moving
        w = np.repeat(np.repeat(w, 4, 0), 4, 1)[..., None]
        w = ndimage.uniform_filter(w, (5, 5, 1)) if w.shape[0] < 4000 else w
        out = up + w * (self.prev_out - up)
        self.prev_in, self.prev_out = cur, out
        return out
