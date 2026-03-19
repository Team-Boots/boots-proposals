#!/bin/bash
# optimize-videos.sh — Compress Loom recordings for the Boots landing page
#
# Usage:
#   ./optimize-videos.sh <input.mp4> <output-name>
#
# Examples:
#   ./optimize-videos.sh ~/Movies/hero-recording.mp4 hero-demo
#   ./optimize-videos.sh ~/Downloads/onboarding-loom.mp4 onboarding-demo
#
# Output goes to: public/videos/<output-name>.mp4

set -euo pipefail

if [ $# -lt 2 ]; then
  echo ""
  echo "Usage: ./optimize-videos.sh <input.mp4> <output-name>"
  echo ""
  echo "Examples:"
  echo "  ./optimize-videos.sh ~/Movies/hero-recording.mp4 hero-demo"
  echo "  ./optimize-videos.sh ~/Downloads/onboarding-loom.mp4 onboarding-demo"
  echo ""
  exit 1
fi

INPUT="$1"
OUTPUT_NAME="$2"
OUTPUT_DIR="public/videos"
OUTPUT_PATH="${OUTPUT_DIR}/${OUTPUT_NAME}.mp4"

if [ ! -f "$INPUT" ]; then
  echo "Error: Input file not found: $INPUT"
  exit 1
fi

# Show input file info
echo "Input:  $INPUT"
INPUT_SIZE=$(du -h "$INPUT" | cut -f1)
echo "Size:   $INPUT_SIZE"
echo ""

# Get input dimensions for info
INPUT_INFO=$(ffprobe -v quiet -select_streams v:0 -show_entries stream=width,height,duration -of csv=p=0 "$INPUT" 2>/dev/null || echo "unknown")
echo "Source: $INPUT_INFO"
echo ""

echo "Optimizing..."
echo "  - Scaling to 1280px wide (720p)"
echo "  - H.264 codec, CRF 28"
echo "  - Stripping audio"
echo "  - Output: $OUTPUT_PATH"
echo ""

ffmpeg -y -i "$INPUT" \
  -vf "scale=1280:-2" \
  -vcodec libx264 \
  -crf 28 \
  -preset slow \
  -profile:v main \
  -pix_fmt yuv420p \
  -movflags +faststart \
  -an \
  "$OUTPUT_PATH"

OUTPUT_SIZE=$(du -h "$OUTPUT_PATH" | cut -f1)
echo ""
echo "Done!"
echo "  Output: $OUTPUT_PATH"
echo "  Size:   $INPUT_SIZE → $OUTPUT_SIZE"
echo ""

# Warn if over 5MB
OUTPUT_BYTES=$(stat -f%z "$OUTPUT_PATH" 2>/dev/null || stat -c%s "$OUTPUT_PATH" 2>/dev/null)
if [ "$OUTPUT_BYTES" -gt 5242880 ]; then
  echo "Warning: Output is over 5MB. Consider trimming the clip shorter."
  echo "  Trim in QuickTime: Open → Cmd+T → drag handles → Cmd+S"
fi
