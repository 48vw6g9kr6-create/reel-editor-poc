#!/usr/bin/env bash
# PoC用ダミーセグメント生成（ネイティブffmpeg。Claude側の生成工程を模す）
# 固定パラメータ：PoC指示書 第4章
set -euo pipefail
OUT="${1:?output dir}"
FONT="${2:?font file}"
mkdir -p "$OUT"
COLORS=(c0392b d35400 f39c12 16a085 27ae60 2980b9 8e44ad 2c3e50 7f8c8d e84393 00b894 0984e3 6c5ce7 fdcb6e e17055 00cec9 b33939 218c74 40407a 84817a)
for i in $(seq 1 20); do
  n=$(printf "%02d" "$i")
  col=${COLORS[$((i-1))]}
  freq=$((200 + i * 37))
  # カットごとに音量を変える（-6〜+3dB）。loudnormが意味を持つように元は-16より小さめ（約-19〜-28 LUFS）
  vol=$(( (i % 4) * 3 - 6 ))
  ffmpeg -hide_banner -loglevel error -y \
    -f lavfi -i "color=c=0x${col}:s=1080x1920:r=30:d=3" \
    -f lavfi -i "sine=f=${freq}:sample_rate=48000:d=3" \
    -f lavfi -i "anoisesrc=color=pink:sample_rate=48000:amplitude=0.08:d=3:seed=${i}" \
    -filter_complex "[0:v]noise=alls=5:allf=t,drawbox=x='mod(t*400\,1080)':y=900:w=120:h=120:color=white@0.85:t=fill,drawtext=fontfile=${FONT}:text='CUT ${n}':fontsize=160:fontcolor=white:borderw=6:bordercolor=black:x=(w-tw)/2:y=360,drawtext=fontfile=${FONT}:text='F %{frame_num}':fontsize=90:fontcolor=white:borderw=4:bordercolor=black:x=(w-tw)/2:y=620,format=yuv420p[v];[1:a][2:a]amix=inputs=2:normalize=0,volume=$((vol+3))dB,aformat=channel_layouts=stereo[a]" \
    -map "[v]" -map "[a]" -t 3 \
    -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 \
    -r 30 -fps_mode cfr -g 30 -keyint_min 30 -sc_threshold 0 \
    -c:a aac -profile:a aac_low -ar 48000 -ac 2 -b:a 128k \
    -video_track_timescale 15360 -movflags +faststart \
    "$OUT/seg${n}.mp4"
done
echo done
