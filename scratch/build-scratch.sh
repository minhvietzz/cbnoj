#!/bin/bash
# Dựng trình soạn Scratch (TurboWarp scratch-gui, GPL-3.0) để tự host ở https://chuyenbacninh.io.vn/scratch/.
# Cần ~3 GB RAM: chạy trong đơn vị systemd riêng, KHÔNG chạy trong cgroup của phiên Claude (giới hạn 2 GB):
#   systemd-run --unit=scratch-build --nice=15 -p MemoryMax=3G -p MemorySwapMax=0 -p CPUQuota=200% -p IOWeight=10 \
#     --property=StandardOutput=file:/home/vnojsite/claude-work/scratch-build/build.log \
#     --property=StandardError=file:/home/vnojsite/claude-work/scratch-build/build.log /home/vnojsite/site/scratch/build-scratch.sh
# Kết quả cài vào /home/vnojsite/scratch/ (nginx: scratch/nginx-scratch.conf). Cầu nối: scratch/cbn-bridge.js (xem README.md).
set -e
W=/home/vnojsite/claude-work/scratch-build
OUT=/home/vnojsite/scratch
export HOME=/root PATH=/usr/local/bin:/usr/bin:/bin NODE_OPTIONS=--max-old-space-size=2200
[ -d $W/gui ] || git clone --depth 1 https://github.com/TurboWarp/scratch-gui $W/gui
cd $W/gui
if [ ! -d node_modules ]; then npm ci --no-audit --no-fund; fi
# trình soạn mặc định từ chối chạy trong iframe ("Invalid TurboWarp Embed"); CBNoj nhúng nó có chủ đích (iframe sandbox + CSP sandbox)
sed -i 's/^const isInvalidEmbed = window.parent !== window;$/const isInvalidEmbed = false; \/\/ cbn-embed/' src/playground/render-interface.jsx
grep -q 'cbn-embed' src/playground/render-interface.jsx
# giảm đỉnh RAM: nén JS bằng 1 tiến trình thay vì nhiều tiến trình song song (mặc định gây OOM ở giới hạn 3 GB)
if ! grep -q 'cbn-lowmem' webpack.config.js; then
python3 - <<'PY'
p = 'webpack.config.js'
s = open(p).read()
s = s.replace("        optimization: {\n            splitChunks: {", "        optimization: {\n            /* cbn-lowmem */ minimizer: [new (require('terser-webpack-plugin'))({parallel: 1, terserOptions: {compress: {passes: 1}}, extractComments: false})],\n            splitChunks: {", 1)
open(p, 'w').write(s)
PY
fi
ROOT=/scratch/ STATIC_PATH=/scratch/static NODE_ENV=production npm run build
rm -rf $OUT.new && mkdir -p $OUT.new && cp -a build/. $OUT.new/
cp /home/vnojsite/site/scratch/cbn-bridge.js $OUT.new/cbn-bridge.js
# chèn cầu nối vào ngay đầu <head> của editor.html (chạy trước mọi script khác)
BV=$(md5sum $OUT.new/cbn-bridge.js | cut -c1-8)   # số phiên trong URL để Cloudflare không giữ bản cũ của cầu nối
sed -i "s#<head>#<head><script src=\"/scratch/cbn-bridge.js?v=$BV\"></script>#" $OUT.new/editor.html
grep -q cbn-bridge $OUT.new/editor.html
cp $W/gui/LICENSE $OUT.new/LICENSE-turbowarp-scratch-gui.txt
echo "Nguồn: https://github.com/TurboWarp/scratch-gui commit $(git -C $W/gui log -1 --format=%h) (GPL-3.0); bản dựng $(date -I)" > $OUT.new/SOURCE.txt
rm -rf $OUT.old; [ -d $OUT ] && mv $OUT $OUT.old; mv $OUT.new $OUT
chown -R cbnoj:cbnoj $OUT
echo "Đã cài vào $OUT"
