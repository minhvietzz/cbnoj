if (!String.prototype.startsWith) {
    String.prototype.startsWith = function (searchString, position) {
        return this.substr(position || 0, searchString.length) === searchString;
    };
}

if (!String.prototype.endsWith) {
    String.prototype.endsWith = function (searchString, position) {
        var subjectString = this.toString();
        if (typeof position !== 'number' || !isFinite(position) || Math.floor(position) !== position || position > subjectString.length) {
            position = subjectString.length;
        }
        position -= searchString.length;
        var lastIndex = subjectString.lastIndexOf(searchString, position);
        return lastIndex !== -1 && lastIndex === position;
    };
}

// https://stackoverflow.com/a/1060034/1090657
$(function () {
    var hidden = 'hidden';

    // Standards:
    if (hidden in document)
        document.addEventListener('visibilitychange', onchange);
    else if ((hidden = 'mozHidden') in document)
        document.addEventListener('mozvisibilitychange', onchange);
    else if ((hidden = 'webkitHidden') in document)
        document.addEventListener('webkitvisibilitychange', onchange);
    else if ((hidden = 'msHidden') in document)
        document.addEventListener('msvisibilitychange', onchange);
    // IE 9 and lower:
    else if ('onfocusin' in document)
        document.onfocusin = document.onfocusout = onchange;
    // All others:
    else
        window.onpageshow = window.onpagehide
            = window.onfocus = window.onblur = onchange;

    function onchange(evt) {
        var v = 'window-visible', h = 'window-hidden', evtMap = {
            focus: v, focusin: v, pageshow: v, blur: h, focusout: h, pagehide: h
        };

        evt = evt || window.event;
        var state;
        if (evt.type in evtMap)
            state = evtMap[evt.type];
        else
            state = this[hidden] ? h : v;

        // Only swap the two visibility classes: assigning className would wipe every other class of <body>
        // (such as `cbn-ui`, which switches the whole theme on).
        document.body.classList.remove(v, h);
        document.body.classList.add(state);

        if ('$' in window)
            $(window).trigger('dmoj:' + state);
    }

    // set the initial state (but only if browser supports the Page Visibility API)
    if (document[hidden] !== undefined)
        onchange({type: document[hidden] ? 'blur' : 'focus'});
});

function register_toggle(link) {
    link.click(function () {
        var toggled = link.next('.toggled');
        if (toggled.is(':visible')) {
            toggled.hide(400);
            link.removeClass('open');
            link.addClass('closed');
        } else {
            toggled.show(400);
            link.addClass('open');
            link.removeClass('closed');
        }
    });
}

$(function register_all_toggles() {
    $('.toggle').each(function () {
        register_toggle($(this));
    });
});

function featureTest(property, value, noPrefixes) {
    var prop = property + ':',
        el = document.createElement('test'),
        mStyle = el.style;

    if (!noPrefixes) {
        mStyle.cssText = prop + ['-webkit-', '-moz-', '-ms-', '-o-', ''].join(value + ';' + prop) + value + ';';
    } else {
        mStyle.cssText = prop + value;
    }
    return !!mStyle[property];
}

window.fix_div = function (div, height) {
    var div_offset = div.offset().top - $('html').offset().top;
    var is_moving;
    var moving = function () {
        div.css('position', 'absolute').css('top', div_offset);
        is_moving = true;
    };
    var fix = function () {
        div.css('position', 'fixed').css('top', height);
        is_moving = false;
    };
    ($(window).scrollTop() - div_offset > -height) ? fix() : moving();
    $(window).scroll(function () {
        if (($(window).scrollTop() - div_offset > -height) == is_moving)
            is_moving ? fix() : moving();
    });
};

$(function () {
    if (typeof window.orientation !== 'undefined') {
        $(window).resize(function () {
            var width = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
            $('#viewport').attr('content', width > 480 ? 'initial-scale=1' : 'width=480');
        });
    }

    var $nav_list = $('#nav-list');
    $('#navicon').click(function (event) {
        event.stopPropagation();
        $nav_list.toggleClass('show-list');
        if ($nav_list.is(':hidden'))
            $(this).blur().removeClass('hover');
        else {
            $(this).addClass('hover');
        }
    }).hover(function () {
        $(this).addClass('hover');
    }, function () {
        $(this).removeClass('hover');
    });

    $nav_list.find('li a .nav-expand').click(function (event) {
        event.preventDefault();
        $(this).parent().siblings('ul').toggleClass('show-list');
    });

    $nav_list.find('li a').each(function () {
        if (!$(this).siblings('ul').length)
            return;
        $(this).on('contextmenu', function (event) {
            event.preventDefault();
        }).on('taphold', function () {
            $(this).siblings('ul').css('display', 'block');
        });
    });

    $nav_list.click(function (event) {
        event.stopPropagation();
    });

    $('html').click(function () {
        $nav_list.removeClass('show-list');
    });

    var $nav = $('#navigation');
    var $userLinks = $('#user-links');
    function updateNavOverflow() {
        if (window.innerWidth <= 760) {
            $nav.removeClass('nav-overflow');
            return;
        }
        // Strip the class first so items are visible and measurable
        $nav.removeClass('nav-overflow');
        var lastItem = $nav_list[0].querySelector(':scope > li:last-child');
        if (!lastItem) return;
        var overflows = lastItem.getBoundingClientRect().right >= $userLinks[0].getBoundingClientRect().left - 8;
        $nav.toggleClass('nav-overflow', overflows);
        if (!overflows) $nav_list.removeClass('show-list');
    }
    updateNavOverflow();
    $(window).on('resize', updateNavOverflow);

    $.ajaxSetup({
        beforeSend: function (xhr, settings) {
            if (!(/^(GET|HEAD|OPTIONS|TRACE)$/.test(settings.type)) && !this.crossDomain)
                xhr.setRequestHeader('X-CSRFToken', $.cookie('csrftoken'));
        }
    });
});

