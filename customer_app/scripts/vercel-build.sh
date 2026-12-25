#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${SUPABASE_URL:-}" || -z "${SUPABASE_PUBLISHABLE_KEY:-}" || -z "${BACKEND_API_URL:-}" ]]; then
  echo "SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and BACKEND_API_URL must be configured in Vercel." >&2
  exit 1
fi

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
<<<<<<< HEAD
  --dart-define="BACKEND_API_URL=${BACKEND_API_URL:-}"
=======
  --dart-define="BACKEND_API_URL=${BACKEND_API_URL}"
>>>>>>> 2af1252f9481d80af5b3298d1f9f452ac367e2d4
