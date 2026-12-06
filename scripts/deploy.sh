#!/bin/zsh
# reklamci.ai yayını: kod → sunucu, şema farkı (yalnız eklemeli), derleme, kesintisiz geçiş.
# Kullanım: scripts/deploy.sh          (çalışma ağacı temiz ve testler geçmiş olmalı)
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=reklamci
DIR=/opt/reklamci
EXCLUDES=(--exclude node_modules --exclude .next --exclude '.next-*' --exclude dist --exclude .env --exclude '.env.*'
  --exclude .git --exclude .turbo --exclude e2e --exclude '*.tsbuildinfo' --exclude .DS_Store)

[[ -z "$(git status --porcelain)" ]] || { echo "Çalışma ağacında commit edilmemiş değişiklik var."; exit 1; }

echo "== Sunucuda değişecek mevcut dosyalar (yerelde olmayan sunucu yaması var mı bak) =="
rsync -azn --itemize-changes "${EXCLUDES[@]}" ./ $HOST:$DIR/ 2>/dev/null | grep '^<f' | grep -v '+++++++' || true

rsync -az "${EXCLUDES[@]}" ./ $HOST:$DIR/ 2>/dev/null

ssh $HOST 'bash -s' <<'REMOTE'
set -euo pipefail
cd /opt/reklamci
STAMP=$(date +%Y%m%d-%H%M%S)
BACKUP=/root/arsiv/reklamci-$STAMP
mkdir -p $BACKUP
DB_URL=$(grep -E '^DATABASE_URL=' apps/api/.env | cut -d= -f2- | tr -d '"')

# 1) Şema farkı: yalnız eklemeli değişiklik otomatik uygulanır
(cd packages/db && npx prisma migrate diff --from-url "$DB_URL" --to-schema-datamodel prisma/schema.prisma --script > $BACKUP/schema.sql 2>/dev/null)
if grep -qE '^\s*(DROP|ALTER TABLE .* DROP)' $BACKUP/schema.sql; then
  echo "!! Şema farkında DROP var; elle incele: $BACKUP/schema.sql"; exit 1
fi
if grep -qE '^(CREATE|ALTER)' $BACKUP/schema.sql; then
  docker exec reklamci-postgres pg_dump -U reklamci reklamci | gzip > $BACKUP/db.sql.gz
  (echo 'BEGIN;'; cat $BACKUP/schema.sql; echo 'COMMIT;') | docker exec -i reklamci-postgres psql -U reklamci -d reklamci -v ON_ERROR_STOP=1 -q
  echo "şema güncellendi"
fi
(cd packages/db && DATABASE_URL=x npx prisma generate >/dev/null)

# 2) Derleme — NODE_ENV mutlaka production (development ile next build bozuluyor)
export NODE_ENV=production
(cd apps/api && npx nest build)
(cd apps/web && rm -rf .next-new && NEXT_DIST_DIR=.next-new npx next build >/tmp/reklamci-web-build.log 2>&1) || { tail -20 /tmp/reklamci-web-build.log; echo "!! web derlemesi başarısız; canlıya dokunulmadı"; exit 1; }
test -f apps/web/.next-new/prerender-manifest.json || { echo "!! web derlemesi eksik; canlıya dokunulmadı"; exit 1; }

# 3) Geçiş: klasör değişimi + yeniden başlatma
cd apps/web && rm -rf .next-old && mv .next .next-old && mv .next-new .next && cd ../..
pm2 restart reklamci-api reklamci-web --update-env >/dev/null
sleep 8
curl -sf -o /dev/null localhost:4100/api/health && echo "api ok"
curl -sf -o /dev/null localhost:3200/login && echo "web ok"
REMOTE

for p in login dashboard trendyol reklam kesif urun-kabini; do
  printf '%s %s  ' "$p" "$(curl -s -o /dev/null -w '%{http_code}' https://reklamci.ai/$p)"
done; echo