if (!Date.now) {
    Date.now = function () {
        return new Date().getTime();
    };
}

function count_down(label) {
    var initial = parseInt(label.attr('data-secs'));
    var start = Date.now();

    function format(num) {
        var s = "0" + num;
        return s.substr(s.length - 2);
    }

    var timer = setInterval(function () {
        var time = Math.round(initial - (Date.now() - start) / 1000);
        if (time <= 0) {
            clearInterval(timer);
            setTimeout(function() {
                window.location.reload();
            }, 2000);
        }
        var d = Math.floor(time / 86400);
        var h = Math.floor(time % 86400 / 3600);
        var m = Math.floor(time % 3600 / 60);
        var s = time % 60;
        if (d > 0)
            label.text(npgettext('time format with day', '%d day %h:%m:%s', '%d days %h:%m:%s', d)
                .replace('%d', d).replace('%h', format(h)).replace('%m', format(m)).replace('%s', format(s)));
        else
            label.text(pgettext('time format without day', '%h:%m:%s')
                .replace('%h', format(h)).replace('%m', format(m)).replace('%s', format(s)));
    }, 1000);
}

function register_time(elems, limit) {
    limit = 60;
    elems.each(function () {
        var outdated = false;
        var $this = $(this);
        var time = moment($this.attr('data-iso'));
        var rel_format = $this.attr('data-format');

        function update() {
            if ($('body').hasClass('window-hidden'))
                return outdated = true;
            outdated = false;
            if (moment().diff(time, 'seconds') < limit) {
                $this.text(rel_format.replace('{time}', time.fromNow()));
            } else {
                $this.text(rel_format.replace('{time}', time.format("h:mm:ss a, DD/MM/YYYY")));
            }
            setTimeout(update, 10000);
        }

        $(window).on('dmoj:window-visible', function () {
            if (outdated)
                update();
        });

        update();
    });
}

$(function () {
    register_time($('.time-with-rel'));

    $('form').submit(function (evt) {
        // Prevent multiple submissions of forms, see #565
        // Skip cancelled submits (e.g. a confirm/prompt returned false)
        if (evt.isDefaultPrevented()) return;
        $("button[type=submit], input[type=submit]").prop('disabled', true);
    });
});

window.notification_template = {
    icon: '/static/icons/logo.png'
};
window.notification_timeout = 5000;

window.notify = function (type, title, data, timeout) {
    if (localStorage[type + '_notification'] != 'true') return;
    var template = window[type + '_notification_template'] || window.notification_template;
    var data = (typeof data !== 'undefined' ? $.extend({}, template, data) : template);
    var object = new Notification(title, data);
    if (typeof timeout === 'undefined')
        timeout = window.notification_timeout;
    if (timeout)
        setTimeout(function () {
            object.close();
        }, timeout);
    return object;
};

window.register_notify = function (type, options) {
    if (typeof options === 'undefined')
        options = {};

    function status_change() {
        if ('change' in options)
            options.change(localStorage[key] == 'true');
    }

    var key = type + '_notification';
    if ('Notification' in window) {
        if (!(key in localStorage) || Notification.permission !== 'granted')
            localStorage[key] = 'false';

        if ('$checkbox' in options) {
            options.$checkbox.change(function () {
                var status = $(this).is(':checked');
                if (status) {
                    if (Notification.permission === 'granted') {
                        localStorage[key] = 'true';
                        notify(type, 'Notification enabled!');
                        status_change();
                    } else
                        Notification.requestPermission(function (permission) {
                            if (permission === 'granted') {
                                localStorage[key] = 'true';
                                notify(type, 'Notification enabled!');
                            } else localStorage[key] = 'false';
                            status_change();
                        });
                } else {
                    localStorage[key] = 'false';
                    status_change();
                }
            }).prop('checked', localStorage[key] == 'true');
        }

        $(window).on('storage', function (e) {
            e = e.originalEvent;
            if (e.key === key) {
                if ('$checkbox' in options)
                    options.$checkbox.prop('checked', e.newValue == 'true');
                status_change();
            }
        });
    } else {
        if ('$checkbox' in options) options.$checkbox.hide();
        localStorage[key] = 'false';
    }
    status_change();
};


$(function () {
    // Close dismissable boxes
    $("a.close").click(function () {
        var $closer = $(this);
        $closer.parent().fadeOut(200);
    });
});

$(function () {
    // Reveal spoiler
    $(document).on('click', 'blockquote.spoiler', function (e) {
        $(this).addClass("is-visible");
        e.stopPropagation();
    } );
});

/* CBNoj: trang trí logo theo dịp lễ (tự động, không cần cấu hình).
 * Mỗi dịp hiện từ 7 ngày trước tới 7 ngày sau ngày lễ. Xem thử: thêm ?festive=<mã> vào địa chỉ (vd ?festive=noel);
 * ?festive=all in danh sách mã ra console. Tắt hẳn: đặt ENABLED = false. Chi tiết: docs/HE-THONG.md (mục logo theo dịp lễ). */
