"""Rebuild Real-ESRGAN's RRDBNet x4 (23 RRDB blocks, 64 features, 32 growth) as an ONNX graph from the published .pth,
without torch. ALPHA blends the GAN weights with the PSNR-trained RealESRNet weights (ESRGAN's network interpolation):
1.0 = pure GAN (sharpest, most invented texture), 0.0 = pure ESRNet (faithful, softer).
Usage: python3 -I build_rrdb.py <RealESRGAN_x4plus.pth> <RealESRNet_x4plus.pth> <alpha> <out.onnx>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, onnx
from onnx import helper, TensorProto, numpy_helper
from pthload import load_pth

a, b, alpha, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
A, B = load_pth(a), load_pth(b)
W = {k: (alpha * A[k].astype(np.float32) + (1 - alpha) * B[k].astype(np.float32)).astype(np.float32) for k in A}
inits, nodes = [], []
n = [0]
def conv(x, name, act=True):
    inits.extend([numpy_helper.from_array(W[f'{name}.weight'], f'{name}.weight'), numpy_helper.from_array(W[f'{name}.bias'], f'{name}.bias')])
    n[0] += 1; y = f'{name}_o'
    nodes.append(helper.make_node('Conv', [x, f'{name}.weight', f'{name}.bias'], [y], pads=[1, 1, 1, 1], kernel_shape=[3, 3]))
    if act:
        nodes.append(helper.make_node('LeakyRelu', [y], [y + '_a'], alpha=0.2)); y += '_a'
    return y
inits.append(numpy_helper.from_array(np.array(0.2, np.float32), 'k02'))
def scaled_add(x, res, tag):
    nodes.append(helper.make_node('Mul', [x, 'k02'], [tag + '_m']))
    nodes.append(helper.make_node('Add', [tag + '_m', res], [tag]))
    return tag
def rdb(x, p):
    feats = [x]
    for j in range(1, 6):
        inp = feats[0] if len(feats) == 1 else None
        if inp is None:
            inp = f'{p}.cat{j}'; nodes.append(helper.make_node('Concat', feats, [inp], axis=1))
        y = conv(inp, f'{p}.conv{j}', act=j < 5)
        feats.append(y)
    return scaled_add(feats[-1], x, f'{p}_out')
feat = conv('input', 'conv_first', act=False)
x = feat
nb = 1 + max(int(k.split('.')[1]) for k in W if k.startswith('body.'))
for i in range(nb):
    y = x
    for r in (1, 2, 3):
        y = rdb(y, f'body.{i}.rdb{r}')
    x = scaled_add(y, x, f'rrdb{i}')
bf = conv(x, 'conv_body', act=False)
nodes.append(helper.make_node('Add', [feat, bf], ['trunk']))
inits.append(numpy_helper.from_array(np.array([1, 1, 2, 2], np.float32), 'sc2'))
nodes.append(helper.make_node('Resize', ['trunk', '', 'sc2'], ['u1'], mode='nearest'))
y = conv('u1', 'conv_up1')
nodes.append(helper.make_node('Resize', [y, '', 'sc2'], ['u2'], mode='nearest'))
y = conv('u2', 'conv_up2')
y = conv(y, 'conv_hr')
y = conv(y, 'conv_last', act=False)
nodes.append(helper.make_node('Identity', [y], ['output']))
g = helper.make_graph(nodes, 'rrdb', [helper.make_tensor_value_info('input', TensorProto.FLOAT, [1, 3, None, None])],
                      [helper.make_tensor_value_info('output', TensorProto.FLOAT, [1, 3, None, None])], inits)
m = helper.make_model(g, opset_imports=[helper.make_opsetid('', 17)]); m.ir_version = 8
onnx.checker.check_model(m); onnx.save(m, out)
print('rrdb blocks', nb, 'convs', n[0], 'alpha', alpha, '->', out)
