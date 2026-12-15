/* Путеводитель по Asyl — логика приложения. Без внешних запросов и зависимостей. */
(function () {
  'use strict';

  var DATA = window.PUTEVODITEL || { situations: [], calcTypes: [], states: [], version: '0.1.0' };
  var situationsById = {};
  DATA.situations.forEach(function (s) { situationsById[s.id] = s; });

  var STORE_KEY = 'putevoditel.calc.v1';

  var app = document.getElementById('app');
  var backLink = document.getElementById('back-link');
  var topTitle = document.getElementById('top-title');
  var offlineBanner = document.getElementById('offline-banner');

  var MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

  /* ---------- Вспомогательные функции ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(dt) { return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate()); }

  function parseISODate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function startOfToday() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  function addDays(dt, n) {
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
  }

  function addMonths(dt, n) {
    var target = new Date(dt.getFullYear(), dt.getMonth() + n, 1);
    var lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    return new Date(target.getFullYear(), target.getMonth(), Math.min(dt.getDate(), lastDay));
  }

  function fmtLong(dt) {
    return WEEKDAYS[dt.getDay()] + ', ' + dt.getDate() + ' ' + MONTHS_GEN[dt.getMonth()] + ' ' + dt.getFullYear();
  }

  function pluralDays(n) {
    var n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return n + ' день';
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return n + ' дня';
    return n + ' дней';
  }

  /* ---------- Праздники и рабочие дни ---------- */

  function easterSunday(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }

  var holidayCache = {};

  function holidaysFor(y, stateId) {
    var key = y + '|' + stateId;
    if (holidayCache[key]) return holidayCache[key];
    var list = [];
    function add(month, day, name) { list.push(month + '-' + day + '|' + name); }
    function fromEaster(offset, name) {
      var e = easterSunday(y);
      var d = new Date(e.getFullYear(), e.getMonth(), e.getDate() + offset);
      add(d.getMonth() + 1, d.getDate(), name);
    }
    function has(id) { return stateId === id; }

    add(1, 1, 'Новый год (Neujahr)');
    fromEaster(-2, 'Страстная пятница (Karfreitag)');
    fromEaster(1, 'Пасхальный понедельник (Ostermontag)');
    add(5, 1, 'День труда (Tag der Arbeit)');
    fromEaster(39, 'Вознесение (Christi Himmelfahrt)');
    fromEaster(50, 'Второй день Троицы (Pfingstmontag)');
    add(10, 3, 'День немецкого единства (Tag der Deutschen Einheit)');
    add(12, 25, '1-й день Рождества (1. Weihnachtstag)');
    add(12, 26, '2-й день Рождества (2. Weihnachtstag)');

    if (!stateId) { holidayCache[key] = list; return list; }

    if (has('bw') || has('by') || has('st')) add(1, 6, 'Богоявление (Heilige Drei Könige)');
    if (has('bw') || has('by') || has('he') || has('nw') || has('rp') || has('sl')) fromEaster(60, 'Тело Христово (Fronleichnam)');
    if (has('by')) add(8, 15, 'Успение Марии (Mariä Himmelfahrt, не во всех общинах Баварии)');
    if (has('sl')) add(8, 15, 'Успение Марии (Mariä Himmelfahrt)');
    if (has('bw') || has('nw') || has('rp') || has('sl')) add(11, 1, 'День всех святых (Allerheiligen)');
    if (has('by')) add(11, 1, 'День всех святых (Allerheiligen, не во всех общинах Баварии)');
    if (has('be') || has('mv')) add(3, 8, 'Международный женский день (Internationaler Frauentag)');
    if (has('th')) add(9, 20, 'Всемирный день ребёнка (Weltkindertag)');
    if (['bb', 'hb', 'hh', 'mv', 'ni', 'sn', 'st', 'sh', 'th'].indexOf(stateId) >= 0) {
      add(10, 31, 'День Реформации (Reformationstag)');
    }
    if (has('sn')) {
      var nov22 = new Date(y, 10, 22);
      var back = (nov22.getDay() - 3 + 7) % 7;
      add(11, 22 - back, 'День покаяния и молитвы (Buß- und Bettag)');
    }
    holidayCache[key] = list;
    return list;
  }

  function nonWorkingName(dt, stateId) {
    var w = dt.getDay();
    if (w === 6) return 'суббота';
    if (w === 0) return 'воскресенье';
    // Без выбранной земли проверяем общегерманские праздники; земельные добавляются, если земля выбрана.
    var list = holidaysFor(dt.getFullYear(), stateId || null);
    var needle = (dt.getMonth() + 1) + '-' + dt.getDate() + '|';
    for (var i = 0; i < list.length; i++) {
      if (list[i].indexOf(needle) === 0) return list[i].slice(needle.length);
    }
    return null;
  }

  /* ---------- Расчёт срока ---------- */

  function calcDeadline(delivery, type, stateId) {
    var base = type.kind === 'days' ? addDays(delivery, type.n) : addMonths(delivery, type.n);
    var finalDate = base;
    var skipped = [];
    var guard = 0;
    while (guard++ < 60) {
      var name = nonWorkingName(finalDate, stateId);
      if (!name) break;
      skipped.push({ date: new Date(finalDate.getTime()), name: name });
      finalDate = addDays(finalDate, 1);
    }
    return { base: base, final: finalDate, skipped: skipped, shifted: skipped.length > 0 };
  }

  function calcResultHtml(delivery, type, stateId) {
    var r = calcDeadline(delivery, type, stateId);
    var today = startOfToday();
    var diff = Math.round((r.final - today) / 86400000);
    var status, statusClass;
    if (diff > 0) { status = 'Осталось ' + pluralDays(diff); statusClass = 'ok'; }
    else if (diff === 0) { status = 'Последний день — сегодня'; statusClass = 'today'; }
    else { status = 'Срок прошёл ' + pluralDays(-diff) + ' назад'; statusClass = 'over'; }

    var h = '<div class="result' + (diff < 0 ? ' result--over' : '') + '">';
    h += '<div class="result-label">Последний день срока</div>';
    h += '<div class="result-date">' + fmtLong(r.final) + '</div>';
    h += '<div class="result-status result-status--' + statusClass + '">' + status + '</div>';
    h += '<dl class="result-list">';
    h += '<div><dt>Дата вручения</dt><dd>' + fmtLong(delivery) + '</dd></div>';
    h += '<div><dt>Срок</dt><dd>' + esc(type.label) + '</dd></div>';
    if (type.law) h += '<div><dt>Основание</dt><dd>' + esc(type.law) + '</dd></div>';
    if (r.shifted) {
      var names = r.skipped.map(function (s) { return s.name; }).join(', ');
      h += '<div><dt>Без переноса</dt><dd>' + fmtLong(r.base) + '</dd></div>';
      h += '<div><dt>Перенос</dt><dd>Последний день выпадает на ' + esc(names) + '. По общему правилу срок переносится на следующий рабочий день — ' + fmtLong(r.final) + '.</dd></div>';
    }
    h += '</dl>';
    h += '<p class="result-todo"><strong>Что делать:</strong> ' + esc(type.todo) + '</p>';
    if (diff < 0) {
      h += '<div class="note note--danger"><strong>Срок уже прошёл.</strong> Не оставайтесь с этим один на один: срочно обратитесь в Beratung или к адвокату.</div>';
    }
    if (!stateId) {
      h += '<div class="note note--info">Земля не выбрана: общегерманские праздники учтены, а праздники вашей земли — нет. Если последний день — праздник земли, срок может сдвинуться. Выберите землю или проверьте сами.</div>';
    }
    h += '<div class="note note--warn"><strong>Проверьте Rechtsbehelfsbelehrung в вашем письме.</strong> Калькулятор — только ориентир, а не юридическая консультация. Если срок в письме другой или вы сомневаетесь — идите в Beratung или к адвокату.</div>';
    if (stateId === 'by') {
      h += '<p class="hint">В Баварии праздники 15 августа и 1 ноября действуют не во всех общинах — уточните для своего города.</p>';
    }
    if (stateId === 'sn' || stateId === 'th') {
      h += '<p class="hint">В Саксонии и Тюрингии Fronleichnam действует только в некоторых общинах и здесь не учтён — уточните для своего города.</p>';
    }
    h += '</div>';
    return h;
  }

  /* ---------- Сохранение настроек калькулятора (только localStorage) ---------- */

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var st = raw ? JSON.parse(raw) : {};
      return st && typeof st === 'object' ? st : {};
    } catch (e) { return {}; }
  }

  function saveState(st) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (e) { /* приватный режим и т.п. */ }
  }

  function clearState() {
    try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
  }

  /* ---------- Экраны ---------- */

  function disclaimerHtml() {
    return '<div class="note note--warn"><strong>Важно.</strong> Это ориентир простыми словами, а не юридическая консультация. При отказе и депортации (Abschiebung) срочно обратитесь в Beratung или к адвокату. Всегда проверяйте своё письмо и раздел Rechtsbehelfsbelehrung.</div>';
  }

  function renderHome() {
    var tiles = DATA.situations.map(function (s) {
      return '<a class="tile' + (s.urgent ? ' tile--urgent' : '') + '" href="#/s/' + encodeURIComponent(s.id) + '">' +
        '<span class="tile-icon" aria-hidden="true">' + s.icon + '</span>' +
        '<span class="tile-text">' +
          '<span class="tile-title">' + esc(s.title) + '</span>' +
          '<span class="tile-sub">' + esc(s.short) + '</span>' +
        '</span>' +
        (s.urgent ? '<span class="tile-badge">срочно</span>' : '') +
        '<span class="tile-chev" aria-hidden="true">›</span>' +
      '</a>';
    }).join('');

    return '<section class="view">' +
      '<h1 class="view-title">Что случилось?</h1>' +
      '<p class="lead">Выберите ситуацию. Объясним простыми словами, что делать, какие сроки и что сказать в ведомстве.</p>' +
      '<div class="note note--warn"><strong>Это ориентир, а не юридическая консультация.</strong> При отказе и депортации (Abschiebung) срочно идите в Beratung или к адвокату.</div>' +
      '<nav class="tiles" aria-label="Жизненные ситуации">' + tiles + '</nav>' +
      '<div class="tools">' +
        '<a class="tool-link" href="#/calc"><span aria-hidden="true">📅</span> Калькулятор сроков</a>' +
        '<a class="tool-link" href="#/about"><span aria-hidden="true">🔒</span> О приложении и приватности</a>' +
      '</div>' +
      '<p class="hint center">Работает офлайн · Без регистрации · Данные не отправляются на сервер</p>' +
    '</section>';
  }

  function section(title, inner) {
    return '<section class="block"><h2 class="block-title">' + esc(title) + '</h2>' + inner + '</section>';
  }

  function renderSituation(s) {
    var h = '<article class="view situation">';

    h += '<div class="sit-head">' +
      '<div class="sit-icon" aria-hidden="true">' + s.icon + '</div>' +
      '<div><h1 class="view-title">' + esc(s.title) + '</h1><p class="lead">' + esc(s.short) + '</p></div>' +
    '</div>';

    if (s.urgent) {
      h += '<div class="note note--danger"><strong>Срочно.</strong> ' + esc(s.urgent) + '</div>';
    }

    h += section('Что это значит', s.meaning.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join(''));

    h += section('Что делать по шагам',
      '<ol class="steps">' + s.steps.map(function (st) { return '<li>' + esc(st) + '</li>'; }).join('') + '</ol>');

    h += section('Сроки', s.deadlines.map(function (d) {
      return '<div class="deadline' + (d.uncertain ? ' deadline--unknown' : '') + '">' +
        '<div class="deadline-title">' + (d.uncertain ? '<span class="deadline-flag" aria-hidden="true">i</span>' : '') + esc(d.title) + '</div>' +
        '<div class="deadline-text">' + esc(d.text) + '</div>' +
        (d.law ? '<div class="deadline-law">' + esc(d.law) + '</div>' : '') +
      '</div>';
    }).join(''));

    h += section('Куда обращаться', '<ul class="contacts">' + s.contacts.map(function (c) {
      return '<li><strong>' + esc(c.name) + '</strong><span>' + esc(c.text) + '</span></li>';
    }).join('') + '</ul>');

    h += section('Готовые фразы по-немецки',
      '<p class="hint">Покажите экран или скопируйте фразу. Русский перевод — под немецким текстом.</p>' +
      s.phrases.map(function (p) {
        return '<div class="phrase">' +
          '<div class="phrase-body">' +
            '<div class="phrase-de" lang="de">' + esc(p.de) + '</div>' +
            '<div class="phrase-ru">' + esc(p.ru) + '</div>' +
          '</div>' +
          '<button type="button" class="copy-btn" data-copy="' + esc(p.de) + '" aria-label="Скопировать фразу">Копировать</button>' +
        '</div>';
      }).join(''));

    h += section('Немецкие термины', '<dl class="terms">' + s.terms.map(function (t) {
      return '<div class="term"><dt lang="de">' + esc(t.de) + '</dt><dd>' + esc(t.ru) + '</dd></div>';
    }).join('') + '</dl>');

    h += disclaimerHtml();

    h += '<div class="actions">' +
      '<a class="btn btn--primary" href="#/calc"><span aria-hidden="true">📅</span> Посчитать срок</a>' +
      '<a class="btn btn--ghost" href="#/">← Все ситуации</a>' +
    '</div>';

    h += '</article>';
    return h;
  }

  function renderCalc() {
    var st = loadState();
    var types = DATA.calcTypes.map(function (t) {
      return '<option value="' + esc(t.id) + '"' + (st.type === t.id ? ' selected' : '') + '>' + esc(t.label) + '</option>';
    }).join('');
    var states = '<option value="">Не знаю — праздники не проверять</option>' + DATA.states.map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (st.state === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>';
    }).join('');

    return '<section class="view">' +
      '<h1 class="view-title">Калькулятор сроков</h1>' +
      '<p class="lead">Введите дату вручения письма и выберите тип срока — покажем последний день.</p>' +
      '<div class="note note--warn"><strong>Это ориентир.</strong> Проверьте Rechtsbehelfsbelehrung в своём письме. Если сомневаетесь — идите в Beratung или к адвокату.</div>' +
      '<form id="calc-form" class="form" novalidate>' +
        '<label class="field">' +
          '<span class="field-label">Дата вручения письма</span>' +
          '<input type="date" id="calc-date" class="input" value="' + esc(st.date || '') + '" required>' +
          '<span class="field-hint">Дата, когда письмо вручили (Zustellung), а не дата, которая стоит в письме. Обычно она на конверте или в уведомлении.</span>' +
        '</label>' +
        '<label class="field">' +
          '<span class="field-label">Тип срока</span>' +
          '<select id="calc-type" class="input">' + types + '</select>' +
        '</label>' +
        '<label class="field">' +
          '<span class="field-label">Земля, где ведомство или суд</span>' +
          '<select id="calc-state" class="input">' + states + '</select>' +
          '<span class="field-hint">Нужна, чтобы учесть праздники. Если не знаете — оставьте «Не знаю».</span>' +
        '</label>' +
        '<div class="form-actions">' +
          '<button type="submit" class="btn btn--primary">Рассчитать</button>' +
          '<button type="button" id="calc-clear" class="btn btn--ghost">Очистить</button>' +
        '</div>' +
      '</form>' +
      '<div id="calc-result" class="result-wrap" aria-live="polite"></div>' +
      '<div class="note note--info"><strong>Как считаем.</strong> День вручения не считается, отсчёт идёт со следующего дня. Срок в неделях заканчивается в тот же день недели, срок в месяцах — в то же число следующего месяца (если такого числа нет — в последний день месяца). Если последний день выпадает на субботу, воскресенье или праздник, срок обычно переносится на следующий рабочий день. Общегерманские праздники учитываются всегда, праздники земли — если она выбрана.</div>' +
      '<p class="hint">Введённая дата, тип срока и земля сохраняются только в этом браузере и никуда не отправляются.</p>' +
      disclaimerHtml() +
    '</section>';
  }

  function renderAbout() {
    var v = DATA.version || '0.1.0';
    function li(items) {
      return '<ul class="plain-list">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>';
    }
    return '<section class="view">' +
      '<h1 class="view-title">О приложении</h1>' +
      '<p class="lead">Прототип путеводителя по законам Германии для людей, которые проходят процедуру Asyl. Версия ' + esc(v) + '.</p>' +

      section('Приватность', li([
        'Нет регистрации, аккаунтов, рекламы и аналитики.',
        'Приложение не отправляет данные на сервер: все файлы и тексты уже лежат в телефоне.',
        'Введённая в калькуляторе дата, тип срока и земля сохраняются только в памяти этого браузера (localStorage) — чтобы не вводить их заново. Их можно удалить кнопкой ниже.',
        'Приложение не скачивает ничего из интернета: ни шрифтов, ни картинок, ни скриптов.'
      ]) +
      '<button type="button" id="clear-data" class="btn btn--ghost btn--small">Удалить сохранённые данные</button>' +
      '<p id="clear-status" class="hint" role="status"></p>') +

      section('Офлайн-режим', li([
        'После первой загрузки все файлы сохраняются в кэш браузера, и приложение открывается без интернета — в том числе с экрана «Домой».',
        'Для первой загрузки и для обновления версии интернет нужен. Если приложение открыто без сети, оно использует сохранённую версию.'
      ])) +

      section('Как считается срок', li([
        'День вручения не считается, отсчёт идёт со следующего дня.',
        'Срок в неделях заканчивается в соответствующий день недели (2 недели = 14 дней, 1 неделя = 7 дней).',
        'Срок в месяцах заканчивается в то же число следующего месяца; если такого числа нет — в последний день месяца.',
        'Если последний день — суббота, воскресенье или праздник, срок по общему правилу переносится на следующий рабочий день.',
        'Общегерманские праздники учитываются всегда. Праздники федеральной земли добавляются, если она выбрана. В некоторых общинах есть местные особенности — проверьте для своего города.',
        'Калькулятор — ориентир. Точный срок и порядок обжалования указаны в Rechtsbehelfsbelehrung вашего письма.'
      ])) +

      '<div class="note note--danger"><strong>Если пришёл отказ или речь о депортации (Abschiebung)</strong> — не ждите и не идите в Ausländerbehörde. Срочно обратитесь в независимую Beratung или к адвокату по миграционному праву.</div>' +

      section('Что не работает на iPhone (Safari)', li([
        'Приложение не устанавливается из App Store и не открывается как файл. Его добавляют через «Поделиться» → «На экран Домой» и только с сайта, открытого по HTTPS (например, GitHub Pages).',
        'Если открыть приложение по обычному http-адресу (например, по IP компьютера в той же сети), Safari на iPhone не включит офлайн-режим и установка на экран «Домой» не даст полноценную автономную работу. Нужен HTTPS.',
        'На iPhone нет push-уведомлений от приложения и напоминаний о сроках: приложение не следит за датами и не пишет вам.',
        'Нет фонового обновления: новые версии подтягиваются, только когда вы открываете приложение с интернетом.',
        'Нет синхронизации между устройствами и резервной копии. Если удалить значок с экрана «Домой» или очистить данные Safari, сохранённые в калькуляторе дата и настройки исчезнут.',
        'Калькулятор не заменяет проверку письма и консультацию: он не знает, что написано в вашем Rechtsbehelfsbelehrung.'
      ])) +

      disclaimerHtml() +
      '<p class="hint center">Прототип · Без регистрации · Без отправки данных на сервер</p>' +
    '</section>';
  }

  /* ---------- Роутер ---------- */

  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home' };
    if (parts[0] === 's' && parts[1]) return { name: 'situation', id: decodeURIComponent(parts[1]) };
    if (parts[0] === 'calc') return { name: 'calc' };
    if (parts[0] === 'about') return { name: 'about' };
    return { name: 'home' };
  }

  var currentRoute = null;

  function setBack(visible) {
    backLink.classList.toggle('is-hidden', !visible);
    backLink.setAttribute('aria-hidden', visible ? 'false' : 'true');
    if (visible) backLink.removeAttribute('tabindex');
    else backLink.setAttribute('tabindex', '-1');
  }

  function render() {
    var route = parseHash();
    currentRoute = route;

    if (route.name === 'situation') {
      var s = situationsById[route.id];
      if (!s) { location.replace('#/'); return; }
      app.innerHTML = renderSituation(s);
      topTitle.textContent = s.title;
      setBack(true);
      document.title = s.title + ' — Путеводитель по Asyl';
      afterSituationRender();
    } else if (route.name === 'calc') {
      app.innerHTML = renderCalc();
      topTitle.textContent = 'Сроки';
      setBack(true);
      document.title = 'Калькулятор сроков — Путеводитель по Asyl';
      initCalc();
    } else if (route.name === 'about') {
      app.innerHTML = renderAbout();
      topTitle.textContent = 'О приложении';
      setBack(true);
      document.title = 'О приложении — Путеводитель по Asyl';
      initAbout();
    } else {
      app.innerHTML = renderHome();
      topTitle.textContent = 'Путеводитель';
      setBack(false);
      document.title = 'Путеводитель по Asyl';
    }

    window.scrollTo(0, 0);
  }

  /* ---------- Копирование фраз ---------- */

  function copyText(text, btn) {
    function show(ok) {
      var old = btn.getAttribute('data-old-label') || btn.textContent;
      btn.setAttribute('data-old-label', old);
      btn.textContent = ok ? 'Скопировано ✓' : 'Не удалось';
      btn.classList.toggle('copied', ok);
      window.setTimeout(function () {
        btn.textContent = old;
        btn.classList.remove('copied');
      }, 1600);
    }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        show(ok);
      } catch (e) { show(false); }
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { show(true); }, fallback);
    } else {
      fallback();
    }
  }

  app.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.copy-btn') : null;
    if (!btn) return;
    copyText(btn.getAttribute('data-copy') || '', btn);
  });

  function afterSituationRender() { /* задел для будущих улучшений */ }

  /* ---------- Калькулятор ---------- */

  function initCalc() {
    var form = document.getElementById('calc-form');
    var dateInput = document.getElementById('calc-date');
    var typeSelect = document.getElementById('calc-type');
    var stateSelect = document.getElementById('calc-state');
    var clearBtn = document.getElementById('calc-clear');
    var resultBox = document.getElementById('calc-result');
    if (!form) return;

    var saved = loadState();
    if (saved.date && parseISODate(saved.date)) {
      update();
    }

    function persist() {
      saveState({
        date: dateInput.value,
        type: typeSelect.value,
        state: stateSelect.value
      });
    }

    function update() {
      var delivery = parseISODate(dateInput.value);
      var type = null;
      for (var i = 0; i < DATA.calcTypes.length; i++) {
        if (DATA.calcTypes[i].id === typeSelect.value) { type = DATA.calcTypes[i]; break; }
      }
      if (!delivery) {
        resultBox.innerHTML = '<div class="note note--info">Сначала выберите дату вручения письма.</div>';
        return;
      }
      if (!type) type = DATA.calcTypes[0];
      resultBox.innerHTML = calcResultHtml(delivery, type, stateSelect.value || null);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      persist();
      update();
      var box = document.getElementById('calc-result');
      if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    [dateInput, typeSelect, stateSelect].forEach(function (el) {
      el.addEventListener('change', function () {
        persist();
        if (parseISODate(dateInput.value)) update();
      });
    });

    clearBtn.addEventListener('click', function () {
      dateInput.value = '';
      typeSelect.selectedIndex = 0;
      stateSelect.selectedIndex = 0;
      clearState();
      resultBox.innerHTML = '';
    });
  }

  /* ---------- О приложении ---------- */

  function initAbout() {
    var btn = document.getElementById('clear-data');
    var status = document.getElementById('clear-status');
    if (!btn) return;
    btn.addEventListener('click', function () {
      clearState();
      btn.textContent = 'Сохранённые данные удалены';
      btn.disabled = true;
      if (status) status.textContent = 'Дата, тип срока и земля из калькулятора удалены с этого устройства.';
    });
  }

  /* ---------- Интернет / офлайн ---------- */

  function updateOnline() {
    if (offlineBanner) offlineBanner.hidden = navigator.onLine !== false;
  }
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  updateOnline();

  /* ---------- Старт ---------- */

  window.addEventListener('hashchange', render);
  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function (err) {
        if (window.console && console.warn) console.warn('Service worker не зарегистрирован:', err);
      });
    });
  }
})();
