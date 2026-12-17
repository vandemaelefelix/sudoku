#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "Usage: upload.sh <pr-number> <file>..." >&2
  exit 1
fi

if [ -z "${PR_EVIDENCE_BUCKET:-}" ]; then
  echo "PR_EVIDENCE_BUCKET is not set." >&2
  exit 1
fi

pr_number="$1"
shift

region="${AWS_REGION:-eu-west-1}"
profile_args=()
if [ -n "${AWS_PROFILE:-}" ]; then
  profile_args=(--profile "$AWS_PROFILE")
fi

for file_path in "$@"; do
  if [ ! -f "$file_path" ]; then
    echo "File not found: $file_path" >&2
    exit 1
  fi

  file_name="$(basename "$file_path")"
  ext="${file_name##*.}"
  ext_lower="$(printf '%s' "$ext" | tr '[:upper:]' '[:lower:]')"
  is_video=0

  case "$ext_lower" in
    png) content_type="image/png" ;;
    jpg|jpeg) content_type="image/jpeg" ;;
    webp) content_type="image/webp" ;;
    mp4)
      content_type="video/mp4"
      is_video=1
      ;;
    mov)
      content_type="video/quicktime"
      is_video=1
      ;;
    webm)
      content_type="video/webm"
      is_video=1
      ;;
    *) content_type="application/octet-stream" ;;
  esac

  s3_key="pr-${pr_number}/${file_name}"
  s3_uri="s3://${PR_EVIDENCE_BUCKET}/${s3_key}"
  public_url="https://${PR_EVIDENCE_BUCKET}.s3.${region}.amazonaws.com/${s3_key}"

  # S3 guesses wrong or omits types on some Windows uploads, so pass Content-Type explicitly.
  aws s3 cp "$file_path" "$s3_uri" \
    --region "$region" \
    --content-type "$content_type" \
    ${profile_args[@]+"${profile_args[@]}"} \
    >/dev/null

  if [ "$is_video" -eq 1 ]; then
    printf '[%s](%s)\n' "$file_name" "$public_url"
  else
    printf '![%s](%s)\n' "$file_name" "$public_url"
  fi
done
