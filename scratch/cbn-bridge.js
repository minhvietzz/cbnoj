/* CBNoj: cầu nối giữa trình soạn Scratch (TurboWarp, tự host ở /scratch/) và trang bài tập.
 * Chạy TRONG iframe sandbox (origin "null"); nói chuyện với trang cha bằng postMessage.
 *   cha -> con : {cbn:1, type:'export', id}        => con trả {type:'exported', id, buffer} (.sb3)
 *                {cbn:1, type:'load', id, buffer}   => nạp .sb3 vào trình soạn, trả {type:'loaded', id, ok}
 *                {cbn:1, type:'ping'}               => con trả trạng thái
 *   con -> cha : {type:'ready'} khi trình soạn nạp xong; {type:'changed'} khi dự án bị sửa.
 * Mã này nằm trong repo (scratch/cbn-bridge.js) và được chèn vào editor.html bởi scratch/build-scratch.sh. */
(function () {
    'use strict';
    // trong iframe sandbox không có localStorage: dùng bộ nhớ tạm để trình soạn không báo lỗi
    function memStore() {
        var d = {};
        return {
            getItem: function (k) { return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; },
            setItem: function (k, v) { d[k] = String(v); },
            removeItem: function (k) { delete d[k]; },
            clear: function () { d = {}; },
            key: function (i) { return Object.keys(d)[i] || null; },
            get length() { return Object.keys(d).length; }
        };
    }
    ['localStorage', 'sessionStorage'].forEach(function (n) {
        try { window[n].getItem('x'); } catch (e) {
            try { Object.defineProperty(window, n, {value: memStore(), configurable: true}); } catch (_) { /* bỏ qua */ }
        }
    });

    // chủ đề sáng/tối theo trang cha (?cbn_theme=dark|light); không có thì theo thiết bị
    try {
        var th = /[?&]cbn_theme=(dark|light)\b/.exec(location.search);
        if (th) window.localStorage.setItem('tw:theme', th[1]);
    } catch (e) { /* bỏ qua */ }

    // "Chế độ chỉ viết code": bỏ thanh menu TurboWarp (cài đặt, tệp, chỉnh sửa, addon, nâng cao, tên dự án),
    // tab Trang phục/Âm thanh, ba lô và cả cột nhân vật/sân khấu (tên, x, y, hướng, kích thước, phông nền, thêm nhân vật);
    // chỉ giữ bảng khối lệnh, vùng code và sân khấu hiển thị kết quả. Muốn khôi phục: xóa khối CSS này.
    var lean = document.createElement('style');
    lean.id = 'cbn-lean';
    lean.textContent = '[class*="menu-bar_menu-bar_"], li[role="tab"]:not(:first-child), [class*="backpack_backpack-container"], [class*="menu-bar_feedback-link"], [class*="gui_stage-and-target-wrapper"] { display: none !important; } [class*="gui_page-wrapper"], [class*="gui_body-wrapper"], [class*="gui_flex-wrapper"] { min-width: 0 !important; }';
    (document.head || document.documentElement).appendChild(lean);


    // ---- Chạy thử không giao diện (mô phỏng scratch-run của máy chấm) -----------------------------------
    //   say [x]  -> in x + "\n";  think [x] -> in x (không xuống dòng)
    //   ask [read_token] and wait -> đọc 1 token (cách nhau bởi khoảng trắng) vào "answer"; ask [bất kỳ khác] -> đọc cả 1 dòng
    // Chạy trên một VM thứ hai (không đụng vào dự án đang soạn), không có renderer/âm thanh.
    // nhường luồng chính bằng MessageChannel (setTimeout lồng nhau bị kẹp >= 4 ms)
    var tickCh = new MessageChannel(), tickQ = [];
    tickCh.port1.onmessage = function () { var f = tickQ.shift(); if (f) f(); };
    function tick() { return new Promise(function (r) { tickQ.push(r); tickCh.port2.postMessage(0); }); }
    function runOne(vm, buffer, input, limitMs, maxOut) {
        var t0 = performance.now(), out = '', err = '', status = 'OK', stop = false, ignore = false, pos = 0;
        var VM = vm.constructor, vm2 = new VM();
        function nextToken() {
            while (pos < input.length && /\s/.test(input[pos])) pos++;
            if (pos >= input.length) return null;   // hết dữ liệu: scratch-run báo lỗi và dừng
            var st = pos; while (pos < input.length && !/\s/.test(input[pos])) pos++;
            return input.slice(st, pos);
        }
        function nextLine() {
            if (pos >= input.length) return null;
            var nl = input.indexOf('\n', pos), line = nl < 0 ? input.slice(pos) : input.slice(pos, nl);
            pos = nl < 0 ? input.length : nl + 1;
            return line.replace(/\r$/, '');
        }
        function finish(extra) {
            try { vm2.runtime.dispose(); } catch (e) { /* bỏ qua */ }
            var res = {status: status, stdout: out, stderr: err, time: (performance.now() - t0) / 1000, memory: 0, truncated: out.length >= maxOut};
            return res;
        }
        return Promise.resolve().then(function () {
            if (vm.runtime && vm.runtime.storage) vm2.attachStorage(vm.runtime.storage);
            try { vm2.setTurboMode(true); } catch (e) { /* bỏ qua */ }
            return vm2.loadProject(buffer);
        }).then(function () {
            var rt = vm2.runtime, sens = rt.ext_scratch3_sensing;
            rt.on('SAY', function (target, type, msg) {
                if (ignore || stop) return;
                out += String(msg) + (type === 'say' ? '\n' : '');
                if (out.length >= maxOut) { out = out.slice(0, maxOut); status = 'OLE'; stop = true; }
            });
            rt.on('SAY_ERROR', function () { /* không dùng */ });
            sens._askNextQuestion = function () {
                var q = this._questionList[0];
                if (!q) return;
                var text = q[0] === 'read_token' ? nextToken() : nextLine();
                if (text === null) {   // giống scratch-run: lỗi đọc vào + dừng chương trình (RTE)
                    err = 'scratch-vm encountered an error: Could not read input: End of file reached';
                    status = 'RTE'; stop = true; return;
                }
                setTimeout(function () { ignore = true; try { rt.emit('ANSWER', text); } finally { ignore = false; } }, 0);
            };
            vm2.greenFlag();
            return (function loop() {
                if (stop) return;
                // mỗi lượt chạy tối đa ~30 ms rồi nhường (trước đây 20 bước = có thể treo trang ~1 s)
                var sl = performance.now();
                do { rt._step(); } while (rt.threads.length > 0 && !stop && !(sens._questionList && sens._questionList.length) && performance.now() - sl < 30);
                if (rt.threads.length === 0 && (!sens._questionList || sens._questionList.length === 0)) return;
                if (performance.now() - t0 > limitMs) { status = 'TLE'; return; }
                return tick().then(loop);
            })();
        }).then(function () { return finish(); }, function (e) {
            err = String(e && e.message || e); status = 'RTE'; return finish();
        });
    }
    function runTests(vm, inputs, limitMs) {
        return Promise.resolve(vm.saveProjectSb3()).then(function (blob) { return blob.arrayBuffer(); }).then(function (buf) {
            var results = [], chain = Promise.resolve();
            inputs.forEach(function (inp, i) {
                chain = chain.then(function () {
                    return runOne(vm, buf.slice(0), String(inp || ''), limitMs, 1 << 20).then(function (r) { results.push(r); });
                });
            });
            return chain.then(function () { return results; });
        });
    }

    var parentWin = window.parent;
    if (!parentWin || parentWin === window) return;
    var ready = false, changedTimer = null;
    function post(msg, transfer) {
        msg.cbn = 1;
        try { parentWin.postMessage(msg, '*', transfer || []); } catch (e) { /* trang cha đã đóng */ }
    }

    function smallStage() {
        // bấm nút "sân khấu nhỏ" (nút đầu của nhóm chọn cỡ sân khấu) một lần để vùng code rộng hơn
        try {
            var g = document.querySelector('[class*="stage-header_stage-size-toggle-group"]');
            var btn = g && g.querySelector('button, [role="button"]');
            if (btn && !btn.dataset.cbnClicked) { btn.dataset.cbnClicked = '1'; btn.click(); }
        } catch (e) { /* bỏ qua */ }
    }
    function markReady() { if (!ready) { ready = true; smallStage(); post({type: 'ready'}); } }
    function hook(vm) {
        var rt = vm.runtime;
        function onChanged() {
            if (changedTimer) return;
            changedTimer = setTimeout(function () { changedTimer = null; post({type: 'changed'}); }, 1500);
        }
        rt.on('PROJECT_CHANGED', onChanged);
        rt.on('PROJECT_LOADED', markReady);
        // dự phòng: sự kiện nạp xong có thể đã phát trước khi gắn móc
        var n = 0, t = setInterval(function () {
            if (ready || ++n > 300) { clearInterval(t); return; }
            if (rt.targets && rt.targets.length > 0 && typeof rt.getEditingTarget === 'function' && rt.getEditingTarget()) markReady();
        }, 400);
    }
    // ẩn nút dẫn ra ngoài (trang dự án, phản hồi TurboWarp): trình soạn chỉ để làm bài
    var hideTimer = null;
    function hideClutter() {
        hideTimer = null;
        var list = document.querySelectorAll('a[href*="GarboMuffin"], button, [role="button"]');
        for (var i = 0; i < list.length; i++) {
            var el = list[i], t = (el.textContent || '').trim();
            if (el.tagName === 'A' || t === 'See Project Page' || t === 'TurboWarp Feedback') {
                if (el.tagName === 'A' || t.length < 40) el.style.display = 'none';
            }
        }
    }
    function scheduleHide() { if (!hideTimer) hideTimer = setTimeout(hideClutter, 300); }
    function watchDom() {
        if (!document.body) { document.addEventListener('DOMContentLoaded', watchDom); return; }
        new MutationObserver(scheduleHide).observe(document.body, {childList: true, subtree: true});
        scheduleHide();
    }
    watchDom();

    var tries = 0, wait = setInterval(function () {
        if (window.vm && window.vm.runtime && typeof window.vm.on === 'function') { clearInterval(wait); hook(window.vm); }
        else if (++tries > 600) clearInterval(wait);
    }, 100);

    window.addEventListener('message', function (e) {
        var m = e.data;
        if (e.source !== parentWin || !m || m.cbn !== 1) return;
        var vm = window.vm;
        if (m.type === 'ping') { post({type: 'pong', ready: ready}); return; }
        if (!vm) { post({type: 'error', id: m.id, message: 'vm-not-ready'}); return; }
        if (m.type === 'export') {
            Promise.resolve(vm.saveProjectSb3()).then(function (blob) { return blob.arrayBuffer(); }).then(function (buf) {
                post({type: 'exported', id: m.id, buffer: buf}, [buf]);
            }).catch(function (err) { post({type: 'error', id: m.id, message: String(err && err.message || err)}); });
        } else if (m.type === 'run') {
            runTests(vm, m.inputs || [], m.limitMs || 10000).then(function (results) {
                post({type: 'ran', id: m.id, results: results});
            }).catch(function (err) { post({type: 'error', id: m.id, message: String(err && err.message || err)}); });
        } else if (m.type === 'load' && m.buffer) {
            Promise.resolve(vm.loadProject(m.buffer)).then(function () {
                post({type: 'loaded', id: m.id, ok: true});
            }).catch(function (err) { post({type: 'loaded', id: m.id, ok: false, message: String(err && err.message || err)}); });
        }
    });
})();
