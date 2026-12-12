#!/usr/bin/env bash
# Build the 8K (4320x7680) and 4K (2160x3840) versions of the shared "Same planet, different worlds" clip,
# alone and with the CouponDonation ending, from the Real-ESRGAN x4plus frames (see README.md).
#
#   NAT=<original frames>  X4=<x4 frames>  MD5=<framemd5.txt>  SRC=<original clip>  ./assemble8k.sh <out_dir> [step...]
#   steps: stab 8k 8k-end 4k-end 1080-end   (default: all, in that order)
#
# The clip keeps its full picture (4320x7138 at 8K) with black bars to 9:16, exactly like the 1080 version.
# Clip-only files carry the original audio track untouched (stream copy). Ending files use the -14 LUFS mix and the
# 0.4 s wipe from endcap/assemble.sh.
set -euo pipefail
cd "$(dirname "$0")"
OUT=$1; shift
STEPS=${*:-stab 8k 8k-end 4k-end 1080-end}
END=../endcap
ENDV=$END/video-main-8k-60.mp4          # the ending, rendered natively at 8K (endcap: DPR=4 node render.mjs video 60 ...)
ENDA=$END/ending-audio-norm.wav          # its voiceover, -14 LUFS
X=0.4
TAGS="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
# the ending was encoded from RGB screenshots with ffmpeg's default (BT.601) matrix: convert it to BT.709
ENDFIX="scale=in_color_matrix=bt601:in_range=tv:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int"
X265P="aq-mode=3:frame-threads=1:rc-lookahead=12:pools=4:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited"
# frame-threads=1 and a 12-frame lookahead keep an 8K encode with the ending near 8 GB (the 16 GB machine OOMed otherwise)
# <maxrate kbit/s>: a peak cap so each 8K file stays under the 500 MiB the chat accepts (CRF 15 alone made 548-589 MiB)
hevc8k() { echo -c:v libx265 -preset medium -crf 15 -pix_fmt yuv420p10le -profile:v main10 -tag:v hvc1 -x265-params "$X265P:vbv-maxrate=$1:vbv-bufsize=$(( $1 * 2 ))" $TAGS; }
has() { [[ " $STEPS " == *" $1 "* ]]; }

# 1. stabilise (anti-shimmer) + constant 60 fps -> near-lossless 1472x2432 intermediate
if has stab; then python3 -I stabilize_cfr.py "$NAT" "$X4" "$MD5" clip-x4.mkv; fi
N=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 clip-x4.mkv)
D=$(python3 -c "print(f'{$N/60:.6f}')"); OFFS=$(python3 -c "print(f'{$N/60-$X:.6f}')")
echo "clip: $N frames, $D s"
UP8="scale=4320:7138:flags=lanczos+accurate_rnd+full_chroma_int,pad=4320:7680:0:271:black,setsar=1"

K=$((N - 24))                            # first clip frame inside the wipe (0.4 s = 24 frames)
T="settb=1/60,setpts=N/60/TB"

# 8K is encoded in parts of about 8 s (each roughly 10 minutes of work) joined without re-encoding, so a restart of
# the machine loses only the part in progress: rerun the same command and finished parts are kept.
# Each file gets one peak cap (kbit/s) over its whole length, the highest that keeps it under the chat's upload limit
# (400 MiB; it was 500 MiB earlier) with room to spare: 56000 for the clip alone and 49000 with the ending, both about
# 375 MiB. A part averages about 9% above its cap, because each part starts with a full VBV buffer (measured: cap
# 70000 gave 80.5 MB per 505-frame part). The ending is far below either cap, so it stays at CRF 15.
CAP_CLIP=${CAP_CLIP:-56000}; CAP_END=${CAP_END:-49000}
CH=505; PARTS=parts; mkdir -p "$PARTS"
part() {  # <name> <frames> <ffmpeg input and filter args...>
  local name=$1 n=$2 got; shift 2
  [ -f "$PARTS/$name.mp4" ] && return 0
  ffmpeg -y -loglevel error -stats "$@" -frames:v "$n" $(hevc8k $CAP) -an -video_track_timescale 60 "$PARTS/$name.tmp.mp4"
  got=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$PARTS/$name.tmp.mp4")
  [ "$got" = "$n" ] || { echo "part $name has $got frames, expected $n" >&2; exit 1; }
  mv "$PARTS/$name.tmp.mp4" "$PARTS/$name.mp4"; echo "part $name done ($n frames)"
}
CLIPPARTS=()
clip_parts() {  # <name prefix>: clip frames 0..K-1 (everything before the wipe), at the current CAP
  local a=0 i=0 b; CLIPPARTS=()
  while [ $a -lt $K ]; do
    b=$((a + CH)); [ $b -gt $K ] && b=$K
    part "$1-$i" $((b - a)) -i clip-x4.mkv -vf "trim=start_frame=$a:end_frame=$b,$T,$UP8,format=yuv420p10le"
    CLIPPARTS+=("$1-$i"); a=$b; i=$((i + 1))
  done
}
join_parts() {  # <list name> <part...>: writes the concat list
  local l=$PARTS/$1; shift; : > "$l"
  for p in "$@"; do echo "file '$PWD/$PARTS/$p.mp4'" >> "$l"; done
  echo "$l"
}

# 2. clip only, 8K HEVC 10-bit, original audio (stream copy)
if has 8k; then
  CAP=$CAP_CLIP; clip_parts "clip-$CAP"
  part "tail-$CAP" $((N - K)) -i clip-x4.mkv -vf "trim=start_frame=$K:end_frame=$N,$T,$UP8,format=yuv420p10le"
  L=$(join_parts original.txt "${CLIPPARTS[@]}" "tail-$CAP")
  ffmpeg -y -loglevel error -f concat -safe 0 -i "$L" -i "$SRC" -map 0:v -map 1:a -c:v copy -tag:v hvc1 -c:a copy \
    -movflags +faststart "$OUT/same-planet-8k-original-9x16.mp4"
