#!/usr/bin/env bash
set -euo pipefail

: "${SUPABASE_URL:?SUPABASE_URL must be configured in Vercel}"
: "${SUPABASE_PUBLISHABLE_KEY:?SUPABASE_PUBLISHABLE_KEY must be configured in Vercel}"
: "${BACKEND_API_URL:?BACKEND_API_URL must be configured in Vercel}"

flutter_dir="${HOME}/flutter"
if [[ ! -x "${flutter_dir}/bin/flutter" ]]; then
  git clone --depth 1 --branch stable https://github.com/flutter/flutter.git "${flutter_dir}"
fi

export PATH="${flutter_dir}/bin:${PATH}"
flutter config --no-analytics --enable-web
flutter precache --web
flutter create --platforms=web --project-name=dr_saleh_customer .
flutter pub get
flutter analyze lib --no-fatal-infos
flutter build web --release \
  --dart-define="SUPABASE_URL=${SUPABASE_URL}" \
  --dart-define="SUPABASE_PUBLISHABLE_KEY=${SUPABASE_PUBLISHABLE_KEY}" \
  --dart-define="BACKEND_API_URL=${BACKEND_API_URL}"
