# 8K upscale of the shared "Same planet, different worlds" clip

The source is the WhatsApp copy of the clip: 368×608, H.264 at about 0.9 Mbit/s, 3,226 frames with variable timing (about 60 fps).
Nothing in the picture is cut, reordered or regraded. Only resolution and compression damage are treated.

## What happens to every frame

1. **All 3,226 frames are decoded** losslessly, using their BT.709 colours.
2. **Each frame is upscaled 4× (to 1472×2432) with Real-ESRGAN x4plus.**
   - This is the full 23-block RRDBNet model.
   - It is rebuilt as ONNX from the published weights by `build_rrdb.py` and `pthload.py`, with no PyTorch.
   - It runs through OpenVINO in bf16 on the CPU's AMX units (`sr_all.py`, about 5–8 s per frame).
   - On test frames with faces, captions and food it beat:
     - `realesr-general-x4v3`: halos around edges.
     - GAN/ESRNet weight blends: colour shifts.

   No face restoration (GFPGAN, CodeFormer) is used, because those models replace real people's faces with invented ones.
3. **Anti-shimmer** (`stab.py`):
   - Where the *original* frame did not change, the upscaled frame is blended with the previous one, so AI texture cannot flicker from frame to frame.
   - Where the original moved, the new frame is used as it is, so nothing ghosts.
   - Measured on a 36-frame test: shimmer in still areas fell 42%, and 98% of the fine detail was kept.

   Pre-denoising the input made shimmer worse, so the input goes in untouched.
4. **Constant 60 fps** (`stabilize_cfr.py`): the clip's jittery timestamps are mapped to a steady 60 fps.
   - About 200 frames sit between two 60 fps ticks.
   - Each of them is a near-identical repeat of a neighbouring frame, so no motion is lost.
5. **8K**: Lanczos resampling to 4320×7138, with black bars to 4320×7680 (9:16).
   - The output is HEVC Main10 (10-bit, BT.709 tags, `hvc1` for Apple players).
   - Lanczos was compared with spline and bicubic on caption text. It was the sharpest, with no visible ringing.
   - It is encoded in parts of about 8 s (`upscale8k/parts/`) and joined without re-encoding.
     - A machine restart loses only the part in progress: rerun the same command.
     - Joins were checked frame by frame against a single-pass encode: no dropped, repeated or shifted frames.
   - CRF 15 with one peak cap per file keeps each under the chat's 400 MiB upload limit, at about 375 MiB.
     - Clip alone: 56 Mbit/s. With the ending: 49 Mbit/s, on its own clip parts so quality stays even.
     - The ending is well below either cap, so it stays at full CRF 15 quality.
     - The uncapped CRF 15 masters (`*-master.mp4`, 548 and 589 MiB) are kept alongside.

## The ending

The CouponDonation ending (`../endcap`) is not upscaled. It is rendered natively at 8K:

```
DPR=4 ORIGIN=http://127.0.0.1:5177 CUT=main node render.mjs video 60 video-main-8k-60.mp4
```

- The logo is a 4× Real-ESRGAN copy of `public/brand/logo-256.webp` (`endcap/composition/logo-1024.png`), with its edges cleaned.
- The site screenshots are not AI-upscaled. On flat UI tints the model washed out colours and left tile seams.
- The ending's frames were encoded with ffmpeg's default BT.601 matrix. `assemble8k.sh` converts them to BT.709, so the brand greens stay exact.

## Commands

```
# 1. frames (scratch): every frame, in order, plus each frame's timestamp
ffmpeg -i src.mp4 -map 0:v -vsync passthrough -start_number 0 frames/%05d.png
ffmpeg -i src.mp4 -map 0:v -vsync passthrough -f framemd5 framemd5.txt
# 2. model, then upscale (resumable: rerun after any interruption)
python3 -I build_rrdb.py RealESRGAN_x4plus.pth RealESRNet_x4plus.pth 1.0 rrdb-a1.0.onnx
python3 -I sr_all.py rrdb-a1.0.onnx frames x4
# 3. everything else
NAT=frames X4=x4 MD5=framemd5.txt SRC=src.mp4 ./assemble8k.sh ..
```

Get the weights from the Real-ESRGAN GitHub releases:

- `RealESRGAN_x4plus.pth` is in v0.1.0.
- `RealESRNet_x4plus.pth` is in v0.1.1.

The 8K and 4K files are far over GitHub's 100 MB limit, so they are delivered directly and not committed.