(function () {
    'use strict';
    var ENABLED = true, BEFORE = 7, AFTER = 7, LUNAR_FIRST_YEAR = 2026;
    var LUNAR={tet:[[2,17],[2,6],[1,26],[2,13],[2,2],[1,23],[2,11],[1,31],[2,19],[2,8],[1,28],[2,15],[2,4],[1,24],[2,12],[2,1],[1,22],[2,10],[1,30],[2,17],[2,6],[1,26],[2,14],[2,2],[1,23],[2,11],[2,1],[2,18],[2,8],[1,28],[2,15],[2,4],[1,24],[2,12],[2,2]],trungthu:[[9,25],[9,15],[10,3],[9,22],[9,12],[10,1],[9,19],[9,8],[9,26],[9,16],[10,4],[9,24],[9,13],[10,2],[9,20],[9,9],[9,28],[9,17],[10,5],[9,25],[9,15],[10,4],[9,22],[9,11],[9,30],[9,19],[9,7],[9,26],[9,16],[10,5],[9,24],[9,13],[10,2],[9,21],[9,9]],giotuo:[[4,26],[4,16],[4,4],[4,23],[4,12],[4,1],[4,19],[4,9],[4,28],[4,17],[4,6],[4,24],[4,13],[4,3],[4,20],[4,10],[4,29],[4,19],[4,7],[4,26],[4,15],[4,4],[4,22],[4,11],[4,1],[4,20],[4,9],[4,28],[4,17],[4,6],[4,24],[4,13],[4,2],[4,21],[4,10]],phatdan:[[5,31],[5,20],[5,9],[5,27],[5,16],[6,4],[5,23],[5,13],[6,1],[5,22],[5,10],[5,29],[5,18],[5,7],[5,25],[5,14],[6,2],[5,23],[5,12],[5,31],[5,20],[5,9],[5,27],[5,16],[6,4],[5,24],[5,13],[6,1],[5,22],[5,11],[5,28],[5,17],[5,7],[5,26],[5,14]]};

    // ---- vẽ (toạ độ của khung logo: rộng 100, cao 72.5; hình được phép tràn ra ngoài khung) ----
    function f(n) { return Math.round(n * 100) / 100; }
    function sparkle(cx, cy, r, fill) {
        var k = r * 0.22;
        return '<path fill="' + fill + '" d="M' + cx + ' ' + f(cy - r) + 'Q' + f(cx + k) + ' ' + f(cy - k) + ' ' + f(cx + r) + ' ' + cy +
            'Q' + f(cx + k) + ' ' + f(cy + k) + ' ' + cx + ' ' + f(cy + r) + 'Q' + f(cx - k) + ' ' + f(cy + k) + ' ' + f(cx - r) + ' ' + cy +
            'Q' + f(cx - k) + ' ' + f(cy - k) + ' ' + cx + ' ' + f(cy - r) + 'Z"/>';
    }
    function star5(cx, cy, R, r, fill, rot) {
        var p = [], i, a;
        for (i = 0; i < 10; i++) { a = (rot || -90) * Math.PI / 180 + i * Math.PI / 5; p.push(f(cx + (i % 2 ? r : R) * Math.cos(a)) + ',' + f(cy + (i % 2 ? r : R) * Math.sin(a))); }
        return '<polygon fill="' + fill + '" points="' + p.join(' ') + '"/>';
    }
    function heart(cx, cy, s, fill, rot) {
        return '<path fill="' + fill + '" transform="translate(' + cx + ' ' + cy + ') rotate(' + (rot || 0) + ') scale(' + s + ')" d="M0 .9C-1.25 0 -.95 -.95 0 -.38C.95 -.95 1.25 0 0 .9Z"/>';
    }
    function flower(cx, cy, r, petal, center, n) {
        var s = '', i, a;
        n = n || 5;
        for (i = 0; i < n; i++) { a = i * 2 * Math.PI / n - Math.PI / 2; s += '<circle cx="' + f(cx + r * .62 * Math.cos(a)) + '" cy="' + f(cy + r * .62 * Math.sin(a)) + '" r="' + f(r * .52) + '" fill="' + petal + '"/>'; }
        return s + '<circle cx="' + cx + '" cy="' + cy + '" r="' + f(r * .34) + '" fill="' + center + '"/>';
    }
    function balloon(cx, cy, fill) {
        return '<path d="M' + cx + ' ' + (cy + 7) + 'q-2 14 3 22" fill="none" stroke="#ffffffaa" stroke-width=".7"/>' +
            '<ellipse cx="' + cx + '" cy="' + cy + '" rx="5.2" ry="6.6" fill="' + fill + '"/><path fill="' + fill + '" d="M' + cx + ' ' + (cy + 6.4) + 'l-1.5 2.2h3z"/>' +
            '<ellipse cx="' + f(cx - 1.8) + '" cy="' + f(cy - 2.2) + '" rx="1.1" ry="1.9" fill="#fff" opacity=".55"/>';
    }
    function tilt(deg, x, y, inner) { return '<g transform="rotate(' + deg + ' ' + x + ' ' + y + ')">' + inner + '</g>'; }

    var ART = {
        santaHat: tilt(-11, 14, 4,
            '<path fill="#d62d20" d="M-5 6C-4-9 5-19 19-18C28-17 34-11 36-3L33 6Z"/>' +
            '<path fill="#a81f15" opacity=".45" d="M24-16C31-12 35-7 36-3L33 6 27 6C30-1 29-9 24-16Z"/>' +
            '<circle cx="36.5" cy="-3" r="4.6" fill="#fff" stroke="#00000022" stroke-width=".5"/>' +
            '<rect x="-8" y="2" width="45" height="9.5" rx="4.75" fill="#fff" stroke="#00000026" stroke-width=".5"/>'),
        witchHat: tilt(-10, 14, 4,
            '<path fill="#2b2250" stroke="#9a88f0" stroke-width=".7" stroke-linejoin="round" d="M-3 5C5 2 10-5 13-20C14-23 16-23 17-20C19-9 26 1 33 5Z"/>' +
            '<path fill="#8b3fe0" d="M4.5 -1.5C11 .5 19 .5 26.5-1.5L29 3.2C21 5.6 9 5.6 1.8 3.2Z"/>' +
            '<rect x="12" y="-1.4" width="6.5" height="5.4" rx="1" fill="none" stroke="#ffc83d" stroke-width="1.5"/>' +
            '<ellipse cx="15" cy="5.5" rx="24" ry="4.8" fill="#2b2250" stroke="#9a88f0" stroke-width=".7"/>'),
        gradCap: tilt(-9, 14, 0,
            '<path fill="#3b4170" stroke="#ffffff55" stroke-width=".6" d="M3 -3V6C9 11 21 11 27 6V-3Z"/>' +
            '<path fill="#4a5190" d="M14-15L40-6 14 3-12-6Z" stroke="#ffffffaa" stroke-width=".8" stroke-linejoin="round"/>' +
            '<path fill="none" stroke="#ffc83d" stroke-width="1.3" d="M14-6L37-4V8"/>' +
            '<circle cx="14" cy="-6" r="1.7" fill="#ffc83d"/><path fill="#ffc83d" d="M35 8h4l1 6h-6Z"/>'),
        snow: '<g fill="#fff" stroke="#9fb4d6" stroke-width=".4">' + [[96, -4, 4.4], [84, -13, 3], [108, 8, 3.2], [100, -17, 2.2]].map(function (s) {
            var x = s[0], y = s[1], r = s[2], d = '', i;
            for (i = 0; i < 3; i++) d += '<rect x="' + f(x - r) + '" y="' + f(y - r * .17) + '" width="' + f(r * 2) + '" height="' + f(r * .34) + '" rx="' + f(r * .17) + '" transform="rotate(' + (i * 60) + ' ' + x + ' ' + y + ')"/>';
            return d;
        }).join('') + '</g>',
        sparkles: sparkle(97, -4, 8.5, '#ffd23f') + sparkle(84, -13, 4.5, '#ff8fab') + sparkle(108, 9, 4.5, '#7fd8ff') + sparkle(106, -14, 3, '#ffd23f') +
            '<circle cx="90" cy="3" r="1.3" fill="#ff5d73"/><circle cx="103" cy="-17" r="1.2" fill="#7fe3a0"/><rect x="108" y="-6" width="3" height="1.6" fill="#ffd23f" transform="rotate(35 109 -5)"/><rect x="82" y="-2" width="3" height="1.6" fill="#7fd8ff" transform="rotate(-30 83 -1)"/>',
        peach: '<path d="M117-16C105-14 97-8 84 2M101-10C100-14 98-17 94-18M93-5C91-9 88-11 85-10" fill="none" stroke="#7b4a2b" stroke-width="1.8" stroke-linecap="round"/>' +
            '<g fill="#4ca35a"><ellipse cx="100" cy="-4" rx="3.6" ry="1.6" transform="rotate(30 100 -4)"/><ellipse cx="88" cy="-2" rx="3.4" ry="1.5" transform="rotate(-50 88 -2)"/></g>' +
            flower(108, -14, 5, '#ff7fa8', '#ffe066') + flower(99, -10, 4.4, '#ff93b6', '#ffe066') + flower(93, -17, 3.8, '#ffb0c8', '#ffe066') +
            flower(91, -4, 4.4, '#ff7fa8', '#ffe066') + flower(84, 2, 3.4, '#ffb0c8', '#ffe066') + flower(85, -10, 3, '#ff93b6', '#ffe066') +
            '<circle cx="114" cy="-9" r="1.5" fill="#ff5f8d"/><circle cx="104" cy="-17" r="1.4" fill="#ff5f8d"/>',
        envelope: tilt(8, 95, 64, '<rect x="86" y="55" width="16" height="22" rx="2" fill="#d8232a" stroke="#ffd23f" stroke-width=".8"/><circle cx="94" cy="64" r="4.2" fill="#ffd23f"/><path d="M92 64h4M94 62v4" stroke="#d8232a" stroke-width=".9"/>'),
        hearts: heart(98, -6, 8, '#ff3b5c', 12) + heart(84, -16, 4.6, '#ff7a93', -14) + heart(108, 8, 4.4, '#ff7a93', 18) + heart(108, -17, 3, '#ff3b5c', 0),
        flowersPink: '<path d="M92 4C94-3 97-8 97-14M101 6C103 1 106-4 108-10" fill="none" stroke="#3f9a52" stroke-width="1.5"/><ellipse cx="94" cy="-1" rx="5" ry="2" fill="#3f9a52" transform="rotate(-35 94 -1)"/>' +
            flower(98, -13, 6.2, '#ff7aa8', '#fff1a8') + flower(109, -9, 5.2, '#c58bff', '#fff1a8') + flower(87, -9, 4.2, '#ffa3c4', '#fff1a8'),
        flowersRose: '<path d="M92 4C94-3 97-8 97-14M101 6C103 1 106-4 108-10" fill="none" stroke="#3f9a52" stroke-width="1.5"/><ellipse cx="94" cy="-1" rx="5" ry="2" fill="#3f9a52" transform="rotate(-35 94 -1)"/>' +
            flower(98, -13, 6.4, '#e11d48', '#9f1239', 8) + flower(109, -9, 5.2, '#fb7185', '#be123c', 8) + flower(87, -9, 4.2, '#f43f5e', '#9f1239', 8),
        flag: '<rect x="94.6" y="-19" width="1.5" height="33" rx=".7" fill="#caa05a"/>' +
            '<path d="M96-18C102-21 108-15 115-18L115-4C108-1 102-7 96-4Z" fill="#da251d"/>' + star5(105.5, -11, 4.4, 1.7, '#ffd400'),
        pi: '<rect x="82" y="-19" width="30" height="24" rx="5.5" fill="#ffd23f" stroke="#0000001f" stroke-width=".6"/><path d="M88-12H106M94-12C94-8 93-3 91 0M101-12V-3C101-1 102 0 105 0" fill="none" stroke="#17224f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
        code: '<rect x="76" y="-20" width="34" height="19" rx="4.5" fill="#101828" stroke="#34d399" stroke-width="1.2"/><text x="93" y="-6.5" text-anchor="middle" font-family="monospace,Consolas,Menlo" font-size="12" font-weight="700" fill="#34d399">&lt;/&gt;</text>',
        earth: '<circle cx="98" cy="-6" r="11.5" fill="#2f86e8"/><path fill="#43b665" d="M91-14C95-15 98-12 96-9C94-7 92-7 91-4C88-6 87-11 91-14ZM101-2C105-5 108-2 107 2C106 6 102 7 100 4C99 2 99 0 101-2Z"/><ellipse cx="94" cy="-12" rx="3" ry="1.5" fill="#fff" opacity=".45" transform="rotate(-30 94 -12)"/>',
        balloons: balloon(86, -5, '#ef4444') + balloon(97, -11, '#facc15') + balloon(108, -4, '#38bdf8'),
        lotus: '<ellipse cx="98" cy="6" rx="10" ry="2.2" fill="#3f9a52" opacity=".9"/>' + [-62, -32, 32, 62, 0].map(function (a) {
            return '<ellipse cx="98" cy="-4" rx="3.6" ry="9" fill="' + (a === 0 ? '#ff9ec2' : '#ffc4da') + '" stroke="#ffffff88" stroke-width=".4" transform="rotate(' + a + ' 98 6)"/>';
        }).join(''),
        book: '<path d="M80 58C86 55 92 55 97 58C102 55 108 55 114 58V72C108 69 102 69 97 72C92 69 86 69 80 72Z" fill="#f8f4e8" stroke="#2b3a8a" stroke-width="1.2"/><path d="M97 58V72" stroke="#2b3a8a" stroke-width="1"/><path d="M84 61.5C88 60 91 60 94 61.5M84 65C88 63.5 91 63.5 94 65M100 61.5C103 60 106 60 110 61.5M100 65C103 63.5 106 63.5 110 65" fill="none" stroke="#9aa6d6" stroke-width=".8"/>',
        lantern: '<path d="M99-19V-14" stroke="#ffd23f" stroke-width=".9"/>' + star5(99, -1, 12.5, 6, '#e63946', -90) + star5(99, -1, 8, 3.8, '#ffd23f', -90) + '<circle cx="99" cy="-1" r="2.3" fill="#e63946"/>' +
            '<path d="M95 11v6M99 12v8M103 11v6" stroke="#ffd23f" stroke-width="1.1" stroke-linecap="round"/>' +
            '<path fill="#ffd23f" d="M80-9A6 6 0 1 0 85.5 0 4.6 4.6 0 1 1 80-9Z"/>',
        pumpkin: '<ellipse cx="91" cy="66" rx="10.5" ry="8" fill="#f97316"/><path d="M85 59C80 63 80 70 85 73M97 59C102 63 102 70 97 73" fill="none" stroke="#c2410c" stroke-width="1"/><ellipse cx="91" cy="66" rx="4" ry="8" fill="#fb923c" opacity=".7"/>' +
            '<path d="M91 58V55C91 53 93 52 95 52" fill="none" stroke="#3f7d2e" stroke-width="2" stroke-linecap="round"/>' +
            '<path fill="#3a1a05" d="M85 63l3 3-5 0ZM96 63l3 3-6 0ZM86 70q5 3 10 0l-2-2.5-2 1.2-2-1.2Z"/>'
    };

    // ---- danh sách dịp. lunar: [tên bảng, ] hoặc solar: [tháng, ngày]. slot: head = trên chữ C, corner = góc phải trên, foot = góc phải dưới ----
    var EVENTS = [
        { id: 'noel', vn: 'Giáng sinh', solar: [12, 25], head: 'santaHat', corner: 'snow' },
        { id: 'newyear', vn: 'Tết Dương lịch', solar: [1, 1], corner: 'sparkles' },
        { id: 'tet', vn: 'Tết Nguyên đán', lunar: 'tet', corner: 'peach', foot: 'envelope' },
        { id: 'valentine', vn: 'Valentine', solar: [2, 14], corner: 'hearts' },
        { id: 'women83', vn: 'Quốc tế Phụ nữ 8/3', solar: [3, 8], corner: 'flowersPink' },
        { id: 'piday', vn: 'Ngày số Pi 14/3', solar: [3, 14], corner: 'pi' },
        { id: 'hungking', vn: 'Giỗ Tổ Hùng Vương', lunar: 'giotuo', corner: 'flag' },
        { id: 'earth', vn: 'Ngày Trái Đất 22/4', solar: [4, 22], corner: 'earth' },
        { id: 'reunify', vn: '30/4 - 1/5', solar: [4, 30], after: 8, corner: 'flag' },
        { id: 'children', vn: 'Quốc tế Thiếu nhi 1/6', solar: [6, 1], corner: 'balloons' },
        { id: 'vesak', vn: 'Phật Đản', lunar: 'phatdan', corner: 'lotus' },
        { id: 'national', vn: 'Quốc khánh 2/9', solar: [9, 2], corner: 'flag' },
        { id: 'school', vn: 'Khai giảng 5/9', solar: [9, 5], foot: 'book' },
        { id: 'progday', vn: 'Ngày Lập trình viên (ngày thứ 256)', day256: true, corner: 'code' },
        { id: 'midautumn', vn: 'Trung thu', lunar: 'trungthu', corner: 'lantern' },
        { id: 'women2010', vn: 'Phụ nữ Việt Nam 20/10', solar: [10, 20], corner: 'flowersRose' },
        { id: 'halloween', vn: 'Halloween', solar: [10, 31], head: 'witchHat', foot: 'pumpkin' },
        { id: 'teachers', vn: 'Nhà giáo Việt Nam 20/11', solar: [11, 20], head: 'gradCap', corner: 'flowersPink' }
    ];

    function dayNo(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 864e5); }
    function eventDay(ev, y) {
        var t;
        if (ev.solar) return dayNo(y, ev.solar[0], ev.solar[1]);
        if (ev.day256) return dayNo(y, 1, 1) + 255;
        t = LUNAR[ev.lunar] && LUNAR[ev.lunar][y - LUNAR_FIRST_YEAR];
        return t ? dayNo(y, t[0], t[1]) : null;
    }

    // Các dịp đang trong khoảng [ngày lễ - 7, ngày lễ + 7], gần ngày lễ nhất xếp trước.
    function activeEvents(today) {
        var out = [], ty = new Date().getFullYear(), y, i, d, ev, dist;
        for (i = 0; i < EVENTS.length; i++) {
            ev = EVENTS[i];
            for (y = ty - 1; y <= ty + 1; y++) {
                d = eventDay(ev, y);
                if (d === null) continue;
                dist = today - d;
                if (dist >= -BEFORE && dist <= (ev.after === undefined ? AFTER : ev.after)) { out.push({ ev: ev, dist: Math.abs(dist) }); break; }
            }
        }
        out.sort(function (a, b) { return a.dist - b.dist; });
        return out.map(function (x) { return x.ev; });
    }

    // Hình ở góc phải được phóng to một chút (logo trên menu chỉ cao ~40px) quanh điểm neo cố định.
    function wrap(slot, art) {
        if (slot === 'corner') return '<g transform="translate(100 -10) scale(1.3) translate(-100 10)">' + art + '</g>';
        if (slot === 'foot') return '<g transform="translate(100 72.5) scale(1.25) translate(-100 -72.5)">' + art + '</g>';
        return art;
    }

    // Mỗi vị trí (head/corner/foot) lấy hình của dịp gần ngày lễ nhất có hình cho vị trí đó.
    function pickArt(events) {
        var parts = [], used = {}, i, s, slots = ['head', 'corner', 'foot'];
        for (i = 0; i < events.length; i++) {
            for (s = 0; s < slots.length; s++) {
                if (events[i][slots[s]] && !used[slots[s]]) { used[slots[s]] = events[i].id; parts.push(wrap(slots[s], ART[events[i][slots[s]]])); }
            }
        }
        return parts.join('');
    }

    function currentEvents() {
        var q = /[?&]festive=([a-z0-9]+)/i.exec(location.search), now = new Date(), i, only;
        if (q) {
            if (q[1] === 'all' && window.console) console.log('festive ids:', EVENTS.map(function (e) { return e.id; }).join(', '));
            for (i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === q[1]) only = [EVENTS[i]];
            if (only) return only;
        }
        return activeEvents(dayNo(now.getFullYear(), now.getMonth() + 1, now.getDate()));
    }

    function decorate() {
        var events = currentEvents(), art, imgs, i, img, host, svg;
        if (!ENABLED || !events.length) return;
        art = pickArt(events);
        if (!art) return;
        imgs = document.querySelectorAll('img.nav-brand-mark, img.auth-logo-mark');
        for (i = 0; i < imgs.length; i++) {
            img = imgs[i]; host = img.parentNode;
            if (!host || img.getAttribute('data-festive')) continue;
            img.setAttribute('data-festive', events[0].id);
            if (window.getComputedStyle(host).position === 'static') host.style.position = 'relative';
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('class', 'cbn-festive');
            svg.setAttribute('viewBox', '0 0 100 72.5');
            svg.setAttribute('preserveAspectRatio', 'none');
            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('focusable', 'false');
            svg.setAttribute('title', events[0].vn);
            svg.style.cssText = 'position:absolute;pointer-events:none;overflow:visible;z-index:5';
            svg.innerHTML = art;
            host.appendChild(svg);
            (function (img, svg) {
                function fit() {
                    svg.style.left = img.offsetLeft + 'px'; svg.style.top = img.offsetTop + 'px';
                    svg.style.width = img.offsetWidth + 'px'; svg.style.height = img.offsetHeight + 'px';
                }
                fit();
                img.addEventListener('load', fit);
                window.addEventListener('resize', fit);
                if (window.requestAnimationFrame) window.requestAnimationFrame(fit);
            })(img, svg);
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorate); else decorate();
})();

