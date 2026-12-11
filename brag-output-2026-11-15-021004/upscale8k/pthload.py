"""Read a PyTorch .pth state dict into numpy arrays without torch."""
import zipfile, pickle, io
import numpy as np

def load_pth(path):
    zf = zipfile.ZipFile(path)
    names = zf.namelist()
    root = names[0].split('/')[0]
    class Storage:
        def __init__(self, dtype, key): self.dtype, self.key = dtype, key
    def rebuild(storage, offset, size, stride, *a):
        raw = zf.read(f'{root}/data/{storage.key}')
        arr = np.frombuffer(raw, dtype=storage.dtype)
        n = int(np.prod(size)) if len(size) else 1
        return np.lib.stride_tricks.as_strided(arr[offset:], shape=size, strides=[s * arr.itemsize for s in stride]).copy() if n else np.zeros(size, storage.dtype)
    class U(pickle.Unpickler):
        def find_class(self, mod, name):
            if name == '_rebuild_tensor_v2': return rebuild
            if name == 'FloatStorage': return np.float32
            if name == 'HalfStorage': return np.float16
            if mod == 'collections' and name == 'OrderedDict':
                import collections; return collections.OrderedDict
            if name == '_rebuild_parameter': return lambda d, *a: d
            raise pickle.UnpicklingError(f'{mod}.{name}')
        def persistent_load(self, pid):
            _, dtype, key, loc, n = pid
            return Storage(dtype if isinstance(dtype, type) and dtype in (np.float32, np.float16) else np.float32, key)
    obj = U(io.BytesIO(zf.read(f'{root}/data.pkl'))).load()
    return obj.get('params_ema', obj.get('params', obj))

