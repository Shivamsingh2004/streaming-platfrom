#!/bin/bash
STREAM_KEY=${1:-"default"}
RTMP_INPUT="rtmp://stream-server/live/${STREAM_KEY}"
OUTPUT_DIR="/tmp/hls/${STREAM_KEY}"

mkdir -p "${OUTPUT_DIR}"

echo "Starting transcoding for stream key: ${STREAM_KEY}"
echo "Input: ${RTMP_INPUT}"

ffmpeg -i "${RTMP_INPUT}" \
  -filter_complex \
    "[v:0]split=3[vlow][vmid][vhigh];\
     [vlow]scale=854:480[vlow_out];\
     [vmid]scale=1280:720[vmid_out];\
     [vhigh]scale=1920:1080[vhigh_out]" \
  -map "[vlow_out]" -map a:0 \
  -c:v:0 libx264 -preset veryfast -b:v:0 1400k -maxrate:v:0 1600k -bufsize:v:0 2800k \
  -c:a:0 aac -b:a:0 128k \
  -map "[vmid_out]" -map a:0 \
  -c:v:1 libx264 -preset veryfast -b:v:1 2800k -maxrate:v:1 3200k -bufsize:v:1 5600k \
  -c:a:1 aac -b:a:1 128k \
  -map "[vhigh_out]" -map a:0 \
  -c:v:2 libx264 -preset veryfast -b:v:2 5000k -maxrate:v:2 5500k -bufsize:v:2 10000k \
  -c:a:2 aac -b:a:2 192k \
  -f hls \
  -hls_time 4 \
  -hls_list_size 10 \
  -hls_flags delete_segments+append_list \
  -hls_segment_filename "${OUTPUT_DIR}/seg_%v_%03d.ts" \
  -master_pl_name "index.m3u8" \
  -var_stream_map "v:0,a:0,name:480p v:1,a:1,name:720p v:2,a:2,name:1080p" \
  "${OUTPUT_DIR}/%v/index.m3u8"
