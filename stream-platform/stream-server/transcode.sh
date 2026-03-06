#!/usr/bin/env bash
# =============================================================================
# transcode.sh – FFmpeg HLS transcoding helper
#
# This script is executed by the Docker ENTRYPOINT or by the Nginx exec
# directive whenever a new RTMP stream arrives.
#
# Usage:
#   ./transcode.sh <stream_name>
#
# Environment variables:
#   RTMP_URL   – source RTMP URL (default: rtmp://localhost:1935/live)
#   HLS_DIR    – output directory for HLS files (default: /tmp/hls)
# =============================================================================

set -euo pipefail

STREAM_NAME="${1:?Usage: transcode.sh <stream_name>}"
RTMP_URL="${RTMP_URL:-rtmp://localhost:1935/live}"
HLS_DIR="${HLS_DIR:-/tmp/hls}"

INPUT_URL="${RTMP_URL}/${STREAM_NAME}"
OUTPUT_DIR="${HLS_DIR}/${STREAM_NAME}"

mkdir -p "${OUTPUT_DIR}"

echo "Starting transcode: ${INPUT_URL} → ${OUTPUT_DIR}"

# -----------------------------------------------------------------------------
# FFmpeg command
#
# Input
#   -i <rtmp>          Live RTMP source
#
# For each quality ladder we output:
#   -map 0             Use all input streams
#   -b:v <rate>        Video bitrate
#   -vf scale=<W>:<H>  Resize
#   -b:a <rate>        Audio bitrate
#   -f hls             HLS muxer
#   -hls_time 2        Segment duration in seconds (shorter = lower latency)
#   -hls_list_size 6   Keep only last 6 segments in the playlist (rolling window)
#   -hls_flags         delete_segments  – remove old .ts files to save disk space
#                      append_list      – keep updating the same .m3u8 file
# -----------------------------------------------------------------------------
ffmpeg -y \
  -i "${INPUT_URL}" \
  \
  -map 0 -c:v libx264 -preset veryfast -tune zerolatency \
  -b:v 4000k -maxrate 4200k -bufsize 8000k \
  -vf "scale=1920:1080" \
  -c:a aac -b:a 192k -ac 2 \
  -f hls -hls_time 2 -hls_list_size 6 \
  -hls_flags delete_segments+append_list \
  -hls_segment_filename "${OUTPUT_DIR}/1080p_%05d.ts" \
  "${OUTPUT_DIR}/1080p.m3u8" \
  \
  -map 0 -c:v libx264 -preset veryfast -tune zerolatency \
  -b:v 2500k -maxrate 2800k -bufsize 5000k \
  -vf "scale=1280:720" \
  -c:a aac -b:a 128k -ac 2 \
  -f hls -hls_time 2 -hls_list_size 6 \
  -hls_flags delete_segments+append_list \
  -hls_segment_filename "${OUTPUT_DIR}/720p_%05d.ts" \
  "${OUTPUT_DIR}/720p.m3u8" \
  \
  -map 0 -c:v libx264 -preset veryfast -tune zerolatency \
  -b:v 1000k -maxrate 1200k -bufsize 2000k \
  -vf "scale=854:480" \
  -c:a aac -b:a 96k -ac 2 \
  -f hls -hls_time 2 -hls_list_size 6 \
  -hls_flags delete_segments+append_list \
  -hls_segment_filename "${OUTPUT_DIR}/480p_%05d.ts" \
  "${OUTPUT_DIR}/480p.m3u8"

# -----------------------------------------------------------------------------
# After all quality levels are written, build the adaptive master playlist
# so Video.js / HLS.js can perform Adaptive Bitrate (ABR) switching.
# -----------------------------------------------------------------------------
cat > "${OUTPUT_DIR}/index.m3u8" << 'MASTER'
#EXTM3U
#EXT-X-VERSION:3

#EXT-X-STREAM-INF:BANDWIDTH=4200000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2"
1080p.m3u8

#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2"
720p.m3u8

#EXT-X-STREAM-INF:BANDWIDTH=1200000,RESOLUTION=854x480,CODECS="avc1.64001e,mp4a.40.2"
480p.m3u8
MASTER

echo "HLS segments written to ${OUTPUT_DIR}"