fi

# the -14 LUFS mix for the ending versions: original audio padded/trimmed to the picture, crossfaded into the voiceover
if [ ! -f clip-audio-60.wav ]; then
  read -r I TP LRA TH OFF < <(ffmpeg -hide_banner -i "$SRC" -vn -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 \
    | python3 -c "import sys,json,re; d=json.loads(re.search(r'\{[^{}]*\}', sys.stdin.read(), re.S).group(0)); print(d['input_i'], d['input_tp'], d['input_lra'], d['input_thresh'], d['target_offset'])")
  ffmpeg -y -loglevel error -i "$SRC" -vn -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$I:measured_TP=$TP:measured_LRA=$LRA:measured_thresh=$TH:offset=$OFF:linear=true,aresample=48000,apad,atrim=0:$D" -ac 2 clip-audio-60.wav
fi
AMIX="[4:a][5:a]acrossfade=d=$X:c1=tri:c2=tri[au]"

# clip + ending. Built as three parts joined in order (clip | 0.4 s wipe | ending) so ffmpeg never holds ending frames
# while it waits for the wipe: a single xfade over the whole clip queued ~200 MB 8K frames until it ran out of memory.
#   with_ending <clip filter> <ending filter> <pix_fmt> <out> <encoder args...>
with_ending() {
  local CF=$1 EF=$2 PF=$3 O=$4; shift 4
  ffmpeg -y -loglevel error -stats -i clip-x4.mkv -i clip-x4.mkv -threads 1 -i "$ENDV" -threads 1 -i "$ENDV" -i clip-audio-60.wav -i "$ENDA" -filter_complex \
    "[0:v]trim=end_frame=$K,$T,$CF,format=$PF[p1];[1:v]trim=start_frame=$K,$T,$CF,format=yuv444p10le[c2];[2:v]trim=end_frame=24,$T,$ENDFIX,$EF,setsar=1,format=yuv444p10le[e2];[c2][e2]xfade=transition=wipeup:duration=$X:offset=0,format=$PF[p2];[3:v]trim=start_frame=24,$T,$ENDFIX,$EF,setsar=1,format=$PF[p3];[p1][p2][p3]concat=n=3:v=1:a=0,$T[v];$AMIX" \
    -map "[v]" -map "[au]" "$@" -r 60 -c:a aac -b:a 320k -ar 48000 -movflags +faststart "$O"
}

# 3. clip + ending, 8K HEVC 10-bit: its own clip parts, the wipe, and the ending in two parts
if has 8k-end; then
  CAP=$CAP_END; clip_parts "clip-$CAP"
  part "wipe-$CAP" 24 -i clip-x4.mkv -i "$ENDV" -filter_complex \
    "[0:v]trim=start_frame=$K:end_frame=$N,$T,$UP8,format=yuv444p10le[c];[1:v]trim=end_frame=24,$T,$ENDFIX,setsar=1,format=yuv444p10le[e];[c][e]xfade=transition=wipeup:duration=$X:offset=0,format=yuv420p10le[v]" -map "[v]"
  EN=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$ENDV")
  EM=$(( (24 + EN) / 2 ))
  part "end-$CAP-0" $((EM - 24)) -i "$ENDV" -vf "trim=start_frame=24:end_frame=$EM,$T,$ENDFIX,setsar=1,format=yuv420p10le"
  part "end-$CAP-1" $((EN - EM)) -i "$ENDV" -vf "trim=start_frame=$EM:end_frame=$EN,$T,$ENDFIX,setsar=1,format=yuv420p10le"
  L=$(join_parts with-ending.txt "${CLIPPARTS[@]}" "wipe-$CAP" "end-$CAP-0" "end-$CAP-1")
  ffmpeg -y -loglevel error -f concat -safe 0 -i "$L" -i clip-audio-60.wav -i "$ENDA" -filter_complex \
    "[1:a][2:a]acrossfade=d=$X:c1=tri:c2=tri[au]" -map 0:v -map "[au]" -c:v copy -tag:v hvc1 \
    -c:a aac -b:a 320k -ar 48000 -movflags +faststart "$OUT/same-planet-8k-with-ending-9x16.mp4"
fi

# 4./5. clip + ending, 4K and 1080p H.264 8-bit (plays everywhere; for posting)
h264() {  # <width> <content height> <pad top> <crf> <level> <maxrate> <out>
  local S="flags=lanczos+accurate_rnd+full_chroma_int"
  with_ending "scale=$1:$2:$S,pad=$1:$(($1*16/9)):0:$3:black,setsar=1" "scale=$1:$(($1*16/9)):$S" yuv420p "$7" \
    -c:v libx264 -preset slow -crf "$4" -profile:v high -level "$5" -maxrate "$6" -bufsize "$6" $TAGS
}
if has 4k-end; then h264 2160 3568 136 16 5.2 60M "$OUT/same-planet-4k-with-ending-9x16.mp4"; fi
if has 1080-end; then h264 1080 1784 68 18 4.2 12M "$OUT/same-planet-hd-with-ending-9x16.mp4"; fi

for f in "$OUT"/same-planet-8k-original-9x16.mp4 "$OUT"/same-planet-8k-with-ending-9x16.mp4 "$OUT"/same-planet-4k-with-ending-9x16.mp4 "$OUT"/same-planet-hd-with-ending-9x16.mp4; do
  [ -f "$f" ] && ffprobe -v error -show_entries format=duration,size,bit_rate -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt -of compact "$f"
done
echo ASSEMBLED
