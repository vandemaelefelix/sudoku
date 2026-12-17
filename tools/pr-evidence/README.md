# PR Evidence Upload

Uploads PR screenshots and recordings to the public S3 evidence bucket.
Set `PR_EVIDENCE_BUCKET` and `AWS_PROFILE`, then run `upload.sh <pr-number> <file>...`.
It prints one Markdown line per uploaded file for the PR comment.
