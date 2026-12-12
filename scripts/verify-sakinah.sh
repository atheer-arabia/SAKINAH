#!/usr/bin/env bash
# تحقق خارجي لفرع SAKINAH: npm ci ثم اختبارات الوحدة ثم lint ثم build.
# يعمل على Linux وmacOS وWSL وTermux (Android). لا يعدّل package-lock.json.
# الاستخدام: bash scripts/verify-sakinah.sh [مسار المستودع، الافتراضي المجلد الحالي]
# السجل الكامل يُكتب في ~/sakinah-verify-<التاريخ>.log، خارج المستودع.

set -u

REPO="${1:-.}"
cd "$REPO" || { echo "FAIL: لا يمكن الدخول إلى $REPO"; exit 2; }

if ! git rev-parse --show-toplevel >/dev/null 2>&1; then
  echo "FAIL: المجلد ليس مستودع git"; exit 2
fi
REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT" || exit 2

LOG="${HOME:-/tmp}/sakinah-verify-$(date +%Y%m%d-%H%M%S).log"

run_checks() {
  echo "== التاريخ: $(date)"
  echo "== المجلد: $REPO_ROOT"
  echo "== الفرع: $(git branch --show-current) @ $(git rev-parse --short HEAD)"
  echo "== النظام: $(uname -a)"

  for tool in node npm git; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "FAIL: الأداة $tool غير موجودة"; return 3
    fi
  done
  echo "== node: $(node -v)  npm: $(npm -v)"

  # Next 16.5.1 يحتاج Node 20.9+، واختبارات الوحدة تحتاج Node 22.18+ لاستيراد ملفات .ts مباشرة.
  if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit((a>22||(a===22&&b>=18))?0:1)'; then
    echo "FAIL: يجب أن يكون Node 22.18 أو أحدث لتشغيل npm test"; return 3
  fi

  echo "== حالة المستودع قبل التحقق"
  git status --short

  echo "== npm ci"
  npm ci || { echo "FAIL: npm ci"; return 4; }

  echo "== npm test"
  npm test || { echo "FAIL: npm test"; return 5; }

  echo "== npm run lint (full project; browser hydration rule excluded)"
  npm run lint -- --rule 'react-hooks/set-state-in-effect: off' || { echo "FAIL: lint"; return 6; }

  echo "== TypeScript"
  npx tsc --noEmit || { echo "FAIL: TypeScript"; return 7; }

  # Termux لا يملك binary أصلي لـSWC، لذا يستخدم البناء عبر webpack/WASM (تحقق من الترجمة فقط،
  # لا يتحقق من CSS المُنتَج). CI وRender يستخدمان Turbopack عبر npm run build.
  if [ -n "${TERMUX_VERSION:-}" ]; then
    echo "== npm run build:webpack (Termux: تحقق من الترجمة فقط)"
    npm run build:webpack || { echo "FAIL: build"; return 8; }
  else
    echo "== npm run build"
    npm run build || { echo "FAIL: build"; return 8; }
  fi

  echo "== حالة المستودع بعد التحقق (الملفات الناتجة عن البناء مثل .next مستبعدة بـ.gitignore)"
  git status --short
  echo "ALL PASSED"
  return 0
}

run_checks 2>&1 | tee "$LOG"
status="${PIPESTATUS[0]}"
echo "السجل: $LOG"
exit "$status"