// CBNoj: hiệu ứng khi chuyển trang / gửi biểu mẫu và logo biến hình (CSS ở resources/cbn/_motion.scss).
(function () {
    'use strict';
    var ENABLED = true;
    if (!ENABLED || !window.URL || !window.fetch) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var timers = [], bar = null, card = null, busyBtn = null, swapped = [], svgText = {};

    function cbnUi() { return document.body && document.body.classList.contains('cbn-ui'); }

    function iconUrl(name) {
        var link = document.querySelector('link[href*="cbn-theme.css"]');
        var base = link ? link.getAttribute('href').replace(/cbn-theme\.css.*$/, '') : '/static/';
        return base + 'icons/' + name;
    }

    // Mỗi lần gọi trả về một blob URL mới để hoạt ảnh SVG chạy lại từ đầu.
    function preload(name) {
        fetch(iconUrl(name)).then(function (r) { return r.ok ? r.text() : null; })
            .then(function (t) { if (t) svgText[name] = t; }).catch(function () {});
    }

    // `skip` > 0: bắt đầu từ giữa chuỗi (đã thành 4 chấm) để thấy chuyển động ngay khi vừa hiện.
    function morphSrc(name, skip) {
        var t = svgText[name];
        if (t && skip) t = t.replace(/<animate(Transform)?(?=\s)/g, '$& begin="-' + skip + 's"');
        return t ? URL.createObjectURL(new Blob([t], {type: 'image/svg+xml'})) : null;
    }

    function morph(img, name, skip) {
        var src = !reduced && morphSrc(name, skip);
        if (!img || !src || img.getAttribute('data-cbn-src')) return false;
        img.setAttribute('data-cbn-src', img.getAttribute('src'));
        img.src = src;
        swapped.push(img);
        return true;
    }

    function unmorph(img) {
        var orig = img.getAttribute('data-cbn-src');
        if (!orig) return;
        var src = img.src;
        img.setAttribute('src', orig);
        img.removeAttribute('data-cbn-src');
        URL.revokeObjectURL(src);
    }

    function stop() {
        timers.forEach(clearTimeout);
        timers = [];
        if (bar) bar.parentNode.removeChild(bar);
        if (card) card.parentNode.removeChild(card);
        bar = card = null;
        if (busyBtn) busyBtn.classList.remove('cbn-busy');
        busyBtn = null;
        swapped.splice(0).forEach(unmorph);
    }

    // `cancelled` được hỏi lại ngay trước khi hiện: trình xử lý khác có thể đã chặn việc rời trang.
    function start(cancelled, limit) {
        stop();
        timers.push(setTimeout(function () {
            if (cancelled()) return;
            bar = document.createElement('div');
            bar.id = 'cbn-progress';
            document.body.appendChild(bar);
        }, 120));
        timers.push(setTimeout(function () {
            if (cancelled()) return;
            card = document.createElement('div');
            card.id = 'cbn-loader';
            card.setAttribute('aria-hidden', 'true');
            var img = document.createElement('img');
            img.alt = '';
            img.src = (!reduced && morphSrc('logo-morph.svg', .7)) || iconUrl('logo-color.svg');
            card.appendChild(img);
            document.body.appendChild(card);
            morph(document.querySelector('img.nav-brand-mark'), 'logo-morph-white.svg', .7);
        }, 800));
        timers.push(setTimeout(stop, limit));
    }

    window.addEventListener('click', function (e) {
        if (!cbnUi() || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var a = e.target.closest && e.target.closest('a[href]');
        if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
        var href = a.getAttribute('href');
        if (!href || href.charAt(0) === '#' || /^(javascript|mailto|tel|data|blob):/i.test(href)) return;
        var u = new URL(a.href, location.href);
        if (u.origin !== location.origin) return;
        if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
        if (/\.(zip|7z|gz|pdf|png|jpe?g|gif|svg|csv|xlsx?|docx?|txt|in|out|sb3)$|download|export/i.test(u.pathname)) return;
        start(function () { return e.defaultPrevented; }, 10000);
    }, true);  // pha bắt giữ: menu trên cùng gọi stopPropagation nên pha nổi bọt không tới đây

    window.addEventListener('submit', function (e) {
        var form = e.target;
        if (!cbnUi() || e.defaultPrevented || (form.target && form.target !== '_self')) return;
        var btn = e.submitter;
        if (btn && btn.tagName === 'BUTTON') {
            busyBtn = btn;
            setTimeout(function () { if (!e.defaultPrevented && busyBtn === btn) btn.classList.add('cbn-busy'); }, 0);
        }
        var keep = busyBtn;
        // Tải tệp lên có thể lâu hơn nhiều so với chuyển trang thường.
        start(function () { return e.defaultPrevented; }, form.querySelector('input[type=file]') ? 180000 : 10000);
        busyBtn = keep;
    });

    window.addEventListener('pageshow', function (e) { if (e.persisted) stop(); });

    function init() {
        if (!cbnUi() || reduced) return;
        preload('logo-morph.svg');
        preload('logo-morph-white.svg');
        var brand = document.querySelector('img.nav-brand-mark');
        var link = brand && brand.closest('a');
        if (link) {
            var busy = false;
            link.addEventListener('mouseenter', function () {
                if (busy || card || !morph(brand, 'logo-morph-white.svg')) return;
                busy = true;
                setTimeout(function () { busy = false; if (!card) unmorph(brand); }, 2750);
            });
        }
        var auth = document.querySelector('img.auth-logo-mark');
        if (auth) {
            setTimeout(function () {
                if (morph(auth, 'logo-morph-white.svg')) setTimeout(function () { unmorph(auth); }, 2750);
            }, 700);
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// CBNoj: các chuyển động khác (vạch vàng trên menu, trượt/hiện khi cuộn, số chạy, gợn sóng nút, pháo giấy khi AC).
(function () {
    'use strict';
    var ENABLED = true;
    if (!ENABLED || !window.Element || !Element.prototype.animate) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var EASE = 'cubic-bezier(.2,.7,.3,1)';

    function cbnUi() { return document.body && document.body.classList.contains('cbn-ui'); }

    // ---- vạch vàng dưới mục menu: trượt theo chuột, đứng ở mục đang mở ----
    var ink = null;
    function buildInk() {
        if (ink || !cbnUi()) return;
        var nav = document.querySelector('nav#navigation'), list = nav && nav.querySelector('ul#nav-list');
        if (!list) return;
        var links = Array.prototype.filter.call(list.children, function (li) { return li.firstElementChild && li.firstElementChild.tagName === 'A'; })
            .map(function (li) { return li.firstElementChild; });
        ink = document.createElement('div');
        ink.id = 'cbn-ink';
        nav.appendChild(ink);

        function place(a) {
            var wide = window.matchMedia('(min-width: 1001px)').matches;
            var r = a && a.getBoundingClientRect(), n = nav.getBoundingClientRect();
            if (!wide || !r || !r.width) {
                ink.style.opacity = '0';
                nav.classList.remove('cbn-has-ink');
                return;
            }
            nav.classList.add('cbn-has-ink');
            ink.style.opacity = '1';
            ink.style.width = r.width + 'px';
            ink.style.transform = 'translate(' + (r.left - n.left) + 'px,' + (r.bottom - n.top - 3) + 'px)';
        }
        function rest() { place(list.querySelector(':scope > li > a.active')); }
        rest();
        links.forEach(function (a) {
            a.addEventListener('mouseenter', function () { ink.classList.add('cbn-ink-move'); place(a); });
        });
        list.addEventListener('mouseleave', rest);
        window.addEventListener('resize', rest);
        window.addEventListener('load', rest);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(rest);
    }

    // ---- các hàng/thẻ trượt lên lần lượt; phần dưới màn hình thì hiện khi cuộn tới ----
    var ITEMS = '.lh-card, .ct-card, .pr-row, .crs-card, .ql-card, .og-tile, .cx-tile, .lb-pod, tr.sb-row, .bp-table tbody tr, table.table tbody tr';
    function reveal() {
        var root = document.getElementById('content');
        if (!root || !window.IntersectionObserver) return;
        var items = Array.prototype.filter.call(root.querySelectorAll(ITEMS), function (el) {
            return !(el.parentElement && el.parentElement.closest(ITEMS));
        }).slice(0, 80);
        var io = new IntersectionObserver(function (entries) {
            var n = 0;
            entries.forEach(function (en) {
                if (!en.isIntersecting) return;
                io.unobserve(en.target);
                var row = en.target.tagName === 'TR';
                en.target.animate(
                    row ? [{opacity: 0}, {opacity: 1}]
                        : [{opacity: 0, transform: 'translateY(22px)'}, {opacity: 1, transform: 'none'}],
                    {duration: 420, delay: Math.min(n++, 10) * 55, easing: EASE, fill: 'backwards'});
            });
        }, {rootMargin: '0px 0px -20px 0px'});
        items.forEach(function (el) { io.observe(el); });
    }

    // ---- số thống kê chạy từ 0 ----
    function countUp() {
        Array.prototype.forEach.call(document.querySelectorAll('.lh-stats dd, .pr-stats b, .sd-score'), function (el) {
            var node = el.firstChild;
            if (!node || node.nodeType !== 3) return;
            var full = node.nodeValue, m = /^\s*(\d+)(\.\d+)?\s*$/.exec(full);
            if (!m) return;
            var end = parseFloat(full), dec = m[2] ? m[2].length - 1 : 0, t0 = null;
            if (!end) return;
            function step(t) {
                if (t0 === null) t0 = t;
                var k = Math.min((t - t0) / 700, 1);
                node.nodeValue = k < 1 ? (end * (1 - Math.pow(1 - k, 3))).toFixed(dec) : full;
                if (k < 1) requestAnimationFrame(step);
            }
            requestAnimationFrame(step);
        });
    }

    // ---- gợn sóng từ chỗ bấm ----
    window.addEventListener('pointerdown', function (e) {
        if (!cbnUi() || e.button !== 0 || !e.target.closest) return;
        var btn = e.target.closest('button, input[type=submit], input[type=button], .button, .og-btn, .ws-btn, a.nm-item');
        if (!btn || btn.disabled || btn.closest('.ace_editor')) return;
        var r = btn.getBoundingClientRect();
        if (!r.width || r.width > 900) return;
        var box = document.createElement('div'), dot = document.createElement('span');
        var size = Math.max(r.width, r.height) * 2;
        box.className = 'cbn-ripple';
        box.setAttribute('aria-hidden', 'true');
        box.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height +
            'px;border-radius:' + getComputedStyle(btn).borderRadius;
        dot.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + (e.clientX - r.left - size / 2) +
            'px;top:' + (e.clientY - r.top - size / 2) + 'px;background:' + getComputedStyle(btn).color;
        box.appendChild(dot);
        document.body.appendChild(box);
        dot.animate([{transform: 'scale(0)', opacity: .35}, {transform: 'scale(1)', opacity: 0}], {duration: 520, easing: 'ease-out', fill: 'forwards'});
        setTimeout(function () { box.parentNode.removeChild(box); }, 540);
    });

    // ---- pháo giấy khi bài vừa nộp được AC ----
    var KEY = 'cbnSubmitted';
    window.addEventListener('submit', function (e) {
        if (!e.defaultPrevented && /^\/problem\//.test(location.pathname)) {
            try { sessionStorage.setItem(KEY, String(Date.now())); } catch (err) {}
        }
    });

    function confetti() {
        var colors = ['#f2b705', '#1d3fd8', '#12a150', '#e5484d', '#8e4ec6', '#0ea5e9'];
        for (var i = 0; i < 90; i++) {
            (function (p) {
                p.className = 'cbn-confetti';
                p.setAttribute('aria-hidden', 'true');
                p.style.cssText = 'left:' + (Math.random() * 100) + 'vw;top:-20px;background:' + colors[i % colors.length];
                document.body.appendChild(p);
                var drift = (Math.random() - .5) * 240, turn = (Math.random() - .5) * 1080;
                var anim = p.animate([{transform: 'translate(0,0) rotate(0)', opacity: 1},
                    {transform: 'translate(' + drift + 'px,' + (window.innerHeight + 40) + 'px) rotate(' + turn + 'deg)', opacity: .7}],
                    {duration: 1600 + Math.random() * 1400, delay: Math.random() * 500, easing: 'cubic-bezier(.3,.4,.6,1)', fill: 'backwards'});
                anim.onfinish = function () { p.parentNode.removeChild(p); };
            })(document.createElement('i'));
        }
    }

    function watchVerdict() {
        var hero = document.getElementById('sub-hero');
        if (!hero) return;
        var holder = hero.parentNode, done = false;
        function check() {
            if (done) return;
            var chip = holder.querySelector('#sub-hero .sd-verdict .bp-chip');
            if (!chip || holder.querySelector('#sub-hero .sd-verdict .fa-spinner')) return;
            var when = 0;
            try { when = +sessionStorage.getItem(KEY) || 0; } catch (err) {}
            if (!when || Date.now() - when > 600000) return;
            var verdict = chip.textContent.trim();
            if (!verdict || verdict === 'QU' || verdict === 'P' || verdict === 'G') return;
            done = true;
            try { sessionStorage.removeItem(KEY); } catch (err) {}
            if (verdict === 'AC') {
                chip.animate([{transform: 'scale(.5)'}, {transform: 'scale(1.3)'}, {transform: 'scale(1)'}], {duration: 600, easing: 'ease-out'});
                confetti();
            } else {
                chip.animate([0, -8, 8, -6, 6, 0].map(function (x) { return {transform: 'translateX(' + x + 'px)'}; }), {duration: 500});
            }
        }
        new MutationObserver(check).observe(holder, {childList: true, subtree: true});
        check();
    }

    function init() {
        if (!cbnUi()) return;
        if (document.querySelector('.unread-notification-banner:not(.hidden)')) document.body.classList.add('cbn-unread');
        buildInk();
        reveal();
        countUp();
        watchVerdict();
    }

    window.addEventListener('pagereveal', buildInk);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
