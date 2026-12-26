# Office document review

This optional profile is disconnected from the iPad. It never imports files from Drive or writes to the M&E database. Use an isolated review archive on an internal Docker network with existing Paperless-ngx and Ollama services named paperless and ollama. Preload qwen3:8b and minicpm-v or select local equivalents through MZ_LOCAL_MODEL and MZ_LOCAL_VISION_MODEL.

Provide MZ_PRIVATE_NETWORK, MZ_AI_ADMIN_FILE and two separate scoped credentials MZ_AI_TOKEN and MZ_GPT_TOKEN via the office server's secret manager. Limit both users to review copies. Keep credentials outside Git. Start with `sh urban/documents/office/start.sh` on that host. Administrative interfaces bind only to loopback ports 3100 and 8180.

Check one synthetic letter in each queue. Paperless-AI uses mz-ai-review for manual review. Paperless-GPT uses mz-gpt-review for suggestions. Its separate automatic queues mz-gpt-approved-queue and mz-ocr-approved-queue must be assigned explicitly. Do not assign both engines to the same copy. Verify subject, reference, issuer, dates and suggested classification against the original before accepting. Keep unknown fields blank. Stop with `docker compose --profile office -f urban/documents/office/compose.yaml stop`.
