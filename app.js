/* Путеводитель по Asyl — логика приложения. Без внешних запросов и зависимостей. */
(function () {
  'use strict';

  var DATA = window.PUTEVODITEL || { situations: [], calcTypes: [], states: [], schemes: [], version: '1.1.0' };
  var situationsById = {};
  DATA.situations.forEach(function (s) { situationsById[s.id] = s; });

  var STORE_KEY = 'putevoditel.calc.v1';
  var FAVORITES_KEY = 'asyl-favorites-v1';
  var DEADLINES_KEY = 'asyl-deadlines-v1';
  var SETTINGS_KEY = 'asyl-settings-v1';
  var THEME_COLORS = { light: '#0b4fc4', dark: '#051a45' };
  var settings = { theme: 'auto', textSize: 'normal' };
  var themeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  var app = document.getElementById('app');
  var backLink = document.getElementById('back-link');
  var topTitle = document.getElementById('top-title');
  var topActions = document.getElementById('top-actions');
  var offlineBanner = document.getElementById('offline-banner');
  var bottomNavItems = document.querySelectorAll('.bottom-nav__item');
  var bottomNav = document.querySelector('.bottom-nav');
  var APP_URL = 'https://mikheilermakov-eng.github.io/asyl-putevoditel/';

  /* Ссылка на канал WhatsApp. Пока пусто — кнопка показывает заглушку.
     Вставьте адрес канала одной строкой, например 'https://whatsapp.com/channel/...'. */
  var WHATSAPP_CHANNEL_URL = '';

  var TOP_INFO_HTML = '<a class="topbar-icon topbar-info" href="#/about" aria-label="О приложении и приватности">i</a>';

  function setTopActions(favHtml) {
    if (!topActions) return;
    topActions.innerHTML = (favHtml || '') + TOP_INFO_HTML;
  }

  var MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

  /* Строки интерфейса 1.2.0 — собраны в одном месте, чтобы позже перевести всё разом. */
  var UI = {
    offline: 'Нет интернета, работает офлайн',
    online: 'Есть интернет, приложение обновлено',
    nearest: 'Ближайший срок',
    important: 'Важно',
    today: 'сегодня',
    tomorrow: 'завтра',
    noteLabel: 'Заметка',
    notePlaceholder: 'Например: что принести, куда идти',
    repeatMonthly: 'Повторять каждый месяц',
    reminderLabel: 'Напомнить заранее',
    reminderOptions: { '0': 'В день срока', '1': 'За 1 день', '3': 'За 3 дня', '7': 'За 7 дней' },
    reminderLabels: { '0': 'в день срока', '1': 'за 1 день', '3': 'за 3 дня', '7': 'за 7 дней' },
    reminderHint: 'Приложение не присылает push-уведомления. Напомнит баннер при открытии и календарь.',
    repeatMeta: 'Каждый месяц',
    reminderPrefix: 'Напоминание: ',
    done: 'Сделано',
    skipMonth: 'Пропустить в этом месяце',
    hideNearest: 'Скрыть до следующего открытия',
    saving: 'Сохраняю…',
    saved: 'Сохранено',
    searchOpen: 'Открыть поиск',
    searchClose: 'Закрыть поиск',
    personalResults: 'В моих записях',
    personalDeadline: 'Срок',
    personalFavorite: 'Избранное',
    noLawResults: 'В законах ничего не найдено. Попробуйте другое слово, номер параграфа или тему из списка.',
    progressLabel: 'Сколько времени прошло до срока',
    monthOnly: 'Отметить можно только срок этого месяца.',
    doneStatus: 'Отмечено: сделано в этом месяце.',
    skipStatus: 'Этот месяц пропущен.',
    noteSaved: 'Заметка сохранена.',
    noteSaveError: 'Не удалось сохранить заметку: память браузера недоступна.'
  };

  var reduceMotionMedia = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function prefersReducedMotion() { return !!(reduceMotionMedia && reduceMotionMedia.matches); }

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

  /* ---------- Настройки: тема и размер текста (только localStorage) ---------- */

  function loadSettings() {
    var st = { theme: 'auto', textSize: 'normal' };
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        if (parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'auto') st.theme = parsed.theme;
        if (parsed.textSize === 'large' || parsed.textSize === 'normal') st.textSize = parsed.textSize;
      }
    } catch (e) { /* приватный режим и т.п. */ }
    return st;
  }

  function saveSettings(st) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(st)); } catch (e) { /* ignore */ }
  }

  function resolveTheme(mode) {
    if (mode === 'light' || mode === 'dark') return mode;
    return (themeMedia && themeMedia.matches) ? 'dark' : 'light';
  }

  function applySettings() {
    var resolved = resolveTheme(settings.theme);
    var html = document.documentElement;
    html.setAttribute('data-theme', resolved);
    html.setAttribute('data-theme-mode', settings.theme);
    html.setAttribute('data-text-size', settings.textSize === 'large' ? 'large' : 'normal');
    var meta = document.getElementById('theme-color');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? THEME_COLORS.dark : THEME_COLORS.light);
  }

  function syncSettingsUi() {
    var themeBtns = document.querySelectorAll('[data-setting-theme]');
    themeBtns.forEach(function (btn) {
      btn.setAttribute('aria-checked', btn.getAttribute('data-setting-theme') === settings.theme ? 'true' : 'false');
    });
    var sizeBtns = document.querySelectorAll('[data-setting-size]');
    sizeBtns.forEach(function (btn) {
      btn.setAttribute('aria-checked', btn.getAttribute('data-setting-size') === settings.textSize ? 'true' : 'false');
    });
  }

  function updateSetting(key, value) {
    if (key === 'theme' && (value === 'auto' || value === 'light' || value === 'dark')) settings.theme = value;
    if (key === 'textSize' && (value === 'normal' || value === 'large')) settings.textSize = value;
    saveSettings(settings);
    applySettings();
    syncSettingsUi();
    var st = document.getElementById('settings-status');
    if (st) st.textContent = 'Настройки сохранены';
  }

  function onSystemThemeChange() {
    if (settings.theme === 'auto') applySettings();
  }

  function initSettings() {
    settings = loadSettings();
    applySettings();
    if (themeMedia) {
      if (themeMedia.addEventListener) themeMedia.addEventListener('change', onSystemThemeChange);
      else if (themeMedia.addListener) themeMedia.addListener(onSystemThemeChange);
    }
    window.addEventListener('pageshow', function () {
      settings = loadSettings();
      applySettings();
      syncSettingsUi();
    });
  }

  /* Заголовок шапки всегда помещается целиком: CSS переносит по словам, а JS при необходимости
     чуть уменьшает шрифт (в пределах 10–16px), чтобы текст не обрезался. */
  function fitTopTitle() {
    if (!topTitle) return;
    var w = window.innerWidth || document.documentElement.clientWidth || 375;
    var size = Math.max(10, Math.min(15, w * 0.038));
    topTitle.style.fontSize = size + 'px';
    var guard = 0;
    while (size > 9.5 && guard < 30 &&
      (topTitle.scrollHeight > topTitle.clientHeight + 1 || topTitle.scrollWidth > topTitle.clientWidth + 1)) {
      size -= 0.5;
      topTitle.style.fontSize = size + 'px';
      guard++;
    }
  }

  /* ---------- Поиск по законам: база, нормализация, словарь ---------- */

  var lawsDb = null;
  var lawsLoadPromise = null;
  var searchIndex = null;
  var searchExact = null;
  var searchLawByAbbr = null;
  var searchBuildPromise = null;
  var lastSearchQuery = '';
  var searchResults = [];
  var searchShown = 0;
  var searchRegexes = [];
  var searchDebounceTimer = null;
  var SEARCH_PAGE = 50;

  var RU_TOPICS = [
    { key: 'отказ', terms: ['Ablehnung'] },
    { key: 'депортация', terms: ['Abschiebung'] },
    { key: 'выплаты', terms: ['Leistungen'] },
    { key: 'пособие', terms: ['Leistungen'] },
    { key: 'работа', terms: ['Beschäftigung', 'Arbeitserlaubnis'] },
    { key: 'жильё', terms: ['Unterkunft', 'Wohnung'] },
    { key: 'суд', terms: ['Klage', 'Gericht'] },
    { key: 'иск', terms: ['Klage', 'Gericht'] },
    { key: 'срок', terms: ['Frist'] },
    { key: 'интервью', terms: ['Anhörung'] },
    { key: 'переводчик', terms: ['Dolmetscher'] },
    { key: 'медицинская помощь', terms: ['Krankenbehandlung'] },
    { key: 'дети', terms: ['Kinder'] },
    { key: 'школа', terms: ['Schule'] },
    { key: 'язык', terms: ['Integrationskurs', 'Sprachkurs'] },
    { key: 'курсы', terms: ['Integrationskurs', 'Sprachkurs'] },
    { key: 'регистрация', terms: ['Anmeldung', 'Registrierung'] },
    { key: 'переезд', terms: ['Umverteilung', 'Zuweisung'] },
    { key: 'семья', terms: ['Familie'] },
    { key: 'документы', terms: ['Ausweis', 'Pass'] },
    { key: 'штраф', terms: ['Bußgeld'] },
    { key: 'полиция', terms: ['Polizei'] },
    { key: 'договор', terms: ['Vertrag'] },
    { key: 'аренда', terms: ['Miete'] },
    { key: 'зарплата', terms: ['Arbeitsentgelt', 'Mindestlohn'] },
    { key: 'отпуск', terms: ['Urlaub'] },
    { key: 'увольнение', terms: ['Kündigung'] },
    { key: 'счёт в банке', terms: ['Basiskonto'] },
    { key: 'дискриминация', terms: ['Benachteiligung'] },
    { key: 'персональные данные', terms: ['personenbezogene Daten'] },
    { key: 'гражданство', terms: ['Einbürgerung'] },
    { key: 'вид на жительство', terms: ['Aufenthaltstitel'] },
    { key: 'воссоединение семьи', terms: ['Familiennachzug'] },
    { key: 'дублин', terms: ['Dublin', 'Überstellung'] },
    { key: 'безопасная страна', terms: ['sicheres Herkunftsland'] }
  ];

  var RU_STOP = {
    'в': 1, 'на': 1, 'по': 1, 'и': 1, 'с': 1, 'к': 1, 'о': 1, 'об': 1,
    'для': 1, 'от': 1, 'до': 1, 'за': 1, 'из': 1, 'у': 1, 'не': 1, 'а': 1,
    'но': 1, 'или': 1, 'что': 1, 'как': 1, 'это': 1, 'же': 1, 'ли': 1,
    'бы': 1, 'при': 1, 'про': 1, 'над': 1, 'под': 1, 'без': 1, 'мне': 1,
    'меня': 1, 'мой': 1, 'моя': 1, 'моё': 1, 'мое': 1, 'мои': 1, 'есть': 1,
    'нужно': 1, 'можно': 1
  };

  var RU_WORDS = {};
  var RU_PHRASES = {};
  var RU_MAX_PHRASE = 1;

  function ruFold(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }

  function fold(s) {
    var v = String(s == null ? '' : s).toLowerCase();
    v = v.replace(/ß/g, 'ss');
    v = v.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u');
    v = v.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
    if (v.normalize) v = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return v.replace(/\s+/g, ' ').trim();
  }

  function lawKey(s) {
    return fold(s).replace(/[^a-z0-9]+/g, '');
  }

  function enbezNumber(enbez) {
    var m = String(enbez || '').match(/([0-9]+[a-z]?)/i);
    return m ? m[1].toLowerCase() : '';
  }

  function enbezType(enbez) {
    var s = String(enbez || '').toLowerCase();
    if (/^art(ikel)?\b/.test(s)) return 'art';
    if (/^§/.test(s)) return '§';
    return '';
  }

  (function initRuTopics() {
    RU_TOPICS.forEach(function (t) {
      var norm = ruFold(t.key);
      t.norm = norm;
      t.terms = t.terms.map(fold);
      var words = norm.split(' ');
      if (words.length === 1) RU_WORDS[words[0]] = t;
      else RU_PHRASES[norm] = t;
      if (words.length > RU_MAX_PHRASE) RU_MAX_PHRASE = words.length;
    });
  })();

  function parseExactQuery(q) {
    var low = String(q || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!low) return null;
    var m;

    // «§ 61 AsylG», «Art. 16a GG», «Artikel 17 EU 604/2013»
    m = low.match(/^(§|art\.?|artikel)\s*([0-9]+[a-z]?)(?:\s+abs\.?\s*[0-9]+)?\s+(.+)$/);
    if (m) return makeExact(m[3], m[2], m[1]);

    // «61 AsylG»
    m = low.match(/^([0-9]+[a-z]?)\s+(.+)$/);
    if (m) return makeExact(m[2], m[1], '');

    // «AsylG § 61», «GG Art. 16a», «EU 604/2013 Artikel 17»
    m = low.match(/^(.+?)\s+(§|art\.?|artikel)\s*([0-9]+[a-z]?)(?:\s+abs\.?\s*[0-9]+)?$/);
    if (m) return makeExact(m[1], m[3], m[2]);

    // «AsylG 61», «EU 604/2013 17»
    m = low.match(/^(.+?)\s+([0-9]+[a-z]?)$/);
    if (m) return makeExact(m[1], m[2], '');

    return null;
  }

  function makeExact(lawPart, num, prefix) {
    lawPart = String(lawPart || '').replace(/[.,;:]+$/g, '').trim();
    if (!lawPart || !/^[0-9]+[a-z]?$/.test(num)) return null;
    var type = '';
    if (prefix) type = /^art/i.test(prefix) ? 'art' : '§';
    return { law: lawPart, num: num.toLowerCase(), type: type };
  }

  function findExactIndex(exact) {
    if (!exact || !searchExact || !searchLawByAbbr) return -1;
    var law = searchLawByAbbr[lawKey(exact.law)];
    if (law == null) return -1;
    if (exact.type) {
      var k = law + '|' + exact.num + '|' + exact.type;
      return searchExact[k] != null ? searchExact[k] : -1;
    }
    var ka = law + '|' + exact.num;
    if (searchExact[ka] != null) return searchExact[ka];
    return -1;
  }

  function parseGermanQuery(q) {
    var tokens = fold(q).replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    var groups = [];
    var seen = {};
    tokens.forEach(function (t) {
      if (seen[t]) return;
      seen[t] = 1;
      groups.push({ key: t, terms: [t] });
    });
    return { groups: groups, unknown: [] };
  }

  function parseRussianQuery(q) {
    var text = ruFold(q);
    var words = text.split(/[^а-яa-z0-9]+/).filter(Boolean);
    var groups = [];
    var unknown = [];
    var seen = {};
    var i = 0;
    while (i < words.length) {
      var matched = null;
      for (var len = Math.min(RU_MAX_PHRASE, words.length - i); len >= 2; len--) {
        var phrase = words.slice(i, i + len).join(' ');
        if (RU_PHRASES[phrase]) { matched = { topic: RU_PHRASES[phrase], len: len }; break; }
      }
      if (matched) {
        if (!seen[matched.topic.key]) { seen[matched.topic.key] = 1; groups.push(matched.topic); }
        i += matched.len;
        continue;
      }
      var w = words[i];
      if (RU_WORDS[w]) {
        if (!seen[RU_WORDS[w].key]) { seen[RU_WORDS[w].key] = 1; groups.push(RU_WORDS[w]); }
        i++;
        continue;
      }
      if (/^[a-z0-9]+$/.test(w)) {
        if (!seen[w]) { seen[w] = 1; groups.push({ key: w, terms: [w] }); }
        i++;
        continue;
      }
      if (!RU_STOP[w]) unknown.push(w);
      i++;
    }
    return { groups: groups, unknown: unknown };
  }

  function escapeRegex(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function termRegexSource(term) {
    var s = String(term || '');
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (c === 's' && s.charAt(i + 1) === 's') { out += '(?:ss|ß)'; i++; continue; }
      if (c === ' ') { out += '\\s+'; continue; }
      if (c === 'a') { out += '(?:a|ä|ae)'; continue; }
      if (c === 'o') { out += '(?:o|ö|oe)'; continue; }
      if (c === 'u') { out += '(?:u|ü|ue)'; continue; }
      if (c === 'e') { out += '[eéèê]'; continue; }
      if (c === 'i') { out += '[iíìî]'; continue; }
      if (c === 'c') { out += '[cç]'; continue; }
      if (c === 'n') { out += '[nñ]'; continue; }
      if (c === 's') { out += '[sß]'; continue; }
      out += escapeRegex(c);
    }
    return out;
  }

  function buildTermRegexes(groups) {
    var seen = {};
    var out = [];
    groups.forEach(function (g) {
      g.terms.forEach(function (term) {
        if (!term || seen[term]) return;
        seen[term] = 1;
        out.push(new RegExp(termRegexSource(term), 'i'));
      });
    });
    return out;
  }

  function highlightText(raw, regexes) {
    raw = String(raw == null ? '' : raw);
    if (!regexes || !regexes.length) return esc(raw);
    var source = regexes.map(function (r) { return r.source; }).join('|');
    var re = new RegExp('(' + source + ')', 'gi');
    var out = '';
    var last = 0;
    var m;
    while ((m = re.exec(raw))) {
      if (m.index > last) out += esc(raw.slice(last, m.index));
      out += '<mark>' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    out += esc(raw.slice(last));
    return out;
  }

  function makeSnippet(text, regexes, fromStart) {
    var raw = String(text == null ? '' : text);
    if (!raw) return '';
    var best = null;
    for (var i = 0; i < regexes.length; i++) {
      var re = new RegExp(regexes[i].source, 'i');
      var m = re.exec(raw);
      if (m && (!best || m.index < best.index)) best = { index: m.index, length: m[0].length };
    }
    var start, end;
    if (fromStart) {
      start = 0;
      end = Math.min(raw.length, 220);
      var sp0 = raw.lastIndexOf(' ', end);
      if (sp0 > 100) end = sp0;
    } else if (best) {
      start = Math.max(0, best.index - 90);
      end = Math.min(raw.length, best.index + best.length + 130);
      if (start > 0) {
        var sp = raw.indexOf(' ', start);
        if (sp !== -1 && sp < best.index) start = sp + 1;
      }
      if (end < raw.length) {
        var sp2 = raw.lastIndexOf(' ', end);
        if (sp2 !== -1 && sp2 > best.index + best.length) end = sp2;
      }
    } else {
      start = 0;
      end = Math.min(raw.length, 220);
      var sp3 = raw.lastIndexOf(' ', end);
      if (sp3 > 100) end = sp3;
    }
    var snippet = raw.slice(start, end);
    var html = highlightText(snippet, regexes);
    return (start > 0 ? '… ' : '') + html + (end < raw.length ? ' …' : '');
  }

  function compareResults(a, b) {
    if (a.exact !== b.exact) return a.exact ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    var ia = searchIndex[a.index], ib = searchIndex[b.index];
    if (ia.law !== ib.law) return ia.law - ib.law;
    var na = parseInt(ia.num, 10), nb = parseInt(ib.num, 10);
    if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
    if (ia.num < ib.num) return -1;
    if (ia.num > ib.num) return 1;
    return 0;
  }

  function runSearch(q) {
    var exact = parseExactQuery(q);
    var exactIndex = findExactIndex(exact);
    var isRu = /[а-яё]/i.test(q);
    var parsed = isRu ? parseRussianQuery(q) : parseGermanQuery(q);
    var groups = parsed.groups;
    var regexes = buildTermRegexes(groups);
    var results = [];

    if (exactIndex >= 0) {
      results.push({ index: exactIndex, score: 1e12, exact: true });
    }

    if (groups.length && searchIndex) {
      var full = fold(q);
      for (var i = 0; i < searchIndex.length; i++) {
        if (i === exactIndex) continue;
        var item = searchIndex[i];
        var score = 0;
        var ok = true;
        for (var g = 0; g < groups.length; g++) {
          var terms = groups[g].terms;
          var best = -1;
          for (var t = 0; t < terms.length; t++) {
            var term = terms[t];
            if (!term) continue;
            var inTitle = item.title.indexOf(term) !== -1;
            var inText = item.text.indexOf(term) !== -1;
            if (!inTitle && !inText) continue;
            var s = 0;
            if (inTitle) s += 1000 + (item.title.indexOf(term) === 0 ? 200 : 0);
            if (inText) s += 10;
            if (s > best) best = s;
          }
          if (best < 0) { ok = false; break; }
          score += best;
        }
        if (!ok) continue;
        if (full && item.title.indexOf(full) !== -1) score += 500;
        else if (full && item.text.indexOf(full) !== -1) score += 50;
        results.push({ index: i, score: score, exact: false });
      }
    }

    results.sort(compareResults);
    return { results: results, unknown: parsed.unknown, groups: groups, regexes: regexes };
  }

  function ensureSummaries() {
    if (window.LAWS_SUMMARIES) return Promise.resolve(window.LAWS_SUMMARIES);
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'summaries-data.js';
      s.async = true;
      s.onload = function () { resolve(window.LAWS_SUMMARIES || null); };
      s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
  }

  function summaryOf(index) {
    return (window.LAWS_SUMMARIES && window.LAWS_SUMMARIES[index]) || '';
  }

  function ensureLaws() {
    if (window.LAWS_DATA) {
      lawsDb = window.LAWS_DATA;
      return ensureSummaries().then(function () { return lawsDb; });
    }
    if (lawsLoadPromise) return lawsLoadPromise;
    lawsLoadPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'laws-data.js';
      s.async = true;
      s.onload = function () {
        if (window.LAWS_DATA) {
          lawsDb = window.LAWS_DATA;
          ensureSummaries().then(function () { resolve(lawsDb); });
        } else {
          reject(new Error('LAWS_DATA не найден'));
        }
      };
      s.onerror = function () { reject(new Error('Не удалось загрузить laws-data.js')); };
      document.head.appendChild(s);
    });
    lawsLoadPromise.catch(function () { lawsLoadPromise = null; });
    return lawsLoadPromise;
  }

  function buildSearchIndex(laws) {
    if (searchIndex && searchIndex.length === laws.norms.length) return Promise.resolve(searchIndex);
    if (searchBuildPromise) return searchBuildPromise;
    lawsDb = laws;
    var norms = laws.norms;
    var out = new Array(norms.length);
    var exact = {};
    var i = 0;
    searchBuildPromise = new Promise(function (resolve) {
      function step() {
        var end = Math.min(i + 350, norms.length);
        for (; i < end; i++) {
          var n = norms[i];
          var num = enbezNumber(n[1]);
          var type = enbezType(n[1]);
          out[i] = {
            law: n[0],
            enbez: fold(n[1]),
            num: num,
            type: type,
            title: fold(n[2]),
            text: fold(n[3])
          };
          var key = n[0] + '|' + num + '|' + type;
          if (exact[key] == null) exact[key] = i;
          var anyKey = n[0] + '|' + num;
          if (exact[anyKey] == null) exact[anyKey] = i;
        }
        if (i < norms.length) {
          var status = document.getElementById('search-status');
          if (status) status.textContent = 'Готовлю поиск… ' + Math.round(i / norms.length * 100) + '%';
          setTimeout(step, 0);
        } else {
          searchIndex = out;
          searchExact = exact;
          searchLawByAbbr = {};
          laws.laws.forEach(function (l, idx) {
            var k = lawKey(l[0]);
            if (searchLawByAbbr[k] == null) searchLawByAbbr[k] = idx;
          });
          searchBuildPromise = null;
          resolve(out);
        }
      }
      step();
    });
    return searchBuildPromise;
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

  /* ---------- Общее хранилище списков (только localStorage) ---------- */

  function readStoredList(key) {
    try {
      var raw = localStorage.getItem(key);
      var list = raw ? JSON.parse(raw) : [];
      return Object.prototype.toString.call(list) === '[object Array]' ? list : [];
    } catch (e) { return []; }
  }

  function writeStoredList(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list)); return true; } catch (e) { return false; }
  }

  /* ---------- Избранное (только localStorage) ---------- */

  var STAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6z"/></svg>';

  var WHATSAPP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.5L3.5 20.5l1.4-4.5A8.4 8.4 0 1 1 20.5 11.6Z"/><path d="M8.6 7.9c.3-.1.7 0 .9.3l1 1.6c.1.3.1.6-.1.8l-.7.8c.6 1.2 1.6 2.2 2.8 2.8l.8-.7c.2-.2.5-.2.8-.1l1.6 1c.3.2.4.6.3.9-.3.9-1.2 1.5-2.2 1.4-3.7-.4-6.6-3.3-7-7-.1-1 .5-1.9 1.4-2.2Z"/></svg>';

  function loadFavorites() {
    return readStoredList(FAVORITES_KEY).filter(function (f) {
      return f && typeof f === 'object' && (f.kind === 'norm' || f.kind === 'situation') && typeof f.key === 'string' && f.key;
    }).map(function (f) {
      f.note = typeof f.note === 'string' ? f.note.slice(0, 500) : '';
      return f;
    });
  }

  function saveFavorites(list) {
    return writeStoredList(FAVORITES_KEY, list);
  }

  function normStableKey(norm) {
    var law = lawsDb && lawsDb.laws && lawsDb.laws[norm[0]] ? lawsDb.laws[norm[0]][0] : '';
    return law + '|' + enbezType(norm[1]) + '|' + enbezNumber(norm[1]);
  }

  function findNormIndexByKey(key) {
    if (!lawsDb || !lawsDb.norms || !lawsDb.laws) return -1;
    var parts = String(key || '').split('|');
    if (parts.length < 3) return -1;
    var lawNeedle = lawKey(parts[0]);
    var typeNeedle = parts[1];
    var numNeedle = String(parts[2] || '').toLowerCase();
    var fallback = -1;
    for (var i = 0; i < lawsDb.norms.length; i++) {
      var n = lawsDb.norms[i];
      if (enbezNumber(n[1]) !== numNeedle) continue;
      var lawRow = lawsDb.laws[n[0]];
      if (!lawRow || lawKey(lawRow[0]) !== lawNeedle) continue;
      if (typeNeedle && enbezType(n[1]) === typeNeedle) return i;
      if (fallback < 0) fallback = i;
    }
    return fallback;
  }

  function isFavorite(kind, key) {
    var list = loadFavorites();
    for (var i = 0; i < list.length; i++) {
      if (list[i].kind === kind && list[i].key === key) return true;
    }
    return false;
  }

  function favButtonHtml(active, dataAttrs) {
    var label = active ? 'Убрать из избранного' : 'Добавить в избранное';
    return '<button type="button" class="fav-btn' + (active ? ' is-on' : '') + '" ' + dataAttrs +
      ' aria-pressed="' + (active ? 'true' : 'false') + '" aria-label="' + label + '" title="' + label + '">' +
      STAR_SVG + '</button>';
  }

  function setFavStatus(text, isError) {
    var el = document.getElementById('fav-status');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-error', !!isError);
  }

  function syncFavButton(btn, active) {
    var label = active ? 'Убрать из избранного' : 'Добавить в избранное';
    btn.classList.toggle('is-on', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }

  function toggleFavoriteFromButton(btn) {
    var kind = btn.getAttribute('data-fav-kind');
    var list = loadFavorites();
    var entry = null;
    if (kind === 'norm') {
      var index = parseInt(btn.getAttribute('data-fav-index'), 10);
      if (!lawsDb || !lawsDb.norms || isNaN(index) || !lawsDb.norms[index]) return;
      var n = lawsDb.norms[index];
      var law = lawsDb.laws[n[0]];
      var key = normStableKey(n);
      entry = {
        kind: 'norm',
        key: key,
        law: law ? law[0] : '',
        lawTitle: law ? law[1] : '',
        enbez: n[1],
        title: n[2] || '',
        summary: summaryOf(index) || '',
        addedAt: Date.now()
      };
    } else if (kind === 'situation') {
      var id = btn.getAttribute('data-fav-id');
      var s = situationsById[id];
      if (!s) return;
      entry = {
        kind: 'situation',
        key: s.id,
        id: s.id,
        title: s.title,
        short: s.short,
        addedAt: Date.now()
      };
    } else {
      return;
    }

    var existing = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].kind === entry.kind && list[i].key === entry.key) { existing = i; break; }
    }
    var added;
    if (existing >= 0) {
      list.splice(existing, 1);
      added = false;
    } else {
      list.unshift(entry);
      added = true;
    }
    if (!saveFavorites(list)) {
      setFavStatus('Не удалось сохранить: память браузера недоступна.', true);
      return;
    }
    syncFavButton(btn, added);
    setFavStatus(added ? 'Добавлено в избранное' : 'Убрано из избранного', false);
  }

  function renderFavorites() {
    return '<section class="view favorites-view">' +
      '<h1 class="view-title">Избранное</h1>' +
      '<p class="lead">Параграфы и ситуации, которые вы сохранили. Они хранятся только на этом устройстве.</p>' +
      '<div id="fav-list" class="fav-list"><p class="hint">Загружаю…</p></div>' +
      '<p id="fav-list-status" class="hint fav-list-status" role="status" aria-live="polite"></p>' +
    '</section>';
  }

  function favoritesListHtml(list) {
    if (!list.length) {
      return '<div class="fav-empty">' +
        '<span class="fav-empty-icon" aria-hidden="true">' + STAR_SVG + '</span>' +
        '<p><strong>Пока пусто.</strong> Откройте параграф или ситуацию и нажмите звёздочку — они появятся здесь.</p>' +
      '</div>';
    }
    var sorted = list.slice().sort(function (a, b) { return (b.addedAt || 0) - (a.addedAt || 0); });
    return sorted.map(function (f) {
      var removeBtn = '<button type="button" class="fav-remove" data-fav-remove="' + esc(f.key) + '" data-fav-remove-kind="' + esc(f.kind) + '" aria-label="Убрать из избранного">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M9.5 7V4.8h5V7M6.8 7l.8 12.2h8.8L17.2 7M10 10.5v5.5M14 10.5v5.5"/></svg>' +
        '<span>Убрать</span></button>';
      var note = typeof f.note === 'string' ? f.note : '';
      var noteHtml = itemNoteHtml(note) + noteFieldHtml('data-fav-note="' + esc(f.key) + '" data-fav-note-kind="' + esc(f.kind) + '"', note, 'fav-note-field');
      function favCard(main, missing) {
        return '<div class="fav-item' + (missing ? ' fav-item--missing' : '') + '">' +
          '<div class="fav-main">' + main + '</div>' + noteHtml +
        '</div>';
      }
      if (f.kind === 'norm') {
        var idx = findNormIndexByKey(f.key);
        var law = f.law || '';
        var enbez = f.enbez || '';
        var title = f.title || '';
        var summary = f.summary || '';
        if (idx >= 0) {
          var n = lawsDb.norms[idx];
          var lawRow = lawsDb.laws[n[0]];
          law = lawRow ? lawRow[0] : law;
          enbez = n[1];
          title = n[2] || '';
          summary = summaryOf(idx) || summary;
          var full = enbez + (title ? ' ' + title : '');
          return favCard('<a class="fav-open" href="#/n/' + idx + '">' +
              '<span class="fav-kind">Параграф · ' + esc(law) + '</span>' +
              '<span class="fav-title">' + esc(full) + '</span>' +
              (summary ? '<span class="fav-summary">' + esc(summary) + '</span>' : '') +
            '</a>' + removeBtn, false);
        }
        return favCard('<div class="fav-open fav-open--disabled">' +
            '<span class="fav-kind">Параграф · ' + esc(law) + '</span>' +
            '<span class="fav-title">' + esc((enbez + ' ' + title).trim() || 'Параграф') + '</span>' +
            '<span class="fav-summary">Норма не найдена в текущей базе законов. Её можно убрать из избранного.</span>' +
          '</div>' + removeBtn, true);
      }
      var sit = situationsById[f.id];
      if (sit) {
        return favCard('<a class="fav-open" href="#/s/' + encodeURIComponent(sit.id) + '">' +
            '<span class="fav-kind">Ситуация</span>' +
            '<span class="fav-title">' + esc(sit.title) + '</span>' +
            '<span class="fav-summary">' + esc(sit.short) + '</span>' +
          '</a>' + removeBtn, false);
      }
      return favCard('<div class="fav-open fav-open--disabled">' +
          '<span class="fav-kind">Ситуация</span>' +
          '<span class="fav-title">' + esc(f.title || 'Ситуация') + '</span>' +
          '<span class="fav-summary">Эта ситуация не найдена в приложении. Её можно убрать из избранного.</span>' +
        '</div>' + removeBtn, true);
    }).join('');
  }

  function bindFavoritesList(box, status) {
    if (!box) return;
    function draw() {
      box.innerHTML = favoritesListHtml(loadFavorites());
    }
    var favs = loadFavorites();
    var needsLaws = false;
    for (var i = 0; i < favs.length; i++) {
      if (favs[i].kind === 'norm') { needsLaws = true; break; }
    }
    if (needsLaws && !(lawsDb && lawsDb.norms)) {
      box.innerHTML = '<p class="hint">Загружаю базу законов…</p>';
      ensureLaws().then(draw, draw);
    } else {
      draw();
    }
    box.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-fav-remove]') : null;
      if (!btn) return;
      var key = btn.getAttribute('data-fav-remove');
      var kind = btn.getAttribute('data-fav-remove-kind');
      var next = loadFavorites().filter(function (f) { return !(f.kind === kind && f.key === key); });
      if (!saveFavorites(next)) {
        if (status) { status.textContent = 'Не удалось сохранить: память браузера недоступна.'; status.classList.add('is-error'); }
        return;
      }
      draw();
      if (status) { status.textContent = 'Удалено из избранного.'; status.classList.remove('is-error'); }
    });
    box.addEventListener('change', function (e) {
      var ta = e.target && e.target.closest ? e.target.closest('[data-fav-note]') : null;
      if (!ta) return;
      var key = ta.getAttribute('data-fav-note');
      var kind = ta.getAttribute('data-fav-note-kind');
      var list = loadFavorites();
      var entry = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].kind === kind && list[i].key === key) { entry = list[i]; break; }
      }
      if (!entry) return;
      var note = ta.value.trim().slice(0, 500);
      entry.note = note;
      if (!saveFavorites(list)) {
        if (status) { status.textContent = UI.noteSaveError; status.classList.add('is-error'); }
        return;
      }
      ta.value = note;
      var item = ta.closest('.fav-item');
      var noteEl = item ? item.querySelector('.item-note') : null;
      if (noteEl) noteEl.outerHTML = itemNoteHtml(note);
      if (status) { status.textContent = UI.noteSaved; status.classList.remove('is-error'); }
    });
  }

  function initFavorites() {
    bindFavoritesList(document.getElementById('fav-list'), document.getElementById('fav-list-status'));
  }

  /* ---------- Мои сроки (только localStorage) ---------- */

  var DEADLINE_TYPES = [
    { id: 'interview', label: 'Интервью в BAMF (дата назначена)' },
    { id: 'refusal', label: 'Получил письмо с отказом (дата вручения)' },
    { id: 'letter', label: 'Получил письмо (дата вручения) — свой срок в днях' },
    { id: 'doc', label: 'Конец действия документа (Ausweis и т. п.)' },
    { id: 'custom', label: 'Своё событие' }
  ];

  var INTERVIEW_NOTE = 'Прийти за 15 минут, взять белый Ausweis и зелёный паспорт.';

  function calcTypeById(id) {
    for (var i = 0; i < DATA.calcTypes.length; i++) {
      if (DATA.calcTypes[i].id === id) return DATA.calcTypes[i];
    }
    if (id === 'klage') {
      return { id: 'klage', label: 'Иск при отказе — 2 недели', law: '§ 74 AsylG', kind: 'days', n: 14, todo: 'Срочно обратитесь в Beratung или к адвокату по миграционному праву. Иск подаётся в Verwaltungsgericht.' };
    }
    if (id === 'evidence') {
      return { id: 'evidence', label: 'Доказательства при отказе — 1 месяц', law: '§ 74 AsylG', kind: 'months', n: 1, todo: 'Доказательства и основания для суда нужно сообщить в течение 1 месяца после вручения решения. Делайте это вместе с адвокатом или в Beratung.' };
    }
    return null;
  }

  function stateDisplayName(stateId) {
    if (!stateId) return '';
    for (var i = 0; i < DATA.states.length; i++) {
      if (DATA.states[i].id === stateId) return DATA.states[i].name;
    }
    return '';
  }

  function monthKeyOf(dt) {
    return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1);
  }

  function sanitizeMonthList(raw) {
    if (Object.prototype.toString.call(raw) !== '[object Array]') return [];
    var seen = {}, out = [];
    for (var i = 0; i < raw.length && out.length < 240; i++) {
      var s = String(raw[i] || '');
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(s) && !seen[s]) { seen[s] = true; out.push(s); }
    }
    return out;
  }

  function monthDay(year, monthIndex, day) {
    var lastDay = new Date(year, monthIndex + 1, 0).getDate();
    return new Date(year, monthIndex, Math.min(day, lastDay));
  }

  /* Одно активное повторение в месяц: день 31 в коротком месяце становится последним днём. */
  function recurringOccurrence(item, today) {
    var anchor = parseISODate(item.date);
    if (!anchor) return null;
    var y = today.getFullYear(), m = today.getMonth();
    var anchorIdx = anchor.getFullYear() * 12 + anchor.getMonth();
    var curIdx = y * 12 + m;
    if (anchorIdx > curIdx) {
      return { date: anchor, monthKey: monthKeyOf(anchor), isCurrentMonth: false };
    }
    var curKey = monthKeyOf(new Date(y, m, 1));
    var done = (item.doneMonths || []).indexOf(curKey) >= 0;
    var skipped = (item.skippedMonths || []).indexOf(curKey) >= 0;
    if (!done && !skipped) {
      return { date: monthDay(y, m, anchor.getDate()), monthKey: curKey, isCurrentMonth: true };
    }
    return { date: monthDay(y, m + 1, anchor.getDate()), monthKey: monthKeyOf(new Date(y, m + 1, 1)), isCurrentMonth: false };
  }

  function reminderText(days) {
    return UI.reminderLabels[String(days)] || UI.reminderLabels['1'];
  }

  function reminderOptionsHtml(selected) {
    return [0, 1, 3, 7].map(function (d) {
      return '<option value="' + d + '"' + (d === selected ? ' selected' : '') + '>' + esc(UI.reminderOptions[String(d)]) + '</option>';
    }).join('');
  }

  function noteIconSvg() {
    return '<svg class="note-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5.5 4.5h13v15h-13z"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4"/></svg>';
  }

  function itemNoteHtml(note) {
    return '<p class="item-note"' + (note ? '' : ' hidden') + '>' + noteIconSvg() + '<span>' + esc(note || '') + '</span></p>';
  }

  function noteFieldHtml(attrs, note, extraClass) {
    return '<label class="note-field' + (extraClass ? ' ' + extraClass : '') + '">' +
      '<span class="note-field-label">' + esc(UI.noteLabel) + '</span>' +
      '<textarea class="note-input" rows="2" maxlength="500" placeholder="' + esc(UI.notePlaceholder) + '" ' + attrs + '>' + esc(note || '') + '</textarea>' +
    '</label>';
  }

  var SAVE_CHECK_SVG = '<svg class="save-check" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M4 12.5 10 18 20 6" pathLength="24" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function saveBtnInnerHtml(label) {
    return '<span class="save-ring" aria-hidden="true"></span>' + SAVE_CHECK_SVG + '<span class="save-label">' + esc(label) + '</span>';
  }

  function setSaveLabel(btn, text) {
    var el = btn && btn.querySelector ? btn.querySelector('.save-label') : null;
    if (el) el.textContent = text;
  }

  function beginSave(btn) {
    if (!btn) return true;
    if (btn.dataset.busy === '1') return false;
    btn.dataset.busy = '1';
    btn.disabled = true;
    btn.classList.remove('is-done');
    btn.classList.add('is-saving');
    setSaveLabel(btn, UI.saving);
    return true;
  }

  function finishSave(btn, ok, doneLabel, resetLabel, onDone) {
    if (!btn) { if (ok && onDone) onDone(); return; }
    if (!ok) {
      btn.classList.remove('is-saving', 'is-done');
      btn.disabled = false;
      btn.dataset.busy = '';
      setSaveLabel(btn, btn.dataset.saveLabel || resetLabel || '');
      return;
    }
    var wait = prefersReducedMotion() ? 0 : 420;
    var draw = prefersReducedMotion() ? 0 : 260;
    window.setTimeout(function () {
      btn.classList.remove('is-saving');
      btn.classList.add('is-done');
      window.setTimeout(function () {
        setSaveLabel(btn, doneLabel);
        if (onDone) onDone();
        if (resetLabel) {
          window.setTimeout(function () {
            btn.classList.remove('is-done');
            btn.disabled = false;
            btn.dataset.busy = '';
            setSaveLabel(btn, resetLabel);
          }, 1600);
        } else {
          btn.dataset.busy = '';
        }
      }, draw);
    }, wait);
  }

  function sanitizeDeadline(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (!parseISODate(raw.date)) return null;
    var type = String(raw.type || '');
    var known = false;
    for (var i = 0; i < DEADLINE_TYPES.length; i++) {
      if (DEADLINE_TYPES[i].id === type) { known = true; break; }
    }
    if (!known) return null;
    var state = typeof raw.state === 'string' && stateDisplayName(raw.state) ? raw.state : null;
    var repeat = raw.repeat === true && (type === 'custom' || type === 'doc');
    var reminder = parseInt(raw.reminderDays, 10);
    if (reminder !== 0 && reminder !== 1 && reminder !== 3 && reminder !== 7) reminder = 1;
    var item = {
      id: String(raw.id || ('dl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7))),
      type: type,
      title: String(raw.title || '').slice(0, 120),
      date: raw.date,
      days: type === 'letter' ? parseInt(raw.days, 10) : null,
      state: state,
      createdAt: +raw.createdAt || 0,
      repeat: repeat,
      reminderDays: reminder,
      note: typeof raw.note === 'string' ? raw.note.trim().slice(0, 500) : '',
      doneMonths: [],
      skippedMonths: []
    };
    if (repeat) {
      item.doneMonths = sanitizeMonthList(raw.doneMonths);
      item.skippedMonths = sanitizeMonthList(raw.skippedMonths);
    }
    if (type === 'letter' && !(item.days >= 1 && item.days <= 3650)) return null;
    if (type === 'custom' && !item.title.trim()) return null;
    return item;
  }

  function loadDeadlines() {
    var raw = readStoredList(DEADLINES_KEY);
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var item = sanitizeDeadline(raw[i]);
      if (item) out.push(item);
    }
    return out;
  }

  function saveDeadlines(list) {
    return writeStoredList(DEADLINES_KEY, list);
  }

  function deadlineStatus(date) {
    var today = startOfToday();
    var diff = Math.round((date.getTime() - today.getTime()) / 86400000);
    if (diff === 0) return { diff: diff, text: 'сегодня', cls: 'today' };
    if (diff > 0) return { diff: diff, text: 'осталось ' + pluralDays(diff), cls: diff <= 3 ? 'soon' : 'ok' };
    return { diff: diff, text: 'просрочено на ' + pluralDays(-diff), cls: 'over' };
  }

  function deadlineInfo(item) {
    var anchor = parseISODate(item.date);
    if (!anchor) return null;
    var today = startOfToday();
    var occ = item.repeat ? recurringOccurrence(item, today) : null;
    var base = occ ? occ.date : anchor;
    var state = item.state || null;
    var stateText = state ? (' Земля: ' + stateDisplayName(state) + '.') : '';
    var info = {
      item: item, title: '', primary: base, label: 'Дедлайн', meta: '', secondary: [], events: [], note: '',
      recurring: !!occ, occurrence: occ, periodStart: base
    };

    if (item.type === 'interview') {
      info.title = 'Интервью в BAMF';
      info.label = 'Дата интервью';
      info.note = INTERVIEW_NOTE;
      info.events.push({
        uid: item.id + '-interview@putevoditel-asyl.local',
        title: 'Интервью в BAMF',
        date: base,
        description: INTERVIEW_NOTE
      });
    } else if (item.type === 'refusal') {
      var klageType = calcTypeById('klage');
      var evidType = calcTypeById('evidence');
      var klage = calcDeadline(base, klageType, state);
      var evid = calcDeadline(base, evidType, state);
      info.title = 'Отказ: иск — 2 недели, доказательства — 1 месяц';
      info.label = 'Иск (2 недели)';
      info.meta = 'Дата вручения: ' + fmtLong(base);
      info.primary = klage.final;
      info.secondary.push({ label: 'Доказательства (1 месяц)', date: evid.final });
      info.events.push({
        uid: item.id + '-klage@putevoditel-asyl.local',
        title: 'Отказ: срок на иск (2 недели)',
        date: klage.final,
        description: 'Дата вручения: ' + fmtLong(base) + '. Последний день срока на иск: ' + fmtLong(klage.final) + '. ' + klageType.todo + stateText
      });
      info.events.push({
        uid: item.id + '-evidence@putevoditel-asyl.local',
        title: 'Отказ: доказательства (1 месяц)',
        date: evid.final,
        description: 'Дата вручения: ' + fmtLong(base) + '. Последний день срока на доказательства: ' + fmtLong(evid.final) + '. ' + evidType.todo + stateText
      });
    } else if (item.type === 'letter') {
      var customType = { kind: 'days', n: item.days, label: 'Свой срок — ' + item.days + ' дн.', law: '', todo: 'Проверьте срок и Rechtsbehelfsbelehrung в своём письме.' };
      var letter = calcDeadline(base, customType, state);
      info.title = 'Письмо: срок ' + item.days + ' дн.';
      info.label = 'Последний день срока';
      info.meta = 'Дата вручения: ' + fmtLong(base);
      info.primary = letter.final;
      info.events.push({
        uid: item.id + '-letter@putevoditel-asyl.local',
        title: info.title,
        date: letter.final,
        description: 'Дата вручения: ' + fmtLong(base) + '. Последний день срока: ' + fmtLong(letter.final) + '. Проверьте срок в письме.' + stateText
      });
    } else if (item.type === 'doc') {
      info.title = item.title ? ('Конец действия: ' + item.title) : 'Конец действия документа';
      info.label = 'Действует до';
      info.primary = base;
      info.events.push({
        uid: item.id + '-doc@putevoditel-asyl.local',
        title: info.title,
        date: base,
        description: 'Дата окончания действия документа. Проверьте, нужно ли продлить или заменить его заранее.'
      });
    } else {
      info.title = item.title;
      info.label = 'Дата';
      info.primary = base;
      info.events.push({
        uid: item.id + '-custom@putevoditel-asyl.local',
        title: item.title,
        date: base,
        description: 'Своё событие из приложения «Путеводитель по Asyl».'
      });
    }
    var createdDay = null;
    if (item.createdAt) {
      var cd = new Date(item.createdAt);
      createdDay = new Date(cd.getFullYear(), cd.getMonth(), cd.getDate());
    }
    var periodStart;
    if (occ) {
      periodStart = monthDay(base.getFullYear(), base.getMonth() - 1, anchor.getDate());
      if (createdDay && createdDay.getTime() > periodStart.getTime()) periodStart = createdDay;
    } else {
      periodStart = createdDay || info.primary;
    }
    if (periodStart.getTime() > info.primary.getTime()) periodStart = info.primary;
    info.periodStart = periodStart;
    return info;
  }

  function deadlineProgressPct(info) {
    var start = info.periodStart || info.primary;
    var end = info.primary;
    var today = startOfToday();
    var total = end.getTime() - start.getTime();
    if (total <= 0) return today.getTime() >= end.getTime() ? 100 : 0;
    var p = (today.getTime() - start.getTime()) / total;
    if (p < 0) p = 0;
    if (p > 1) p = 1;
    return Math.round(p * 100);
  }

  function sortedDeadlineInfos(list) {
    var infos = [];
    for (var i = 0; i < list.length; i++) {
      var info = deadlineInfo(list[i]);
      if (info) infos.push(info);
    }
    infos.sort(function (a, b) {
      return (a.primary.getTime() - b.primary.getTime()) || ((a.item.createdAt || 0) - (b.item.createdAt || 0));
    });
    return infos;
  }

  function nearestUpcomingDeadline() {
    var today = startOfToday().getTime();
    var infos = sortedDeadlineInfos(loadDeadlines());
    for (var i = 0; i < infos.length; i++) {
      if (infos[i].primary.getTime() >= today) return infos[i];
    }
    return null;
  }

  function deadlineBadgeHtml(date, small) {
    var st = deadlineStatus(date);
    return '<span class="dl-badge dl-badge--' + st.cls + (small ? ' dl-badge--small' : '') + '">' + esc(st.text) + '</span>';
  }

  function nearestCardHtml(info, opts) {
    if (!info) return '';
    opts = opts || {};
    var diff = Math.round((info.primary.getTime() - startOfToday().getTime()) / 86400000);
    var countdown = diff === 0 ? UI.today : (diff === 1 ? UI.tomorrow : pluralDays(diff));
    var noteText = (info.item && info.item.note) ? info.item.note : (info.note || '');
    var pct = deadlineProgressPct(info);
    var card = '<a class="nearest-card" href="#/calc">' +
      '<span class="nearest-top">' +
        '<span class="nearest-kicker"><span class="nearest-bar" aria-hidden="true"></span><span>' + esc(UI.nearest) + '</span></span>' +
        (diff >= 0 && diff <= 7 ? '<span class="nearest-pill">' + esc(UI.important) + '</span>' : '') +
      '</span>' +
      '<span class="nearest-count">' + esc(countdown) + '</span>' +
      '<span class="nearest-title">' + esc(info.title) + '</span>' +
      (noteText ? '<span class="nearest-note">' + noteIconSvg() + '<span>' + esc(noteText) + '</span></span>' : '') +
      '<span class="nearest-progress" role="progressbar" aria-label="' + esc(UI.progressLabel) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><span class="nearest-fill" style="width:' + pct + '%"></span></span>' +
    '</a>';
    if (!opts.home) return card;
    return '<div class="home-nearest" id="home-nearest">' + card +
      '<button type="button" class="nearest-hide" data-nearest-hide="1">' + esc(UI.hideNearest) + '</button>' +
    '</div>';
  }

  function myDatesNearestHtml() {
    var nearest = nearestUpcomingDeadline();
    return nearest ? nearestCardHtml(nearest, {}) : '';
  }

  function deadlinesListHtml(list) {
    var infos = sortedDeadlineInfos(list);
    if (!infos.length) {
      return '<p class="dl-empty">Пока нет сохранённых сроков. Добавьте событие выше — приложение посчитает дедлайн и покажет, сколько дней осталось.</p>';
    }
    return infos.map(function (info) {
      var item = info.item;
      var st = deadlineStatus(info.primary);
      var cardCls = 'dl-card' + (st.cls === 'over' ? ' dl-card--over' : ((st.cls === 'soon' || st.cls === 'today') ? ' dl-card--soon' : ''));
      var dates = '<div class="dl-date-row"><span class="dl-date-label">' + esc(info.label) + '</span>' +
        '<span class="dl-date-val">' + esc(fmtLong(info.primary)) + '</span>' + deadlineBadgeHtml(info.primary, false) + '</div>';
      info.secondary.forEach(function (sec) {
        dates += '<div class="dl-date-row dl-date-row--secondary"><span class="dl-date-label">' + esc(sec.label) + '</span>' +
          '<span class="dl-date-val">' + esc(fmtLong(sec.date)) + '</span>' + deadlineBadgeHtml(sec.date, true) + '</div>';
      });
      var metaBits = [];
      if (item.repeat) metaBits.push(UI.repeatMeta);
      metaBits.push(UI.reminderPrefix + reminderText(item.reminderDays));
      var actions = '<button type="button" class="btn btn--ghost btn--small dl-btn" data-dl-export="' + esc(item.id) + '">В календарь</button>';
      if (info.recurring && info.occurrence && info.occurrence.isCurrentMonth) {
        actions += '<button type="button" class="btn btn--primary btn--small dl-btn dl-btn--done" data-dl-done="' + esc(item.id) + '">' + esc(UI.done) + '</button>' +
          '<button type="button" class="btn btn--ghost btn--small dl-btn dl-btn--skip" data-dl-skip="' + esc(item.id) + '">' + esc(UI.skipMonth) + '</button>';
      }
      actions += '<button type="button" class="btn btn--ghost btn--small dl-btn dl-btn--remove" data-dl-delete="' + esc(item.id) + '" aria-label="Удалить срок: ' + esc(info.title) + '">Удалить</button>';
      return '<article class="' + cardCls + '" data-dl-id="' + esc(item.id) + '">' +
        '<h4 class="dl-card-title">' + esc(info.title) + '</h4>' +
        (info.meta ? '<p class="dl-meta">' + esc(info.meta) + '</p>' : '') +
        '<p class="dl-meta dl-meta--repeat">' + esc(metaBits.join(' · ')) + '</p>' +
        '<div class="dl-dates">' + dates + '</div>' +
        (info.note ? '<p class="dl-note">' + esc(info.note) + '</p>' : '') +
        itemNoteHtml(item.note) +
        noteFieldHtml('data-dl-note="' + esc(item.id) + '"', item.note, 'dl-note-field') +
        '<div class="dl-card-actions">' + actions + '</div>' +
      '</article>';
    }).join('');
  }

  function myDatesHtml() {
    var saved = loadState();
    var typeOptions = DEADLINE_TYPES.map(function (t) {
      return '<option value="' + esc(t.id) + '">' + esc(t.label) + '</option>';
    }).join('');
    var stateOptions = '<option value="">Не знаю — только общегерманские праздники</option>' + DATA.states.map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (saved.state === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>';
    }).join('');
    return '<section class="block my-dates" id="my-dates" aria-labelledby="my-dates-title">' +
      '<h2 class="block-title" id="my-dates-title">Мои даты</h2>' +
      '<div id="nearest-slot">' + myDatesNearestHtml() + '</div>' +
      '<p class="hint my-dates-lead">Добавьте событие — посчитаем дедлайн и покажем, сколько дней осталось. Всё хранится только на этом устройстве.</p>' +
      '<form id="dl-form" class="form dl-form" novalidate>' +
        '<label class="field">' +
          '<span class="field-label">Тип события</span>' +
          '<select id="dl-type" class="input">' + typeOptions + '</select>' +
        '</label>' +
        '<label class="field">' +
          '<span class="field-label" id="dl-date-label">Дата</span>' +
          '<input type="date" id="dl-date" class="input" required>' +
        '</label>' +
        '<label class="field" id="dl-days-field" hidden>' +
          '<span class="field-label">Срок в днях</span>' +
          '<input type="number" id="dl-days" class="input" min="1" max="3650" step="1" inputmode="numeric" value="14">' +
          '<span class="field-hint">Отсчёт со следующего дня после вручения. Если последний день — выходной или праздник, перенесём на следующий рабочий день.</span>' +
        '</label>' +
        '<label class="field" id="dl-title-field" hidden>' +
          '<span class="field-label" id="dl-title-label">Название</span>' +
          '<input type="text" id="dl-title" class="input" maxlength="80" autocomplete="off">' +
        '</label>' +
        '<label class="field" id="dl-state-field" hidden>' +
          '<span class="field-label">Земля (для праздников)</span>' +
          '<select id="dl-state" class="input">' + stateOptions + '</select>' +
          '<span class="field-hint">Необязательно. Если не знаете — оставьте «Не знаю».</span>' +
        '</label>' +
        '<div class="field switch-field" id="dl-repeat-field" hidden>' +
          '<span class="field-label" id="dl-repeat-label">' + esc(UI.repeatMonthly) + '</span>' +
          '<button type="button" class="switch" id="dl-repeat" role="switch" aria-checked="false" aria-labelledby="dl-repeat-label"><span class="switch-knob"></span></button>' +
        '</div>' +
        '<label class="field">' +
          '<span class="field-label">' + esc(UI.reminderLabel) + '</span>' +
          '<select id="dl-reminder" class="input">' + reminderOptionsHtml(1) + '</select>' +
          '<span class="field-hint">' + esc(UI.reminderHint) + '</span>' +
        '</label>' +
        noteFieldHtml('id="dl-note"', '', 'dl-note-field') +
        '<button type="submit" class="btn btn--primary save-btn" id="dl-submit">' + saveBtnInnerHtml('Добавить срок') + '</button>' +
      '</form>' +
      '<p id="dl-form-status" class="hint dl-form-status" role="status" aria-live="polite"></p>' +
      '<div class="dl-list-head">' +
        '<h3 class="dl-subtitle">Сохранённые сроки</h3>' +
        '<button type="button" class="btn btn--ghost btn--small dl-btn" id="dl-export-all">Все сроки в календарь</button>' +
      '</div>' +
      '<div id="dl-list" class="dl-list">' + deadlinesListHtml(loadDeadlines()) + '</div>' +
      '<p id="dl-status" class="hint dl-status" role="status" aria-live="polite"></p>' +
      '<p class="hint">Кнопка «В календарь» сохраняет файл .ics: на iPhone он откроется в «Календаре», на Android — в Google Calendar. Напоминания придут за 1 день и за 1 час.</p>' +
      '<div class="note note--info"><strong>Важно.</strong> Сроки считаются примерно, проверяйте дату в письме. Это не юридическая консультация.</div>' +
    '</section>';
  }

  /* ---------- Экспорт в календарь (.ics, без сети и библиотек) ---------- */

  function icsEscape(s) {
    return String(s == null ? '' : s)
      .replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  function utf8CharLen(ch) {
    var cp = ch.codePointAt ? ch.codePointAt(0) : ch.charCodeAt(0);
    if (cp <= 0x7f) return 1;
    if (cp <= 0x7ff) return 2;
    if (cp <= 0xffff) return 3;
    return 4;
  }

  function icsFold(line) {
    line = String(line);
    var parts = [];
    var cur = '';
    var curBytes = 0;
    var limit = 75;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      var code = line.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < line.length) {
        ch += line.charAt(i + 1);
        i++;
      }
      var b = utf8CharLen(ch);
      if (curBytes + b > limit) {
        parts.push(cur);
        cur = '';
        curBytes = 0;
        limit = 74;
      }
      cur += ch;
      curBytes += b;
    }
    parts.push(cur);
    return parts.join('\r\n ');
  }

  function icsDate(dt) {
    return '' + dt.getFullYear() + pad2(dt.getMonth() + 1) + pad2(dt.getDate());
  }

  function icsLocalDateTime(dt, h, m) {
    return icsDate(dt) + 'T' + pad2(h) + pad2(m) + '00';
  }

  function icsStampUtc() {
    var d = new Date();
    return '' + d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()) + 'T' +
      pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }

  function buildIcs(events) {
    var now = icsStampUtc();
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Putevoditel po Asyl//Sroki 1.1.0//RU',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH'
    ];
    events.forEach(function (ev) {
      var title = ev.title || 'Срок';
      var desc = ev.description || '';
      var alarmText = 'Напоминание: ' + title;
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + String(ev.uid || ('event-' + Date.now() + '@putevoditel-asyl.local')).replace(/[^A-Za-z0-9@._-]/g, '-'));
      lines.push('DTSTAMP:' + now);
      // Плавающее местное время (без Z): календарь телефона сам подставит свой часовой пояс.
      lines.push('DTSTART:' + icsLocalDateTime(ev.date, 9, 0));
      lines.push('DTEND:' + icsLocalDateTime(ev.date, 9, 30));
      lines.push('SUMMARY:' + icsEscape(title));
      if (desc) lines.push('DESCRIPTION:' + icsEscape(desc));
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push('DESCRIPTION:' + icsEscape(alarmText));
      lines.push('TRIGGER:-P1D');
      lines.push('END:VALARM');
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push('DESCRIPTION:' + icsEscape(alarmText));
      lines.push('TRIGGER:-PT1H');
      lines.push('END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(icsFold).join('\r\n') + '\r\n';
  }

  function setDlStatus(id, text, isError) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-error', !!isError);
  }

  function exportIcsFile(filename, events) {
    var text = buildIcs(events);
    var ok = false;
    try {
      if (typeof Blob === 'undefined' || !window.URL || !URL.createObjectURL) throw new Error('blob');
      var blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      if (!('download' in a)) {
        URL.revokeObjectURL(url);
        throw new Error('download');
      }
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 2000);
      ok = true;
    } catch (e) {
      ok = false;
    }
    if (ok) {
      setDlStatus('dl-status', 'Файл ' + filename + ' готов. Если он не скачался — откройте приложение в Safari или Chrome и попробуйте снова.', false);
    } else {
      setDlStatus('dl-status', 'Не удалось скачать файл. Откройте приложение в Safari или Chrome и попробуйте снова.', true);
    }
    return ok;
  }

  function initMyDates() {
    var form = document.getElementById('dl-form');
    if (!form) return;
    var typeSel = document.getElementById('dl-type');
    var dateInput = document.getElementById('dl-date');
    var dateLabel = document.getElementById('dl-date-label');
    var daysField = document.getElementById('dl-days-field');
    var daysInput = document.getElementById('dl-days');
    var titleField = document.getElementById('dl-title-field');
    var titleInput = document.getElementById('dl-title');
    var titleLabel = document.getElementById('dl-title-label');
    var stateField = document.getElementById('dl-state-field');
    var stateSel = document.getElementById('dl-state');
    var repeatField = document.getElementById('dl-repeat-field');
    var repeatBtn = document.getElementById('dl-repeat');
    var reminderSel = document.getElementById('dl-reminder');
    var noteInput = document.getElementById('dl-note');
    var submitBtn = document.getElementById('dl-submit');
    var listBox = document.getElementById('dl-list');
    var nearestSlot = document.getElementById('nearest-slot');
    var allBtn = document.getElementById('dl-export-all');
    var repeatOn = false;

    var DATE_LABELS = {
      interview: 'Дата интервью',
      refusal: 'Дата вручения письма',
      letter: 'Дата вручения письма',
      doc: 'Дата окончания действия',
      custom: 'Дата события'
    };

    function syncRepeat() {
      if (!repeatBtn) return;
      repeatBtn.setAttribute('aria-checked', repeatOn ? 'true' : 'false');
    }

    function syncFields() {
      var t = typeSel.value;
      var canRepeat = t === 'custom' || t === 'doc';
      daysField.hidden = t !== 'letter';
      titleField.hidden = !canRepeat;
      stateField.hidden = !(t === 'refusal' || t === 'letter');
      repeatField.hidden = !canRepeat;
      if (!canRepeat && repeatOn) { repeatOn = false; syncRepeat(); }
      dateLabel.textContent = DATE_LABELS[t] || 'Дата';
      if (t === 'custom') {
        titleLabel.textContent = 'Название события';
        titleInput.placeholder = 'Например, встреча в Beratung';
      } else if (t === 'doc') {
        titleLabel.textContent = 'Название документа (необязательно)';
        titleInput.placeholder = 'Например, Ausweis';
      }
    }

    function refresh() {
      var list = loadDeadlines();
      listBox.innerHTML = deadlinesListHtml(list);
      if (nearestSlot) nearestSlot.innerHTML = myDatesNearestHtml();
      if (allBtn) allBtn.hidden = list.length === 0;
    }

    if (repeatBtn) {
      repeatBtn.addEventListener('click', function () {
        repeatOn = !repeatOn;
        syncRepeat();
        repeatBtn.classList.add('is-press');
        window.setTimeout(function () { repeatBtn.classList.remove('is-press'); }, prefersReducedMotion() ? 0 : 120);
      });
    }

    syncFields();
    syncRepeat();
    refresh();

    typeSel.addEventListener('change', function () {
      syncFields();
      setDlStatus('dl-form-status', '', false);
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (submitBtn && submitBtn.dataset.busy === '1') return;
      var type = typeSel.value;
      if (!parseISODate(dateInput.value)) {
        setDlStatus('dl-form-status', 'Сначала выберите дату.', true);
        dateInput.focus();
        return;
      }
      var item = {
        id: 'dl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
        type: type,
        title: '',
        date: dateInput.value,
        days: null,
        state: null,
        createdAt: Date.now(),
        repeat: false,
        reminderDays: 1,
        note: '',
        doneMonths: [],
        skippedMonths: []
      };
      if (type === 'letter') {
        var rawDays = String(daysInput.value).trim();
        var days = parseInt(rawDays, 10);
        if (!/^\d+$/.test(rawDays) || !(days >= 1 && days <= 3650)) {
          setDlStatus('dl-form-status', 'Введите срок в днях: целое число от 1 до 3650.', true);
          daysInput.focus();
          return;
        }
        item.days = days;
      }
      if (type === 'custom') {
        var customTitle = titleInput.value.trim();
        if (!customTitle) {
          setDlStatus('dl-form-status', 'Введите название события.', true);
          titleInput.focus();
          return;
        }
        item.title = customTitle;
      } else if (type === 'doc') {
        item.title = titleInput.value.trim();
      }
      if (type === 'refusal' || type === 'letter') {
        item.state = stateSel.value || null;
      }
      item.repeat = repeatOn && (type === 'custom' || type === 'doc');
      var reminder = parseInt(reminderSel ? reminderSel.value : '1', 10);
      item.reminderDays = (reminder === 0 || reminder === 1 || reminder === 3 || reminder === 7) ? reminder : 1;
      item.note = noteInput ? noteInput.value.trim().slice(0, 500) : '';
      var info = deadlineInfo(item);
      if (!info) {
        setDlStatus('dl-form-status', 'Не удалось посчитать срок. Проверьте данные.', true);
        return;
      }
      var list = loadDeadlines();
      list.push(item);
      if (!beginSave(submitBtn)) return;
      var ok = saveDeadlines(list);
      if (!ok) {
        finishSave(submitBtn, false, '', 'Добавить срок');
        setDlStatus('dl-form-status', 'Не удалось сохранить: память браузера недоступна.', true);
        return;
      }
      var st = deadlineStatus(info.primary);
      var doneMsg = 'Добавлено: ' + info.title + ' — ' + fmtLong(info.primary) + ' (' + st.text + ').';
      dateInput.value = '';
      titleInput.value = '';
      if (noteInput) noteInput.value = '';
      refresh();
      setDlStatus('dl-status', '', false);
      finishSave(submitBtn, true, UI.saved, 'Добавить срок', function () {
        setDlStatus('dl-form-status', doneMsg, false);
      });
    });

    listBox.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target : null;
      if (!target) return;
      var del = target.closest('[data-dl-delete]');
      if (del) {
        var delId = del.getAttribute('data-dl-delete');
        var next = loadDeadlines().filter(function (x) { return x.id !== delId; });
        if (!saveDeadlines(next)) {
          setDlStatus('dl-status', 'Не удалось сохранить: память браузера недоступна.', true);
          return;
        }
        refresh();
        setDlStatus('dl-status', 'Срок удалён.', false);
        return;
      }
      var doneBtn = target.closest('[data-dl-done]');
      var skipBtn = target.closest('[data-dl-skip]');
      if (doneBtn || skipBtn) {
        var markId = (doneBtn || skipBtn).getAttribute(doneBtn ? 'data-dl-done' : 'data-dl-skip');
        var markList = loadDeadlines();
        var markItem = null;
        for (var mi = 0; mi < markList.length; mi++) {
          if (markList[mi].id === markId) { markItem = markList[mi]; break; }
        }
        if (!markItem || !markItem.repeat) return;
        var occ = recurringOccurrence(markItem, startOfToday());
        if (!occ || !occ.isCurrentMonth) {
          setDlStatus('dl-status', UI.monthOnly, true);
          return;
        }
        var key = occ.monthKey;
        var isDone = !!doneBtn;
        markItem.doneMonths = (markItem.doneMonths || []).filter(function (k) { return k !== key; });
        markItem.skippedMonths = (markItem.skippedMonths || []).filter(function (k) { return k !== key; });
        if (isDone) markItem.doneMonths.push(key);
        else markItem.skippedMonths.push(key);
        if (!saveDeadlines(markList)) {
          setDlStatus('dl-status', 'Не удалось сохранить: память браузера недоступна.', true);
          return;
        }
        refresh();
        setDlStatus('dl-status', isDone ? UI.doneStatus : UI.skipStatus, false);
        return;
      }
      var exp = target.closest('[data-dl-export]');
      if (exp) {
        var expId = exp.getAttribute('data-dl-export');
        var item = null;
        var list = loadDeadlines();
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === expId) { item = list[i]; break; }
        }
        if (!item) return;
        var info = deadlineInfo(item);
        if (!info || !info.events.length) return;
        exportIcsFile('asyl-srok-' + (item.repeat ? ymd(info.primary) : item.date) + '.ics', info.events);
      }
    });

    listBox.addEventListener('change', function (e) {
      var ta = e.target && e.target.closest ? e.target.closest('[data-dl-note]') : null;
      if (!ta) return;
      var id = ta.getAttribute('data-dl-note');
      var list = loadDeadlines();
      var found = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) { found = list[i]; break; }
      }
      if (!found) return;
      found.note = ta.value.trim().slice(0, 500);
      if (!saveDeadlines(list)) {
        setDlStatus('dl-status', UI.noteSaveError, true);
        return;
      }
      refresh();
      setDlStatus('dl-status', UI.noteSaved, false);
    });

    if (allBtn) {
      allBtn.addEventListener('click', function () {
        var infos = sortedDeadlineInfos(loadDeadlines());
        var events = [];
        infos.forEach(function (info) {
          info.events.forEach(function (ev) { events.push(ev); });
        });
        if (!events.length) {
          setDlStatus('dl-status', 'Пока нет сроков для экспорта.', true);
          return;
        }
        exportIcsFile('asyl-sroki-vse.ics', events);
      });
    }
  }

  /* ---------- Экраны ---------- */

  function disclaimerHtml() {
    return '<div class="note note--warn"><strong>Важно.</strong> Это ориентир простыми словами, а не юридическая консультация. При отказе и депортации (Abschiebung) срочно обратитесь в Beratung или к адвокату. Всегда проверяйте своё письмо и раздел Rechtsbehelfsbelehrung.</div>';
  }

  var HOME_GROUPS = [
    { id: 'urgent', title: 'Срочно', ids: ['letter', 'refusal', 'police', 'interview', 'dublin', 'lost-doc'] },
    { id: 'daily', title: 'Повседневное', ids: ['doctor', 'work', 'payments', 'relocation', 'contracts', 'positive', 'kids-school', 'ukraine-24'] }
  ];

  function situationTile(s) {
    return '<a class="tile' + (s.urgent ? ' tile--urgent' : '') + '" href="#/s/' + encodeURIComponent(s.id) + '">' +
      '<span class="tile-icon" aria-hidden="true">' + s.icon + '</span>' +
      '<span class="tile-text">' +
        '<span class="tile-title">' + esc(s.title) + '</span>' +
        '<span class="tile-sub">' + esc(s.short) + '</span>' +
      '</span>' +
      '<span class="tile-chev" aria-hidden="true">›</span>' +
    '</a>';
  }

  var homeStaggerPlayed = false;
  var nearestHidden = false;
  var homeTab = 'situations';

  function cloudTileHtml(s, groupTitle, index, extraClass) {
    var tileTitle = s.id === 'dublin' ? 'Дублин' : s.title;
    var tileHint = s.id === 'dublin' ? 'Какая сторона рассматривает заявление' : s.short;
    return '<a class="cloud-tile' + (extraClass ? ' ' + extraClass : '') + '" href="#/s/' + encodeURIComponent(s.id) + '" style="--i:' + index + '">' +
      '<span class="cloud-top">' +
        '<span class="cloud-ico" aria-hidden="true">' + s.icon + '</span>' +

      '</span>' +
      (extraClass.indexOf('cloud-tile--wide') >= 0 ? '<span class="cloud-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M7 17 17 7M9 7h8v8"/></svg></span>' : '') +
      '<span class="cloud-body">' +
        '<span class="cloud-big">' + esc(tileTitle) + '</span>' +
        '<span class="cloud-hint">' + esc(tileHint) + '</span>' +
      '</span>' +
    '</a>';
  }

  function initHomeTiles() {
    var lists = app.querySelectorAll('.cloud-tiles.is-stagger');
    if (lists.length) {
      homeStaggerPlayed = true;
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          Array.prototype.forEach.call(lists, function (el) { el.classList.add('is-play'); });
        });
      });
    }
    var tabs = app.querySelectorAll('[data-home-tab]');
    var panels = app.querySelectorAll('[data-home-panel]');
    var favInited = false;
    function activateTab(id) {
      homeTab = id;
      Array.prototype.forEach.call(tabs, function (btn) {
        var active = btn.getAttribute('data-home-tab') === id;
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.classList.toggle('is-active', active);
      });
      Array.prototype.forEach.call(panels, function (panel) {
        var active = panel.getAttribute('data-home-panel') === id;
        panel.hidden = !active;
      });
      if (id === 'favorites' && !favInited) {
        favInited = true;
        bindFavoritesList(document.getElementById('home-fav-list'), document.getElementById('home-fav-status'));
      }
    }
    Array.prototype.forEach.call(tabs, function (btn) {
      btn.addEventListener('click', function () {
        activateTab(btn.getAttribute('data-home-tab'));
      });
    });
    if (homeTab === 'favorites') {
      favInited = true;
      bindFavoritesList(document.getElementById('home-fav-list'), document.getElementById('home-fav-status'));
    }
  }

  function renderHome() {
    var reduced = prefersReducedMotion();
    if (reduced) homeStaggerPlayed = true;
    var tileIndex = 0;
    var groups = HOME_GROUPS.map(function (g) {
      var list = g.ids.map(function (id) { return situationsById[id]; }).filter(function (s) { return !!s; });
      var wideIdx = g.id === 'urgent' ? 0 : -1;
      var remainder = list.length - (wideIdx >= 0 && list.length ? 1 : 0);
      var items = list.map(function (s, idx) {
        var mods = [];
        if (idx === wideIdx) mods.push('cloud-tile--wide');
        else if (s.id === 'refusal') mods.push('cloud-tile--warm');
        return cloudTileHtml(s, g.title, tileIndex++, mods.join(' '));
      }).join('');
      var navCls = 'cloud-tiles' + (homeStaggerPlayed ? ' is-shown' : ' is-stagger');
      return '<section class="home-group" aria-labelledby="group-' + g.id + '">' +
        '<h2 class="group-title' + (g.id === 'urgent' ? ' group-title--urgent' : '') + '" id="group-' + g.id + '">' + esc(g.title) + '</h2>' +
        '<nav class="' + navCls + '" aria-label="' + esc(g.title) + '">' + items + '</nav>' +
      '</section>';
    }).join('');

    var nearest = nearestUpcomingDeadline();
    var nearestHtml = nearest && !nearestHidden ? nearestCardHtml(nearest, { home: true }) : '';
    var deadlinesTabBody = (nearest
      ? nearestCardHtml(nearest, {})
      : '<p class="dl-empty">Пока нет ближайших сроков. Добавьте событие в разделе «Мои сроки».</p>') +
      '<div class="home-cat-actions"><a class="btn btn--primary home-cat-link" href="#/calc">Мои сроки</a></div>';

    var pills = [
      { id: 'situations', label: 'Ситуации', panel: 'home-panel-situations' },
      { id: 'deadlines', label: 'Сроки', panel: 'home-panel-deadlines' },
      { id: 'favorites', label: 'Избранное', panel: 'home-panel-favorites' }
    ].map(function (t) {
      var active = homeTab === t.id;
      return '<button type="button" class="home-pill' + (active ? ' is-active' : '') + '" role="tab" id="home-tab-' + t.id + '" data-home-tab="' + t.id + '" aria-selected="' + (active ? 'true' : 'false') + '" aria-controls="' + t.panel + '">' + esc(t.label) + '</button>';
    }).join('');

    return '<section class="view">' +
      '<h1 class="view-title">Что случилось?</h1>' +
      '<p class="lead">Выберите ситуацию. Объясним простыми словами, что делать, какие сроки и что сказать в ведомстве.</p>' +
      '<div class="note note--warn"><strong>Это ориентир, а не юридическая консультация.</strong> При отказе и депортации (Abschiebung) срочно идите в Beratung или к адвокату.</div>' +
      '<a class="wizard-cta" href="#/wizard">' +
        '<span class="wizard-cta-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M12 4.2a7.3 7.3 0 0 0-5.6 12L5 20l3.9-1.3A7.3 7.3 0 1 0 12 4.2Z"/><path d="M9.6 9.7a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9"/><circle cx="12" cy="16.6" r="0.9" fill="currentColor" stroke="none"/></svg></span>' +
        '<span class="wizard-cta-text">' +
          '<span class="wizard-cta-title">Что случилось?</span>' +
          '<span class="wizard-cta-sub">Мастер: 2–3 вопроса — и план действий</span>' +
        '</span>' +
        '<span class="wizard-cta-chev" aria-hidden="true">›</span>' +
      '</a>' +
      '<div class="home-pills" role="tablist" aria-label="Разделы главной">' + pills + '</div>' +
      '<div class="home-panel" id="home-panel-situations" role="tabpanel" aria-labelledby="home-tab-situations" data-home-panel="situations"' + (homeTab === 'situations' ? '' : ' hidden') + '>' +
        nearestHtml +
        groups +
      '</div>' +
      '<div class="home-panel" id="home-panel-deadlines" role="tabpanel" aria-labelledby="home-tab-deadlines" data-home-panel="deadlines"' + (homeTab === 'deadlines' ? '' : ' hidden') + '>' +
        deadlinesTabBody +
      '</div>' +
      '<div class="home-panel" id="home-panel-favorites" role="tabpanel" aria-labelledby="home-tab-favorites" data-home-panel="favorites"' + (homeTab === 'favorites' ? '' : ' hidden') + '>' +
        '<div id="home-fav-list" class="fav-list"></div>' +
        '<p id="home-fav-status" class="hint fav-list-status" role="status" aria-live="polite"></p>' +
      '</div>' +
      '<p class="hint center">Работает офлайн · Без регистрации · Данные не отправляются на сервер</p>' +
    '</section>';
  }

  function section(title, inner) {
    return '<section class="block"><h2 class="block-title">' + esc(title) + '</h2>' + inner + '</section>';
  }

  function foldHtml(inner) {
    return '<details class="fold">' +
      '<summary class="fold-btn">' +
        '<span class="fold-label fold-label--show">Показать подробнее</span>' +
        '<span class="fold-label fold-label--hide">Свернуть</span>' +
      '</summary>' +
      '<div class="fold-body"><div class="fold-inner">' + inner + '</div></div>' +
    '</details>';
  }

  function toggleFold(fold) {
    if (!fold) return;
    if (fold._foldTimer) { clearTimeout(fold._foldTimer); fold._foldTimer = null; }
    var reduced = prefersReducedMotion();
    var isOpen = fold.classList.contains('is-open') || fold.classList.contains('is-opening');
    if (!isOpen) {
      fold.classList.remove('is-closing');
      fold.classList.add('is-opening');
      fold.open = true;
      if (reduced) {
        fold.classList.remove('is-opening');
        fold.classList.add('is-open');
        return;
      }
      void fold.offsetWidth;
      window.requestAnimationFrame(function () {
        if (!fold.classList.contains('is-opening') || fold.classList.contains('is-closing')) return;
        fold.classList.remove('is-opening');
        fold.classList.add('is-open');
      });
    } else {
      fold.classList.remove('is-open', 'is-opening');
      if (reduced) {
        fold.open = false;
        fold.classList.remove('is-closing');
        return;
      }
      fold.classList.add('is-closing');
      fold._foldTimer = window.setTimeout(function () {
        fold._foldTimer = null;
        if (!fold.classList.contains('is-open') && !fold.classList.contains('is-opening')) {
          fold.open = false;
          fold.classList.remove('is-closing');
        }
      }, 330);
    }
  }

  /* ---------- 1.1.0: Схемы (обычный DOM + inline SVG, текст через textContent) ---------- */

  function schemeById(id) {
    var list = (DATA && DATA.schemes) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function schemeMountHtml(id) {
    return '<div class="scheme-mount" data-scheme="' + esc(id) + '"></div>';
  }

  function schemeEl(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }

  function schemeArrowSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'scheme-arrow');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M12 4v15M6.5 13.5 12 19l5.5-5.5');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function buildTimelineBody(scheme, opts) {
    opts = opts || {};
    var delivery = parseISODate(opts.date || '');
    var stateId = opts.stateId || null;
    var ol = schemeEl('ol', 'scheme-timeline');
    (scheme.nodes || []).forEach(function (n) {
      var li = schemeEl('li', 'scheme-step');
      li.appendChild(schemeEl('span', 'scheme-dot'));
      var body = schemeEl('div', 'scheme-step-body');
      body.appendChild(schemeEl('div', 'scheme-step-title', n.title));
      var text = n.text || '';
      var dateText = '';
      if (scheme.calc && n.typeId) {
        var t = calcTypeById(n.typeId);
        if (t) {
          text = t.label + (t.law ? ' · ' + t.law : '');
          if (delivery) dateText = fmtLong(calcDeadline(delivery, t, stateId).final);
        }
      } else if (scheme.calc && n.key === 'start' && delivery) {
        dateText = fmtLong(delivery);
      }
      if (n.time) body.appendChild(schemeEl('div', 'scheme-time', n.time));
      if (text) body.appendChild(schemeEl('div', 'scheme-step-text', text));
      if (dateText) body.appendChild(schemeEl('div', 'scheme-date', dateText));
      if (scheme.calc && n.typeId && !delivery) {
        body.appendChild(schemeEl('div', 'scheme-date scheme-date--empty', 'Дата появится после расчёта в калькуляторе'));
      }
      li.appendChild(body);
      ol.appendChild(li);
    });
    return ol;
  }

  function buildStepsBody(scheme) {
    var wrap = schemeEl('div', 'scheme-steps-wrap');
    var ol = schemeEl('ol', 'scheme-steps');
    var nodes = scheme.nodes || [];
    nodes.forEach(function (n, i) {
      var li = schemeEl('li', 'scheme-step-card');
      var head = schemeEl('div', 'scheme-step-card-head');
      head.appendChild(schemeEl('span', 'scheme-step-num', String(i + 1)));
      head.appendChild(schemeEl('div', 'scheme-step-title', n.title));
      li.appendChild(head);
      if (n.text) li.appendChild(schemeEl('div', 'scheme-step-text', n.text));
      ol.appendChild(li);
      if (i < nodes.length - 1) {
        var arrowLi = schemeEl('li', 'scheme-arrow-row');
        arrowLi.setAttribute('aria-hidden', 'true');
        arrowLi.appendChild(schemeArrowSvg());
        ol.appendChild(arrowLi);
      }
    });
    wrap.appendChild(ol);
    if (scheme.branches && scheme.branches.length) {
      var arrowRow = schemeEl('div', 'scheme-arrow-row');
      arrowRow.setAttribute('aria-hidden', 'true');
      arrowRow.appendChild(schemeArrowSvg());
      wrap.appendChild(arrowRow);
      var branches = schemeEl('div', 'scheme-branches');
      scheme.branches.forEach(function (b) {
        var card = schemeEl('div', 'scheme-branch scheme-branch--' + (b.tone || 'neutral'));
        card.appendChild(schemeEl('div', 'scheme-branch-title', b.title));
        if (b.text) card.appendChild(schemeEl('div', 'scheme-step-text', b.text));
        if (b.link && b.link.href) {
          var a = schemeEl('a', 'scheme-link', b.link.label || b.link.href);
          a.setAttribute('href', b.link.href);
          card.appendChild(a);
        }
        branches.appendChild(card);
      });
      wrap.appendChild(branches);
    }
    return wrap;
  }

  function buildWeekBody(scheme) {
    var wrap = schemeEl('div', 'scheme-week');
    (scheme.days || []).forEach(function (d) {
      var card = schemeEl('div', 'scheme-day');
      card.appendChild(schemeEl('div', 'scheme-day-name', d.day));
      var wins = schemeEl('div', 'scheme-windows');
      (d.windows || []).forEach(function (w) {
        wins.appendChild(schemeEl('span', 'scheme-window', w));
      });
      card.appendChild(wins);
      wrap.appendChild(card);
    });
    (scheme.notes || []).forEach(function (t) {
      wrap.appendChild(schemeEl('div', 'scheme-note-item', t));
    });
    return wrap;
  }

  function buildRouteBody(scheme) {
    var wrap = schemeEl('div', 'scheme-routes');
    (scheme.routes || []).forEach(function (r) {
      var card = schemeEl('div', 'scheme-route');
      card.appendChild(schemeEl('div', 'scheme-route-title', r.title));
      var path = schemeEl('ol', 'scheme-path');
      (r.stops || []).forEach(function (s, i) {
        var li = schemeEl('li', 'scheme-stop');
        li.appendChild(schemeEl('span', 'scheme-stop-dot'));
        li.appendChild(schemeEl('span', 'scheme-stop-name', s));
        path.appendChild(li);
        if (i === 0 && r.lineLabel) {
          var lineLi = schemeEl('li', 'scheme-line-row');
          lineLi.appendChild(schemeEl('span', 'scheme-line-rail'));
          lineLi.appendChild(schemeEl('span', 'scheme-line-badge', r.lineLabel));
          path.appendChild(lineLi);
        }
      });
      card.appendChild(path);
      if (r.note) card.appendChild(schemeEl('p', 'scheme-route-note', r.note));
      wrap.appendChild(card);
    });
    if (scheme.branches && scheme.branches.length) {
      var hub = schemeEl('div', 'scheme-route scheme-route--hub');
      hub.appendChild(schemeEl('div', 'scheme-route-title', scheme.hubTitle || 'Дальше от ZOB'));
      var list = schemeEl('ul', 'scheme-branch-list');
      scheme.branches.forEach(function (b) {
        var li = schemeEl('li', 'scheme-branch-item');
        li.appendChild(schemeEl('span', 'scheme-line-badge', b.line));
        var txt = schemeEl('div', 'scheme-branch-text');
        txt.appendChild(schemeEl('div', 'scheme-branch-stop', b.stops));
        if (b.note) txt.appendChild(schemeEl('div', 'scheme-branch-note', b.note));
        li.appendChild(txt);
        list.appendChild(li);
      });
      hub.appendChild(list);
      if (scheme.branchesNote) hub.appendChild(schemeEl('p', 'scheme-route-note', scheme.branchesNote));
      wrap.appendChild(hub);
    }
    return wrap;
  }

  function buildSchemeEl(scheme, opts) {
    var fig = schemeEl('figure', 'scheme scheme--' + scheme.type + ' scheme--' + (scheme.status || 'official'));
    fig.setAttribute('aria-label', 'Схема: ' + scheme.title);
    var head = schemeEl('figcaption', 'scheme-head');
    head.appendChild(schemeEl('span', 'scheme-badge', scheme.status === 'observation' ? 'По опыту жителей, спрашивай на месте' : 'Официальные данные'));
    head.appendChild(schemeEl('h3', 'scheme-title', scheme.title));
    fig.appendChild(head);

    if (scheme.type === 'timeline') fig.appendChild(buildTimelineBody(scheme, opts));
    else if (scheme.type === 'steps') fig.appendChild(buildStepsBody(scheme));
    else if (scheme.type === 'week') fig.appendChild(buildWeekBody(scheme));
    else if (scheme.type === 'route') fig.appendChild(buildRouteBody(scheme));

    if (scheme.note) fig.appendChild(schemeEl('p', 'scheme-note', scheme.note));
    if (scheme.warning) {
      var warn = schemeEl('div', 'scheme-warning');
      warn.setAttribute('role', 'note');
      warn.appendChild(schemeEl('strong', '', 'Важно: '));
      warn.appendChild(document.createTextNode(scheme.warning));
      fig.appendChild(warn);
    }
    fig.appendChild(schemeEl('p', 'scheme-source', 'Источник: ' + scheme.source + ' · Проверено: ' + scheme.checked));
    return fig;
  }

  function fillSchemeMount(mount, scheme, opts) {
    if (!mount || !scheme) return;
    while (mount.firstChild) mount.removeChild(mount.firstChild);
    mount.appendChild(buildSchemeEl(scheme, opts));
  }

  function hydrateSchemes(root) {
    var mounts = (root || document).querySelectorAll('[data-scheme]');
    for (var i = 0; i < mounts.length; i++) {
      if (mounts[i].firstChild) continue;
      var s = schemeById(mounts[i].getAttribute('data-scheme'));
      if (s) fillSchemeMount(mounts[i], s);
    }
  }

  function renderSituation(s) {
    var h = '<article class="view situation">';

    h += '<div class="sit-head">' +
      '<div class="sit-icon" aria-hidden="true">' + s.icon + '</div>' +
      '<div class="sit-head-text"><h1 class="view-title">' + esc(s.title) + '</h1><p class="lead">' + esc(s.short) + '</p></div>' +
    '</div>';
    h += '<p id="fav-status" class="fav-status" role="status" aria-live="polite"></p>';

    if (s.urgent) {
      h += '<div class="note note--danger"><strong>Срочно.</strong> ' + esc(s.urgent) + '</div>';
    }

    h += section('Что это значит', (s.meaning || []).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join(''));

    var steps = s.steps || [];
    var stepsHtml = '<ol class="steps">' + steps.slice(0, 3).map(function (st) { return '<li>' + esc(st) + '</li>'; }).join('') + '</ol>';
    var restSteps = steps.slice(3);
    if (restSteps.length) {
      stepsHtml += foldHtml('<ol class="steps steps--rest" start="4">' + restSteps.map(function (st) { return '<li>' + esc(st) + '</li>'; }).join('') + '</ol>');
    }
    h += section('Что делать по шагам', stepsHtml);

    if (s.id === 'interview') {
      h += section('Как устроена процедура Asyl', schemeMountHtml('asyl-steps'));
    }

    h += section('Сроки', (s.deadlines || []).map(function (d) {
      return '<div class="deadline' + (d.uncertain ? ' deadline--unknown' : '') + '">' +
        '<div class="deadline-title">' + (d.uncertain ? '<span class="deadline-flag" aria-hidden="true">i</span>' : '') + esc(d.title) + '</div>' +
        (d.text ? '<div class="deadline-text">' + esc(d.text) + '</div>' : '') +
        (d.law ? '<div class="deadline-law">' + esc(d.law) + '</div>' : '') +
      '</div>';
    }).join(''));

    h += section('Куда обращаться', '<ul class="contacts">' + (s.contacts || []).map(function (c) {
      return '<li><strong>' + esc(c.name) + '</strong><span>' + esc(c.text) + '</span></li>';
    }).join('') + '</ul>');

    var phrases = s.phrases || [];
    if (phrases.length) {
      var phrasesInner = '<p class="hint">Покажите экран или скопируйте фразу. Русский перевод — под немецким текстом.</p>' +
        phrases.map(function (p) {
          return '<div class="phrase">' +
            '<div class="phrase-body">' +
              '<div class="phrase-de" lang="de">' + esc(p.de) + '</div>' +
              '<div class="phrase-ru">' + esc(p.ru) + '</div>' +
            '</div>' +
            '<button type="button" class="copy-btn" data-copy="' + esc(p.de) + '" aria-label="Скопировать фразу">Копировать</button>' +
          '</div>';
        }).join('');
      h += section('Готовые фразы по-немецки', foldHtml(phrasesInner));
    }

    var terms = s.terms || [];
    if (terms.length) {
      var termsInner = '<dl class="terms">' + terms.map(function (t) {
        return '<div class="term"><dt lang="de">' + esc(t.de) + '</dt><dd>' + esc(t.ru) + '</dd></div>';
      }).join('') + '</dl>';
      h += section('Немецкие термины', foldHtml(termsInner));
    }

    h += disclaimerHtml();

    h += '<div class="actions">' +
      '<a class="btn btn--primary" href="#/calc"><svg class="btn-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.5" y="5.5" width="17" height="15" rx="3.2"/><path d="M3.5 10.2h17M8 3.5v4M16 3.5v4"/></svg> Посчитать срок</a>' +
      '<a class="btn btn--ghost" href="#/">← Все ситуации</a>' +
    '</div>';

    h += '</article>';
    return h;
  }


  /* ---------- 0.8.0: мастер «Что случилось?» ---------- */

  var wizardStateOverride = null;

  function wizardCfg() {
    return (DATA && DATA.wizard) ? DATA.wizard : null;
  }

  function wizardStateId() {
    var st = loadState();
    var id = wizardStateOverride || (st && st.state) || 'by';
    for (var i = 0; i < DATA.states.length; i++) {
      if (DATA.states[i].id === id) return id;
    }
    return 'by';
  }

  function wizardProgressHtml(step) {
    var idx = step === 'refusal' ? 2 : (step === 'letter' ? 1 : 0);
    var segs = '';
    for (var i = 0; i < 3; i++) {
      segs += '<span class="wizard-progress-seg' + (i <= idx ? ' is-on' : '') + '"></span>';
    }
    return '<div class="wizard-progress">' +
      '<div class="wizard-progress-track" aria-hidden="true">' + segs + '</div>' +
      '<div class="wizard-progress-text">Вопрос ' + (idx + 1) + ' из 3</div>' +
    '</div>';
  }

  function renderWizardStep(stepId) {
    var w = wizardCfg();
    var step = w && w.steps ? w.steps[stepId] : null;
    if (!step || step.date) {
      if (stepId === 'start') {
        return '<section class="view"><h1 class="view-title">Мастер</h1><p class="lead">Мастер временно недоступен.</p><a class="btn btn--primary" href="#/">← На главную</a></section>';
      }
      return renderWizardStep('start');
    }
    var opts = step.options.map(function (o) {
      var href = o.next ? ('#/wizard/' + o.next) : ('#/wizard/r/' + o.result);
      return '<a class="wizard-option" href="' + href + '">' +
        '<span class="wizard-option-text">' + esc(o.label) + '</span>' +
        '<span class="wizard-option-chev" aria-hidden="true">›</span>' +
      '</a>';
    }).join('');
    var back = stepId === 'letter'
      ? '<a class="wizard-back" href="#/wizard">‹ Назад</a>'
      : '<a class="wizard-back" href="#/">← На главную</a>';
    var hint = stepId === 'start'
      ? 'Иногда достаточно одного ответа. Ответы никуда не отправляются и не сохраняются.'
      : 'Ответы никуда не отправляются и не сохраняются.';
    return '<section class="view wizard">' +
      '<div class="wizard-top">' + back + wizardProgressHtml(stepId) + '</div>' +
      '<h1 class="view-title wizard-question" id="wizard-title" tabindex="-1">' + esc(step.title) + '</h1>' +
      '<p class="lead">' + esc(step.lead) + '</p>' +
      '<div class="wizard-options">' + opts + '</div>' +
      '<p class="hint">' + esc(hint) + '</p>' +
    '</section>';
  }

  function renderWizardDateStep() {
    var w = wizardCfg();
    var step = w && w.steps ? w.steps.refusal : null;
    if (!step) return renderWizardStep('start');
    var today = ymd(startOfToday());
    return '<section class="view wizard">' +
      '<div class="wizard-top">' +
        '<a class="wizard-back" href="#/wizard/letter">‹ Назад</a>' +
        wizardProgressHtml('refusal') +
      '</div>' +
      '<h1 class="view-title wizard-question" id="wizard-title" tabindex="-1">' + esc(step.title) + '</h1>' +
      '<p class="lead">' + esc(step.lead) + '</p>' +
      '<form id="wizard-date-form" class="wizard-date-form" novalidate>' +
        '<label class="field">' +
          '<span class="field-label">Дата вручения письма</span>' +
          '<input type="date" id="wizard-date" class="input" max="' + today + '" required>' +
        '</label>' +
        '<div class="wizard-chips" aria-label="Быстрый выбор даты">' +
          '<button type="button" class="wizard-chip" data-wizard-quick="0">Сегодня</button>' +
          '<button type="button" class="wizard-chip" data-wizard-quick="-1">Вчера</button>' +
          '<button type="button" class="wizard-chip" data-wizard-quick="-7">Неделю назад</button>' +
          '<button type="button" class="wizard-chip" data-wizard-quick="-30">Месяц назад</button>' +
        '</div>' +
        '<button type="submit" class="btn btn--primary">Показать сроки</button>' +
        '<p id="wizard-date-status" class="hint" role="status" aria-live="polite"></p>' +
      '</form>' +
      '<p class="hint">Дата вручения — не дата, которая стоит в письме. Обычно она на конверте или в уведомлении.</p>' +
    '</section>';
  }

  function wizardStateOptionsHtml(selected) {
    return DATA.states.map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (s.id === selected ? ' selected' : '') + '>' + esc(s.name) + '</option>';
    }).join('');
  }

  function wizardShiftMeta(r) {
    if (!r.shifted) return '';
    var names = r.skipped.map(function (s) { return s.name; }).join(', ');
    return 'Последний день выпадал на ' + names + ' — перенесён на следующий рабочий день.';
  }

  function wizardDlCardHtml(title, finalDate, st, meta) {
    var cls = st.cls === 'over' ? ' wizard-dl--over' : ((st.cls === 'soon' || st.cls === 'today') ? ' wizard-dl--soon' : '');
    return '<div class="wizard-dl' + cls + '">' +
      '<div class="wizard-dl-title">' + esc(title) + '</div>' +
      '<div class="wizard-dl-date">' + esc(fmtLong(finalDate)) + '</div>' +
      '<span class="wizard-dl-badge wizard-dl-badge--' + st.cls + '">' + esc(st.text) + '</span>' +
      (meta ? '<div class="wizard-dl-meta">' + esc(meta) + '</div>' : '') +
    '</div>';
  }

  function renderWizardRefusal(dateStr) {
    var w = wizardCfg();
    var cfg = w && w.results ? w.results.refusal : null;
    var delivery = parseISODate(dateStr);
    if (!delivery || !cfg) return renderWizardDateStep();
    var state = wizardStateId();
    var klageType = calcTypeById('klage');
    var evidType = calcTypeById('evidence');
    var klage = calcDeadline(delivery, klageType, state);
    var evid = calcDeadline(delivery, evidType, state);
    var kSt = deadlineStatus(klage.final);
    var eSt = deadlineStatus(evid.final);
    var overdue = kSt.diff < 0;
    var kMeta = '§ 74 AsylG' + (wizardShiftMeta(klage) ? ' · ' + wizardShiftMeta(klage) : '');
    var eMeta = '§ 74 AsylG' + (wizardShiftMeta(evid) ? ' · ' + wizardShiftMeta(evid) : '');

    var h = '<article class="view wizard wizard-result">';
    h += '<div class="wizard-top"><button type="button" class="wizard-back" data-wizard-back="#/wizard/refusal">‹ Назад</button></div>';
    h += '<p class="wizard-kicker">Результат мастера</p>';
    h += '<h1 class="view-title" id="wizard-title" tabindex="-1">' + esc(cfg.title) + '</h1>';
    h += section('Что это значит', cfg.meaning.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join(''));
    h += section('Что делать сейчас', '<ol class="steps">' + cfg.steps.map(function (st) { return '<li>' + esc(st) + '</li>'; }).join('') + '</ol>');

    var dl = '';
    if (overdue) {
      dl += '<div class="note note--danger"><strong>Срок на иск уже прошёл.</strong> Не ждите: сегодня же обратитесь в Beratung или к адвокату по миграционному праву. Возьмите письмо и конверт.</div>';
    } else if (kSt.diff <= 3) {
      dl += '<div class="note note--warn"><strong>Срок почти вышел.</strong> Не откладывайте: сегодня же идите в Beratung или к адвокату.</div>';
    }
    dl += '<p class="wizard-dl-lead">Дата вручения: <strong>' + esc(fmtLong(delivery)) + '</strong></p>';
    dl += wizardDlCardHtml('Иск (Klage) — 2 недели', klage.final, kSt, kMeta);
    dl += wizardDlCardHtml('Доказательства — 1 месяц', evid.final, eSt, eMeta);
    dl += '<label class="field wizard-state-field">' +
      '<span class="field-label">Земля (для праздников)</span>' +
      '<select id="wizard-state" class="input">' + wizardStateOptionsHtml(state) + '</select>' +
      '<span class="field-hint">По умолчанию выбрана Бавария. Если ваша земля другая — смените, даты пересчитаются.</span>' +
    '</label>';
    dl += '<div class="wizard-actions">' +
      '<button type="button" class="btn btn--primary save-btn" data-wizard-save="refusal" data-wizard-date="' + esc(dateStr) + '">' + saveBtnInnerHtml('Добавить в мои сроки') + '</button>' +
      '<button type="button" class="btn btn--ghost" data-wizard-ics="refusal" data-wizard-date="' + esc(dateStr) + '">В календарь</button>' +
    '</div>';
    dl += '<p id="wizard-status" class="hint" role="status" aria-live="polite"></p>';
    h += section('Срок', dl);

    h += '<div class="wizard-actions wizard-actions--links">' +
      '<a class="btn btn--primary" href="#/s/refusal">Открыть ситуацию «Пришёл отказ»</a>' +
      '<a class="btn btn--ghost" href="#/search?q=' + encodeURIComponent(cfg.search.q) + '">' + esc(cfg.search.label) + '</a>' +
      '<a class="btn btn--ghost" href="#/map">Карта: Beratung, блок E</a>' +
      '<a class="btn btn--ghost" href="#/calc">Мои сроки и калькулятор</a>' +
      '<a class="btn btn--ghost" href="#/wizard/refusal">← Изменить дату вручения</a>' +
      '<a class="btn btn--ghost" href="#/wizard">← В начало мастера</a>' +
    '</div>';
    h += '<p class="hint">Сроки считаются примерно, проверяйте дату в письме. Это не юридическая консультация.</p>';
    h += disclaimerHtml();
    h += '</article>';
    return h;
  }

  function renderWizardDeadlineForm(kind) {
    if (kind === 'interview') {
      return '<div class="wizard-deadline-form">' +
        '<label class="field">' +
          '<span class="field-label">Дата интервью</span>' +
          '<input type="date" id="wizard-interview-date" class="input">' +
          '<span class="field-hint">Дата и время указаны в приглашении. Добавим её в «Мои сроки» и в календарь.</span>' +
        '</label>' +
        '<div class="wizard-actions">' +
          '<button type="button" class="btn btn--primary save-btn" data-wizard-save="interview">' + saveBtnInnerHtml('Добавить в мои сроки') + '</button>' +
          '<button type="button" class="btn btn--ghost" data-wizard-ics="interview">В календарь</button>' +
        '</div>' +
        '<p id="wizard-status" class="hint" role="status" aria-live="polite"></p>' +
      '</div>';
    }
    if (kind === 'letter') {
      return '<div class="wizard-deadline-form">' +
        '<label class="field">' +
          '<span class="field-label">Дата вручения письма</span>' +
          '<input type="date" id="wizard-doc-date" class="input">' +
        '</label>' +
        '<label class="field">' +
          '<span class="field-label">Срок в днях</span>' +
          '<input type="number" id="wizard-doc-days" class="input" min="1" max="3650" step="1" inputmode="numeric" value="14">' +
          '<span class="field-hint">Посмотрите срок в письме и введите число дней. Отсчёт идёт со следующего дня после вручения.</span>' +
        '</label>' +
        '<label class="field">' +
          '<span class="field-label">Земля (для праздников)</span>' +
          '<select id="wizard-doc-state" class="input">' + wizardStateOptionsHtml(wizardStateId()) + '</select>' +
          '<span class="field-hint">Необязательно. Если не знаете — оставьте Баварию.</span>' +
        '</label>' +
        '<div class="wizard-actions">' +
          '<button type="button" class="btn btn--primary save-btn" data-wizard-save="letter">' + saveBtnInnerHtml('Добавить в мои сроки') + '</button>' +
          '<button type="button" class="btn btn--ghost" data-wizard-ics="letter">В календарь</button>' +
        '</div>' +
        '<p id="wizard-status" class="hint" role="status" aria-live="polite"></p>' +
      '</div>';
    }
    return '';
  }

  function renderAllSituationsHtml() {
    return HOME_GROUPS.map(function (g) {
      var items = g.ids.map(function (id) { return situationsById[id]; })
        .filter(function (s) { return !!s; })
        .map(situationTile)
        .join('');
      return '<section class="home-group" aria-labelledby="wgroup-' + g.id + '">' +
        '<h2 class="group-title' + (g.id === 'urgent' ? ' group-title--urgent' : '') + '" id="wgroup-' + g.id + '">' + esc(g.title) + '</h2>' +
        '<nav class="tiles" aria-label="' + esc(g.title) + '">' + items + '</nav>' +
      '</section>';
    }).join('');
  }

  function renderWizardResult(id, dateStr) {
    if (id === 'refusal') return renderWizardRefusal(dateStr);
    var w = wizardCfg();
    var cfg = w && w.results ? w.results[id] : null;
    if (!cfg) return renderWizardStep('start');
    var fallback = (id === 'docs' || id === 'payments' || id === 'letterhelp') ? '#/wizard/letter' : '#/wizard';
    var h = '<article class="view wizard wizard-result">';
    h += '<div class="wizard-top"><button type="button" class="wizard-back" data-wizard-back="' + fallback + '">‹ Назад</button></div>';
    h += '<p class="wizard-kicker">Результат мастера</p>';
    h += '<h1 class="view-title" id="wizard-title" tabindex="-1">' + esc(cfg.title) + '</h1>';
    h += section('Что это значит', cfg.meaning.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join(''));
    if (cfg.steps && cfg.steps.length) {
      h += section('Что делать сейчас', '<ol class="steps">' + cfg.steps.map(function (st) { return '<li>' + esc(st) + '</li>'; }).join('') + '</ol>');
    }
    if (cfg.all) h += renderAllSituationsHtml();
    if (cfg.deadline) h += section('Срок', renderWizardDeadlineForm(cfg.deadline));

    var actions = '';
    if (cfg.situation) {
      var s = situationsById[cfg.situation];
      actions += '<a class="btn btn--primary" href="#/s/' + encodeURIComponent(cfg.situation) + '">Открыть ситуацию' + (s ? ' «' + esc(s.title) + '»' : '') + '</a>';
    }
    if (cfg.all) actions += '<a class="btn btn--primary" href="#/search">Поиск по законам</a>';
    if (cfg.search) actions += '<a class="btn btn--ghost" href="#/search?q=' + encodeURIComponent(cfg.search.q) + '">' + esc(cfg.search.label) + '</a>';
    if (cfg.map) actions += '<a class="btn btn--ghost" href="#/map">Карта: Beratung, блок E</a>';
    if (cfg.deadline) actions += '<a class="btn btn--ghost" href="#/calc">Мои сроки и калькулятор</a>';
    actions += '<a class="btn btn--ghost" href="#/wizard">← В начало мастера</a>';
    h += '<div class="wizard-actions wizard-actions--links">' + actions + '</div>';
    h += '<p class="hint">Сроки считаются примерно, проверяйте дату в письме. Это не юридическая консультация.</p>';
    h += disclaimerHtml();
    h += '</article>';
    return h;
  }

  function renderWizard(route) {
    if (!wizardCfg()) {
      return '<section class="view"><h1 class="view-title">Мастер</h1><p class="lead">Мастер временно недоступен.</p><a class="btn btn--primary" href="#/">← На главную</a></section>';
    }
    if (route.result) return renderWizardResult(route.result, route.date || '');
    if (route.step === 'refusal') {
      if (route.date) return renderWizardRefusal(route.date);
      return renderWizardDateStep();
    }
    if (route.step === 'letter') return renderWizardStep('letter');
    return renderWizardStep('start');
  }

  function setWizardStatus(text, isError) {
    var el = document.getElementById('wizard-status');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-error', !!isError);
  }

  function readWizardDeadline(type) {
    var dateStr = '';
    var days = null;
    var state = null;
    if (type === 'refusal') {
      var btn = document.querySelector('[data-wizard-save="refusal"]');
      dateStr = btn ? (btn.getAttribute('data-wizard-date') || '') : '';
      state = wizardStateId();
    } else if (type === 'interview') {
      var i = document.getElementById('wizard-interview-date');
      dateStr = i ? i.value : '';
    } else if (type === 'letter') {
      var d = document.getElementById('wizard-doc-date');
      var n = document.getElementById('wizard-doc-days');
      var sel = document.getElementById('wizard-doc-state');
      dateStr = d ? d.value : '';
      var rawDays = n ? String(n.value).trim() : '';
      days = /^\d+$/.test(rawDays) ? parseInt(rawDays, 10) : 0;
      state = (sel && sel.value) ? sel.value : null;
    }
    return { date: dateStr, days: days, state: state };
  }

  function buildWizardItem(type) {
    var v = readWizardDeadline(type);
    var d = parseISODate(v.date);
    if (!d) return { error: type === 'interview' ? 'Сначала выберите дату интервью.' : 'Сначала выберите дату вручения.' };
    if (type !== 'interview' && d.getTime() > startOfToday().getTime()) {
      return { error: 'Дата вручения не может быть в будущем.' };
    }
    if (type === 'letter' && !(v.days >= 1 && v.days <= 3650)) {
      return { error: 'Введите срок в днях: целое число от 1 до 3650.' };
    }
    var item = {
      id: 'dl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      type: type,
      title: '',
      date: v.date,
      days: type === 'letter' ? v.days : null,
      state: v.state,
      createdAt: Date.now(),
      repeat: false,
      reminderDays: 1,
      note: '',
      doneMonths: [],
      skippedMonths: []
    };
    var info = deadlineInfo(item);
    if (!info) return { error: 'Не удалось посчитать срок. Проверьте данные.' };
    return { item: item, info: info };
  }

  function handleWizardSave(type, btn) {
    var built = buildWizardItem(type);
    if (built.error) { setWizardStatus(built.error, true); return; }
    if (btn && btn.dataset.busy === '1') return;
    var list = loadDeadlines();
    list.push(built.item);
    if (!beginSave(btn)) return;
    var ok = saveDeadlines(list);
    if (!ok) {
      finishSave(btn, false, '', 'Добавить в мои сроки');
      setWizardStatus('Не удалось сохранить: память браузера недоступна.', true);
      return;
    }
    var info = built.info;
    var st = deadlineStatus(info.primary);
    finishSave(btn, true, 'Добавлено в мои сроки', null, function () {
      setWizardStatus('Добавлено: ' + info.title + ' — ' + fmtLong(info.primary) + ' (' + st.text + '). Срок появился в разделе «Мои сроки».', false);
    });
  }

  function handleWizardIcs(type) {
    var built = buildWizardItem(type);
    if (built.error) { setWizardStatus(built.error, true); return; }
    var info = built.info;
    if (!info.events.length) { setWizardStatus('Не удалось подготовить событие для календаря.', true); return; }
    exportIcsFile('asyl-' + type + '-' + built.item.date + '.ics', info.events);
    setWizardStatus('Файл календаря сохранён. На iPhone он откроется в «Календаре», на Android — в Google Calendar.', false);
  }

  function initWizard() {
    var title = document.getElementById('wizard-title');
    if (title && title.focus) {
      try { title.focus({ preventScroll: true }); } catch (e) { title.focus(); }
    }

    var backBtn = document.querySelector('[data-wizard-back]');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        var fallback = backBtn.getAttribute('data-wizard-back') || '#/wizard';
        if (previousRoute && previousRoute.name === 'wizard') history.back();
        else location.hash = fallback;
      });
    }

    var dateForm = document.getElementById('wizard-date-form');
    if (dateForm) {
      var input = document.getElementById('wizard-date');
      var status = document.getElementById('wizard-date-status');
      var go = function () {
        var raw = input ? input.value : '';
        var d = parseISODate(raw);
        if (!d) {
          if (status) status.textContent = 'Сначала выберите дату вручения.';
          if (input) input.focus();
          return;
        }
        if (d.getTime() > startOfToday().getTime()) {
          if (status) status.textContent = 'Дата вручения не может быть в будущем.';
          if (input) input.focus();
          return;
        }
        location.hash = '#/wizard/refusal/' + raw;
      };
      dateForm.addEventListener('submit', function (e) { e.preventDefault(); go(); });
      var quick = dateForm.querySelectorAll('[data-wizard-quick]');
      Array.prototype.forEach.call(quick, function (btn) {
        btn.addEventListener('click', function () {
          var offset = parseInt(btn.getAttribute('data-wizard-quick'), 10) || 0;
          if (input) input.value = ymd(addDays(startOfToday(), offset));
          go();
        });
      });
    }

    var stateSel = document.getElementById('wizard-state');
    if (stateSel) {
      stateSel.addEventListener('change', function () {
        wizardStateOverride = stateSel.value || 'by';
        render();
      });
    }

    var saveBtn = document.querySelector('[data-wizard-save]');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        handleWizardSave(saveBtn.getAttribute('data-wizard-save'), saveBtn);
      });
    }
    var icsBtn = document.querySelector('[data-wizard-ics]');
    if (icsBtn) {
      icsBtn.addEventListener('click', function () {
        handleWizardIcs(icsBtn.getAttribute('data-wizard-ics'));
      });
    }
  }

  var ANKER_BLOCKS = [{"id":"A","x":25.4,"y":66.7,"title":"Блок A","de":"ZAB · Hausmeister","items":[["Zentrale Ausländerbehörde (ZAB)","Центральное ведомство по делам иностранцев: документы, разрешение на работу, распределение жилья."],["Hausmeister","Комендант / завхоз. Работает пн–пт с 9:00 до 15:00."],["Стенд с письмами — супер важное место","Стенд стоит у нижнего торца блока A со стороны Ahornstraße, между блоками A и B; на нём список фамилий — кому пришло письмо, проверяй каждый день, чтобы не упустить своё."]]},{"id":"B","x":34.1,"y":72.5,"title":"Блок B","de":"Medizin · Security · Registrierung","items":[["Medizinischer Bereich","Медицинский пункт / врач. Очередь долгая — 3–4 часа, закладывай время."],["Sicherheitsdienst (Security)","Охрана."],["Dolmetscher","Переводчики — средний подъезд, нулевой этаж."],["Registrierung","Регистрация."]]},{"id":"C","x":41.4,"y":62.5,"title":"Блок C","de":"BAMF","items":[["Bundesamt für Migration und Flüchtlinge (BAMF)","Федеральное ведомство по миграции и беженцам: процедура Asyl."]]},{"id":"D","x":33.4,"y":57.8,"title":"Блок D","de":"BAMF · Interview","items":[["BAMF — Interview","Если пришло письмо на интервью — приходить именно сюда, в назначенный день, к правому подъезду. Лучше за 15 минут."]]},{"id":"E","x":17.6,"y":54.6,"title":"Блок E","de":"Sozialamt · Gericht · Beratung","items":[["Amt für soziale Angelegenheiten","Ведомство по социальным вопросам (Sozialamt): выплаты, Bustickets (проездные билеты) и карта."],["Verwaltungsgericht","Административный суд."],["Flüchtlings- und Integrationsberatung / Asylverfahrensberatung","Консультация для беженцев и по процедуре Asyl."],["VHS-Kurs für Asyl","Курс VHS для соискателей убежища — там же, где Verfahrensberatung."],["Jugendtreff","Молодёжный клуб."]]},{"id":"F","x":10.3,"y":60,"title":"Блок F","de":"Schule · VHS","items":[["Schule","Школа."],["VHS-Einführungskurs","Вводный курс в Германию от VHS."]]},{"id":"G","x":24.8,"y":17.1,"title":"Блок G","de":"Materialausgabe · Poststelle","items":[["Materialausgabe","Выдача материалов: бытовые вещи для стирки и личной гигиены. С 9:00 до 10:30 и с 14:00 до 15:00."],["Poststelle (Postausgabe)","Почта: письма получать здесь каждый день пн–пт с 11:00 до 12:00."]]},{"id":"K","x":29.5,"y":25,"title":"Блок K","de":"Kleiderkammer","items":[["Kleiderkammer","Гардероб / выдача одежды. Внимание: карточки на одежду и обувь выдают на Materialausgabe в определённые дни — смотри информацию на стенде. Времени дают мало, а очередь зачастую долгая."]]},{"id":"H","x":39.8,"y":13.3,"title":"Блок H","de":"Kantine","items":[["Kantine","Столовая. Завтрак 7:30–9:00, обед 11:00–13:00, ужин 17:30–19:00."]]},{"id":"2","x":36.5,"y":85,"title":"Блок 2","de":"Sprachcafé · Musik · Kinder","items":[["Sprachcafé","Языковое кафе."],["Musikzentrum","Музыкальный центр."],["Eltern-Kind-Gruppe","Группа для родителей с детьми."],["Spielzimmer","Игровая комната."]]},{"id":"bus","x":63.4,"y":57.5,"title":"Bushaltestelle","de":"Остановка автобуса","items":[["Bushaltestelle","Остановка автобуса — за блоком 7, на Buchenstraße (значок H на карте)."],["Автобус 923","Понедельник–пятница. Из ANKER (AEO) в город — 7:28–17:28, в :28 и :58. Из города (ZOB Gericht) в ANKER — 8:00–18:00, в :00 и :30. В субботу и воскресенье автобуса нет. Схема — ниже."]]},{"id":"wlan","x":25.9,"y":59.3,"title":"WLAN","de":"Wi-Fi","items":[["WLAN","Wi-Fi на игровой площадке у блоков B и E."]]}];

  var ANKER_MAP_SVG = [
    '<svg xmlns="http://www.w3.org/2000/svg" class="anker-map-svg" viewBox="0 0 1160 1200" role="img" aria-label="План ANKER-Zentrum Bamberg">',
    '<rect width="1160" height="1200" fill="#e6f1fb"/>',
    '<g fill="#d3e9f7" opacity="0.9">',
    '<ellipse cx="792" cy="964" rx="56" ry="44"/>',
    '<ellipse cx="746" cy="697" rx="34" ry="30"/>',
    '<ellipse cx="985" cy="895" rx="70" ry="45"/>',
    '<ellipse cx="520" cy="350" rx="45" ry="55"/>',
    '<ellipse cx="505" cy="820" rx="40" ry="55"/>',
    '</g>',
    '<g>',
    '<circle cx="770" cy="984" r="9" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="779" cy="971" r="9" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="788" cy="958" r="9" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="797" cy="948" r="9" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="808" cy="943" r="8" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="996" cy="912" r="9" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="943" cy="816" r="9" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="902" cy="935" r="8" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="1027" cy="927" r="8" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '<circle cx="851" cy="841" r="8" fill="#6fb7c9" stroke="#4d97ad" stroke-width="1.5"/>',
    '</g>',
    '<g>',
    '<g>',
    '<rect x="548" y="316" width="48" height="36" rx="4" fill="#f7e7ad" stroke="#d9b54a" stroke-width="1.5"/>',
    '<g transform="translate(572 334)">',
    '<circle cx="0" cy="-7" r="3" fill="#d64545"/>',
    '<path d="M0 -3 L0 4 M0 0 L-5 -4 M0 0 L5 -4 M0 4 L-4 10 M0 4 L4 10" stroke="#d64545" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
    '</g>',
    '</g>',
    '<g>',
    '<rect x="548" y="357" width="48" height="36" rx="4" fill="#f7e7ad" stroke="#d9b54a" stroke-width="1.5"/>',
    '<g transform="translate(572 375)">',
    '<circle cx="0" cy="-7" r="3" fill="#d64545"/>',
    '<path d="M0 -3 L0 4 M0 0 L-5 -4 M0 0 L5 -4 M0 4 L-4 10 M0 4 L4 10" stroke="#d64545" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
    '</g>',
    '</g>',
    '<g>',
    '<rect x="474" y="782" width="46" height="34" rx="4" fill="#f7e7ad" stroke="#d9b54a" stroke-width="1.5"/>',
    '<g transform="translate(497 799)">',
    '<circle cx="0" cy="-7" r="3" fill="#d64545"/>',
    '<path d="M0 -3 L0 4 M0 0 L-5 -4 M0 0 L5 -4 M0 4 L-4 10 M0 4 L4 10" stroke="#d64545" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
    '</g>',
    '</g>',
    '<g>',
    '<rect x="474" y="820" width="46" height="34" rx="4" fill="#f7e7ad" stroke="#d9b54a" stroke-width="1.5"/>',
    '<g transform="translate(497 837)">',
    '<circle cx="0" cy="-7" r="3" fill="#d64545"/>',
    '<path d="M0 -3 L0 4 M0 0 L-5 -4 M0 0 L5 -4 M0 4 L-4 10 M0 4 L4 10" stroke="#d64545" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
    '</g>',
    '</g>',
    '<g>',
    '<rect x="772" y="820" width="46" height="34" rx="4" fill="#f7e7ad" stroke="#d9b54a" stroke-width="1.5"/>',
    '<g transform="translate(795 837)">',
    '<circle cx="0" cy="-7" r="3" fill="#d64545"/>',
    '<path d="M0 -3 L0 4 M0 0 L-5 -4 M0 0 L5 -4 M0 4 L-4 10 M0 4 L4 10" stroke="#d64545" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
    '</g>',
    '</g>',
    '<g>',
    '<rect x="866" y="868" width="44" height="32" rx="4" fill="#f7e7ad" stroke="#d9b54a" stroke-width="1.5"/>',
    '<g transform="translate(888 884)">',
    '<circle cx="0" cy="-7" r="3" fill="#d64545"/>',
    '<path d="M0 -3 L0 4 M0 0 L-5 -4 M0 0 L5 -4 M0 4 L-4 10 M0 4 L4 10" stroke="#d64545" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
    '</g>',
    '</g>',
    '</g>',
    '<path d="M250 1035 L268 1138" fill="none" stroke="#aecfeb" stroke-width="42" stroke-linecap="round"/>',
    '<path d="M250 1035 L268 1138" fill="none" stroke="#ffffff" stroke-width="32" stroke-linecap="round"/>',
    '<path d="M205 1125L400 1103L600 1080L800 1043L1000 999L1128 960L1128 1000L1000 1029L800 1072L600 1107L400 1140L205 1168Z" fill="#ffffff" stroke="#aecfeb" stroke-width="5" stroke-linejoin="round"/>',
    '<g fill="#ffffff" fill-rule="evenodd" stroke="#aecfeb" stroke-width="5" stroke-linejoin="round">',
    '<path d="M703.0 147.0L712.0 173.0L739.0 219.0L789.0 339.0L655.0 409.0L642.0 424.0L624.0 428.0L621.0 423.0L614.0 423.0L604.0 428.0L600.0 431.0L604.0 441.0L598.0 446.0L594.0 446.0L591.0 436.0L584.0 436.0L566.0 445.0L568.0 459.0L560.0 458.0L557.0 450.0L550.0 450.0L533.0 458.0L534.0 474.0L528.0 474.0L523.0 464.0L516.0 464.0L495.0 472.0L492.0 480.0L524.0 572.0L557.0 562.0L554.0 549.0L560.0 545.0L565.0 545.0L568.0 556.0L591.0 550.0L590.0 536.0L597.0 531.0L603.0 544.0L628.0 538.0L623.0 522.0L630.0 519.0L634.0 519.0L638.0 532.0L667.0 526.0L671.0 544.0L646.0 552.0L650.0 564.0L646.0 568.0L640.0 568.0L637.0 558.0L632.0 556.0L612.0 563.0L613.0 578.0L604.0 579.0L602.0 569.0L596.0 569.0L576.0 575.0L578.0 589.0L569.0 590.0L566.0 581.0L559.0 581.0L532.0 591.0L531.0 597.0L547.0 642.0L580.0 630.0L585.0 632.0L584.0 640.0L551.0 652.0L558.0 680.0L581.0 693.0L630.0 688.0L629.0 680.0L635.0 678.0L640.0 679.0L640.0 686.0L665.0 684.0L671.0 674.0L677.0 675.0L678.0 682.0L702.0 681.0L703.0 670.0L707.0 669.0L714.0 670.0L714.0 681.0L728.0 682.0L725.0 702.0L713.0 702.0L711.0 731.0L703.0 730.0L703.0 701.0L676.0 703.0L675.0 728.0L667.0 726.0L665.0 704.0L640.0 706.0L638.0 724.0L630.0 723.0L629.0 709.0L587.0 714.0L581.0 729.0L571.0 736.0L563.0 801.0L564.0 808.0L601.0 826.0L608.0 826.0L611.0 815.0L623.0 817.0L617.0 832.0L636.0 842.0L642.0 842.0L647.0 826.0L659.0 830.0L651.0 847.0L672.0 858.0L677.0 857.0L681.0 839.0L691.0 840.0L685.0 863.0L703.0 871.0L706.0 878.0L699.0 891.0L669.0 880.0L663.0 898.0L657.0 898.0L653.0 893.0L660.0 880.0L658.0 873.0L638.0 865.0L632.0 879.0L624.0 878.0L628.0 864.0L624.0 857.0L603.0 850.0L599.0 860.0L592.0 858.0L594.0 844.0L553.0 828.0L527.0 874.0L497.0 903.0L518.0 930.0L524.0 931.0L528.0 924.0L536.0 932.0L528.0 944.0L540.0 960.0L549.0 959.0L553.0 952.0L564.0 960.0L553.0 968.0L552.0 974.0L565.0 991.0L572.0 992.0L582.0 980.0L589.0 985.0L578.0 1006.0L594.0 1026.0L599.0 1025.0L656.0 969.0L720.0 879.0L741.0 869.0L763.0 869.0L808.0 881.0L815.0 833.0L804.0 800.0L765.0 744.0L765.0 684.0L799.0 683.0L796.0 666.0L800.0 664.0L807.0 665.0L810.0 682.0L836.0 681.0L832.0 661.0L838.0 659.0L842.0 660.0L847.0 680.0L873.0 677.0L870.0 655.0L880.0 656.0L883.0 674.0L934.0 665.0L936.0 686.0L873.0 696.0L871.0 714.0L864.0 713.0L863.0 700.0L829.0 701.0L828.0 716.0L821.0 720.0L815.0 703.0L771.0 704.0L776.0 745.0L809.0 790.0L821.0 822.0L833.0 816.0L854.0 815.0L917.0 832.0L923.0 789.0L941.0 730.0L949.0 719.0L954.0 730.0L948.0 736.0L928.0 808.0L932.0 890.0L964.0 887.0L1000.0 892.0L1019.0 876.0L1024.0 888.0L1002.0 901.0L939.0 899.0L880.0 925.0L855.0 927.0L789.0 884.0L758.0 878.0L735.0 880.0L719.0 894.0L708.0 916.0L650.0 992.0L606.0 1033.0L579.0 1037.0L572.0 1035.0L554.0 1011.0L545.0 1013.0L536.0 1023.0L529.0 1018.0L528.0 1013.0L544.0 997.0L530.0 981.0L517.0 988.0L509.0 987.0L508.0 981.0L517.0 975.0L520.0 966.0L506.0 950.0L495.0 957.0L489.0 955.0L487.0 949.0L495.0 941.0L495.0 934.0L480.0 915.0L423.0 936.0L383.0 941.0L380.0 952.0L384.0 975.0L388.0 983.0L399.0 983.0L401.0 988.0L391.0 998.0L395.0 1019.0L411.0 1020.0L411.0 1030.0L399.0 1035.0L402.0 1055.0L410.0 1059.0L410.0 1071.0L406.0 1072.0L408.0 1088.0L399.0 1088.0L399.0 1092.0L389.0 1092.0L383.0 1072.0L375.0 1074.0L370.0 1067.0L371.0 1060.0L379.0 1059.0L377.0 1036.0L361.0 1035.0L354.0 1023.0L370.0 1023.0L367.0 993.0L346.0 998.0L343.0 991.0L344.0 986.0L364.0 980.0L359.0 950.0L352.0 947.0L312.0 954.0L338.0 927.0L351.0 923.0L351.0 915.0L368.0 898.0L375.0 918.0L409.0 916.0L455.0 901.0L496.0 875.0L524.0 842.0L537.0 817.0L551.0 752.0L551.0 741.0L529.0 723.0L504.0 728.0L505.0 739.0L501.0 740.0L495.0 739.0L493.0 730.0L485.0 730.0L467.0 734.0L468.0 743.0L464.0 746.0L457.0 744.0L457.0 737.0L448.0 736.0L430.0 740.0L431.0 751.0L427.0 752.0L421.0 752.0L419.0 744.0L370.0 751.0L372.0 729.0L389.0 727.0L389.0 706.0L397.0 707.0L400.0 724.0L421.0 722.0L428.0 719.0L424.0 704.0L428.0 700.0L435.0 701.0L439.0 717.0L454.0 716.0L527.0 703.0L538.0 689.0L538.0 682.0L525.0 640.0L514.0 644.0L511.0 639.0L511.0 633.0L520.0 630.0L516.0 610.0L513.0 605.0L502.0 607.0L498.0 602.0L499.0 597.0L509.0 595.0L503.0 571.0L489.0 572.0L485.0 566.0L485.0 560.0L496.0 559.0L497.0 554.0L461.0 448.0L457.0 440.0L444.0 442.0L441.0 438.0L452.0 430.0L445.0 405.0L430.0 410.0L425.0 401.0L439.0 394.0L432.0 371.0L422.0 368.0L417.0 372.0L411.0 366.0L424.0 358.0L424.0 351.0L409.0 318.0L396.0 317.0L329.0 349.0L324.0 349.0L322.0 342.0L330.0 324.0L413.0 287.0L416.0 271.0L408.0 265.0L412.0 257.0L423.0 261.0L427.0 268.0L425.0 278.0L431.0 279.0L598.0 202.0L610.0 196.0L610.0 191.0L703.0 148.0ZM703.0 182.0L572.0 244.0L560.0 253.0L557.0 261.0L584.0 268.0L656.0 307.0L765.0 338.0L777.0 336.0L767.0 304.0L735.0 231.0L704.0 182.0ZM537.0 268.0L455.0 308.0L442.0 313.0L434.0 310.0L432.0 314.0L432.0 324.0L443.0 348.0L448.0 349.0L449.0 343.0L454.0 355.0L449.0 364.0L457.0 384.0L466.0 384.0L463.0 399.0L470.0 419.0L480.0 419.0L483.0 424.0L484.0 431.0L477.0 435.0L484.0 455.0L618.0 400.0L628.0 416.0L637.0 415.0L647.0 401.0L753.0 349.0L751.0 344.0L640.0 312.0L582.0 278.0L538.0 268.0ZM839.0 825.0L832.0 827.0L824.0 839.0L818.0 884.0L833.0 903.0L859.0 917.0L879.0 915.0L919.0 895.0L923.0 883.0L921.0 852.0L911.0 840.0L862.0 826.0L840.0 825.0Z"/>',
    '<path d="M943.0 582.0L968.0 636.0L983.0 641.0L995.0 653.0L998.0 671.0L994.0 691.0L1080.0 876.0L1079.0 890.0L1084.0 888.0L1091.0 899.0L1130.0 992.0L1043.0 1020.0L869.0 1062.0L564.0 1120.0L522.0 1084.0L538.0 1081.0L537.0 1089.0L548.0 1090.0L795.0 1044.0L813.0 1044.0L1100.0 972.0L976.0 697.0L960.0 696.0L945.0 683.0L940.0 684.0L936.0 663.0L941.0 662.0L952.0 640.0L935.0 611.0L928.0 589.0L943.0 583.0Z"/>',
    '<path d="M344.0 603.0L350.0 605.0L360.0 622.0L366.0 649.0L357.0 663.0L324.0 680.0L322.0 703.0L348.0 733.0L352.0 733.0L350.0 712.0L354.0 710.0L360.0 711.0L363.0 730.0L369.0 730.0L368.0 753.0L344.0 756.0L342.0 766.0L350.0 798.0L363.0 801.0L363.0 809.0L354.0 813.0L356.0 832.0L359.0 836.0L374.0 837.0L339.0 878.0L335.0 876.0L340.0 871.0L338.0 846.0L330.0 844.0L326.0 848.0L322.0 841.0L333.0 832.0L330.0 812.0L310.0 812.0L307.0 805.0L307.0 800.0L326.0 797.0L319.0 762.0L235.0 768.0L225.0 791.0L239.0 824.0L215.0 830.0L196.0 789.0L175.0 778.0L143.0 779.0L139.0 768.0L145.0 760.0L165.0 757.0L174.0 736.0L150.0 661.0L159.0 665.0L159.0 670.0L166.0 669.0L160.0 675.0L162.0 681.0L171.0 680.0L174.0 673.0L183.0 679.0L184.0 687.0L198.0 688.0L199.0 695.0L190.0 700.0L196.0 721.0L220.0 728.0L235.0 744.0L334.0 737.0L334.0 732.0L315.0 715.0L310.0 696.0L259.0 645.0L267.0 640.0L304.0 678.0L313.0 682.0L321.0 668.0L350.0 655.0L356.0 647.0L355.0 636.0L342.0 613.0L344.0 604.0Z"/>',
    '<path d="M129.0 768.0L136.0 768.0L133.0 780.0L138.0 775.0L142.0 782.0L131.0 787.0L122.0 787.0L123.0 781.0L131.0 781.0L130.0 773.0L116.0 775.0L113.0 781.0L105.0 777.0L104.0 785.0L109.0 780.0L110.0 784.0L119.0 784.0L119.0 789.0L47.0 804.0L36.0 802.0L34.0 788.0L35.0 783.0L84.0 772.0L92.0 775.0L129.0 769.0Z"/>',
    '<path d="M237.0 659.0L243.0 664.0L259.0 707.0L257.0 715.0L246.0 719.0L240.0 718.0L236.0 710.0L225.0 676.0L237.0 660.0Z"/>',
    '<path d="M362.0 857.0L367.0 874.0L386.0 871.0L386.0 877.0L370.0 886.0L370.0 893.0L350.0 910.0L342.0 879.0L362.0 858.0Z"/>',
    '<path d="M238.0 889.0L235.0 905.0L241.0 911.0L240.0 942.0L250.0 951.0L255.0 948.0L255.0 940.0L260.0 939.0L265.0 957.0L243.0 980.0L230.0 893.0L238.0 890.0Z"/>',
    '<path d="M275.0 884.0L279.0 894.0L263.0 922.0L259.0 912.0L251.0 907.0L246.0 891.0L241.0 890.0L275.0 885.0Z"/>',
    '<path d="M155.0 622.0L165.0 629.0L171.0 650.0L179.0 651.0L183.0 657.0L174.0 671.0L166.0 664.0L169.0 659.0L157.0 661.0L147.0 655.0L138.0 629.0L155.0 623.0Z"/>',
    '<path d="M222.0 618.0L238.0 653.0L225.0 670.0L218.0 663.0L213.0 644.0L222.0 619.0Z"/>',
    '<path d="M264.0 963.0L269.0 992.0L247.0 1012.0L243.0 988.0L264.0 964.0Z"/>',
    '<path d="M239.0 827.0L247.0 853.0L234.0 845.0L227.0 862.0L215.0 837.0L215.0 832.0L239.0 828.0Z"/>',
    '<path d="M328.0 929.0L331.0 931.0L307.0 954.0L300.0 943.0L302.0 933.0L328.0 930.0Z"/>',
    '<path d="M249.0 864.0L254.0 866.0L250.0 871.0L274.0 870.0L276.0 878.0L247.0 885.0L245.0 867.0L249.0 865.0Z"/>',
    '<path d="M143.0 589.0L165.0 591.0L165.0 615.0L158.0 616.0L143.0 590.0Z"/>',
    '<path d="M216.0 603.0L221.0 615.0L213.0 636.0L202.0 609.0L216.0 604.0Z"/>',
    '<path d="M714.0 142.0L719.0 142.0L725.0 156.0L720.0 164.0L714.0 165.0L707.0 148.0L714.0 143.0Z"/>',
    '<path d="M141.0 595.0L156.0 616.0L140.0 624.0L141.0 596.0Z"/>',
    '<path d="M968.0 704.0L975.0 704.0L976.0 710.0L959.0 722.0L953.0 723.0L950.0 715.0L968.0 705.0Z"/>',
    '<path d="M230.0 868.0L235.0 870.0L237.0 879.0L237.0 886.0L229.0 887.0L230.0 869.0Z"/>',
    '</g>',
    '<path d="M331.4 969.8L367.0 1065.6L352.6 1071.0L317.0 975.1Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M474.2 932.2L543.0 1041.9L527.7 1051.4L459.0 941.8Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M528.1 896.9L618.5 987.6L605.4 1000.6L515.0 910.0Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M570.8 845.7L679.2 910.8L669.5 926.9L561.1 861.8Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M598.7 788.0L716.2 828.8L710.1 846.4L592.6 805.6Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M610.7 722.6L733.3 733.3L731.7 751.8L609.1 741.0Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M798.1 723.7L894.3 711.0L896.7 729.2L800.5 741.8Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M607.1 661.9L728.7 647.0L730.9 665.4L609.4 680.2Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M773.8 648.2L894.8 631.5L897.3 649.7L776.3 666.4Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M476.6 541.7L518.5 662.0L501.3 668.0L459.4 547.7Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M400.9 344.3L450.3 462.4L433.3 469.5L383.9 351.4Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M551.5 596.6L668.4 559.8L673.9 577.5L557.0 614.3Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M529.6 535.7L643.9 492.9L650.4 510.4L536.2 553.2Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M509.3 483.1L621.6 434.8L628.9 451.7L516.6 500.0Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M458.5 320.6L507.8 439.2L491.2 446.1L441.9 327.5Z" fill="#dedbd3" stroke="#b9b5aa" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M295.4 781.1L330.3 869.5L311.2 877.0L276.2 788.6Z" fill="#9bc0f0" stroke="#4f83c8" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M372.6 767.4L420.5 891.0L401.5 898.3L353.6 774.8Z" fill="#9bc0f0" stroke="#4f83c8" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M198.7 620.5L231.4 701.6L209.3 710.5L176.5 629.4Z" fill="#9bc0f0" stroke="#4f83c8" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M107.0 644.0L120.0 651.0L137.0 673.0L143.0 673.0L145.0 684.0L136.0 687.0L135.0 694.0L151.0 732.0L135.0 744.0L118.0 749.0L95.0 690.0L84.0 690.0L73.0 658.0L107.0 645.0Z" fill="#9bc0f0" stroke="#4f83c8" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M409.7 950.9L455.7 1075.5L437.6 1082.2L391.5 957.6Z" fill="#9bc0f0" stroke="#4f83c8" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M400.3 757.9L524.0 738.4L526.8 756.6L403.2 776.1Z" fill="#93cfca" stroke="#35918c" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M324.1 693.0L449.5 676.5L451.9 694.8L326.5 711.3Z" fill="#93cfca" stroke="#35918c" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M312.8 197.2L327.0 256.3L291.0 264.9L276.8 205.8Z" fill="#bea6df" stroke="#7f5bb5" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M545 92L558 130L467 175L453 157L421 171L451 246L427 258L381 173Z" fill="#bea6df" stroke="#7f5bb5" stroke-width="2" stroke-linejoin="round"/>',
    '<path d="M326.4 242.4L357.4 295.0L327.9 312.4L296.8 259.9Z" fill="#bea6df" stroke="#7f5bb5" stroke-width="2" stroke-linejoin="round"/>',
    '<g class="map-stand-mark" aria-hidden="true">',
    '<circle cx="320" cy="888" r="13" fill="#d6362c" stroke="#ffffff" stroke-width="4"/>',
    '<text x="316" y="940" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="26" font-weight="800" fill="#a8231b" stroke="#ffffff" stroke-width="6" paint-order="stroke" stroke-linejoin="round" text-anchor="middle">стенд</text>',
    '</g>',
    '<g font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="30" font-weight="700" fill="#33506b" text-anchor="middle">',
    '<text x="340.7" y="1025">1</text>',
    '<text x="501.3" y="1000.5">3</text>',
    '<text x="566.3" y="956.5">4</text>',
    '<text x="619.7" y="894">5</text>',
    '<text x="654.5" y="825.2">6</text>',
    '<text x="670.9" y="745.2">7</text>',
    '<text x="847.2" y="734.6">8</text>',
    '<text x="668.6" y="671.7">9</text>',
    '<text x="835.4" y="657">10</text>',
    '<text x="488.8" y="612.7">11</text>',
    '<text x="416.9" y="414.8">12</text>',
    '<text x="612.3" y="595.1">13</text>',
    '<text x="589.8" y="531">14</text>',
    '<text x="569.2" y="475.4">15</text>',
    '<text x="474.8" y="391.2">16</text>',
    '</g>',
    '<g font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="#ffffff" text-anchor="middle">',
    '<text x="303.4" y="839.5">A</text>',
    '<text x="388" y="844.9">B</text>',
    '<text x="204" y="675.1">E</text>',
    '<text x="114.5" y="701.6">F</text>',
    '<text x="423" y="1024.9">2</text>',
    '<text x="463.3" y="767.3">C</text>',
    '<text x="388.2" y="703.7">D</text>',
    '<text x="300.4" y="236.6">G</text>',
    '<text x="470" y="165">H</text>',
    '<text x="328" y="288">K</text>',
    '</g>',
    '<g font-family="-apple-system, Helvetica, Arial, sans-serif" font-weight="600" fill="#3d5a73" text-anchor="middle" paint-order="stroke" stroke="#ffffff" stroke-width="8" stroke-linejoin="round">',
    '<text x="655" y="720" transform="rotate(-7 655 720)" font-size="40">Buchenstraße</text>',
    '<text x="455" y="898" transform="rotate(12 455 898)" font-size="38">Ahornstraße</text>',
    '<text x="252" y="990" transform="rotate(78 252 990)" font-size="40">Birkenallee</text>',
    '<text x="700" y="1090" transform="rotate(-10 700 1090)" font-size="44">Pödeldorfer Straße</text>',
    '<text x="1035" y="790" transform="rotate(65 1035 790)" font-size="38">Kastanienstraße</text>',
    '</g>',
    '<g>',
    '<path d="M558 1062 L592 1028" stroke="#222" stroke-width="7" stroke-linecap="round"/>',
    '<path d="M597 1022 L577 1027 L587 1040 Z" fill="#222"/>',
    '<text x="612" y="1040" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="#222">EXIT</text>',
    '</g>',
    '</svg>'
  ].join('');

  function mapPinClass(id) {
    if (id === 'bus') return 'map-pin map-pin--bus';
    if (id === 'wlan') return 'map-pin map-pin--wlan';
    if (id === 'C' || id === 'D') return 'map-pin map-pin--bamf';
    if (id === 'G' || id === 'H' || id === 'K') return 'map-pin map-pin--service';
    return 'map-pin map-pin--admin';
  }

  var mapCleanup = null;

  function renderMap() {
    var pins = ANKER_BLOCKS.map(function (b) {
      var label = b.id === 'bus' ? 'H' : (b.id === 'wlan' ? 'Wi' : b.id);
      var labelClass = b.id === 'wlan' ? ' pin-label--small' : '';
      return '<button type="button" class="' + mapPinClass(b.id) + '" data-block="' + esc(b.id) + '" style="left:' + b.x + '%;top:' + b.y + '%" aria-label="' + esc(b.title) + '">' +
        '<span class="pin-label' + labelClass + '" aria-hidden="true">' + esc(label) + '</span>' +
      '</button>';
    }).join('');
    var list = ANKER_BLOCKS.map(function (b) {
      return '<button type="button" class="map-chip" data-block="' + esc(b.id) + '">' + esc(b.title) + '</button>';
    }).join('');
    return '<section class="view">' +
      '<h1 class="view-title">Карта ANKER-Zentrum Bamberg</h1>' +
      '<p class="lead">Buchenstraße 5. Нажмите на блок на карте или в списке ниже.</p>' +
      '<p class="hint map-hint">Карту можно увеличить щипком двумя пальцами или кнопками «+» и «−», а двигать — одним пальцем. Кнопка «↺» возвращает полный вид.</p>' +
      '<div class="anker-map" id="anker-map">' +
        '<div class="anker-map-viewport">' + ANKER_MAP_SVG + pins + '</div>' +
        '<div class="anker-map-controls" role="group" aria-label="Масштаб карты">' +
          '<button type="button" class="map-zoom-btn" data-map-zoom="in" aria-label="Увеличить карту">+</button>' +
          '<button type="button" class="map-zoom-btn" data-map-zoom="out" aria-label="Уменьшить карту">−</button>' +
          '<button type="button" class="map-zoom-btn map-zoom-btn--reset" data-map-zoom="reset" aria-label="Сбросить масштаб к полному виду карты">↺</button>' +
        '</div>' +
        '<span class="sr-only" id="map-zoom-status" role="status" aria-live="polite"></span>' +
      '</div>' +
      '<div class="map-chips">' + list + '</div>' +
      '<div id="map-card"></div>' +
      '<div class="note note--warn"><strong>Важно:</strong> куда бы вы ни шли, обязательно берите с собой Ausweis (белый). На официальные места вроде BAMF и Sozialamt берите ещё и паспорт (зелёный).</div>' +
      '<p class="hint">Схема по официальному плану ANKER-Einrichtung Oberfranken (Stand: Januar 2025) и заметкам жителя центра. Часы и правила могут меняться — сверяйтесь со стендами на месте.</p>' +
    '</section>';
  }

  function initMap() {
    var card = document.getElementById('map-card');
    function show(b) {
      document.querySelectorAll('.map-pin,.map-chip').forEach(function (e) {
        e.classList.toggle('on', e.getAttribute('data-block') === b.id);
      });
      card.innerHTML = '<div class="map-card"><h2>' + esc(b.title) + '</h2><div class="map-card-de">' + esc(b.de) + '</div>' +
        b.items.map(function (i) {
          if (i[0].indexOf('Стенд') !== -1) {
            return '<div class="map-hot"><strong>' + esc(i[0]) + '</strong><span>' + esc(i[1]) + '</span></div>';
          }
          return '<strong class="map-item-title">' + esc(i[0]) + '</strong><span class="map-item-text">' + esc(i[1]) + '</span>';
        }).join('') +
        (b.id === 'bus' ? '<div class="scheme-stack">' + schemeMountHtml('bus-923') + schemeMountHtml('bamberg-routes') + '</div>' : '') +
        '</div>';
      hydrateSchemes(card);
    }
    document.querySelectorAll('[data-block]').forEach(function (el) {
      el.addEventListener('click', function () {
        var b = ANKER_BLOCKS.filter(function (x) { return x.id === el.getAttribute('data-block'); })[0];
        if (b) { show(b); card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      });
    });
    var first = ANKER_BLOCKS.filter(function (x) { return x.id === 'E'; })[0];
    if (first) show(first);

    var mapEl = document.getElementById('anker-map');
    var viewport = mapEl ? mapEl.querySelector('.anker-map-viewport') : null;
    var svg = mapEl ? mapEl.querySelector('.anker-map-svg') : null;
    if (!viewport || !svg) return;

    var pinEls = Array.prototype.slice.call(mapEl.querySelectorAll('.map-pin'));
    var zoomInBtn = mapEl.querySelector('[data-map-zoom="in"]');
    var zoomOutBtn = mapEl.querySelector('[data-map-zoom="out"]');
    var resetBtn = mapEl.querySelector('[data-map-zoom="reset"]');
    var zoomStatus = document.getElementById('map-zoom-status');
    var blocksById = {};
    ANKER_BLOCKS.forEach(function (b) { blocksById[b.id] = b; });

    var VIEW_W = 1160, VIEW_H = 1200;
    var MIN_SCALE = 1, MAX_SCALE = 4;
    var scale = 1, ox = 0, oy = 0;
    var activePointers = {};
    var mode = null, pan = null, pinch = null, moved = false, bound = false;
    var suppressClick = false, suppressTimer = null;

    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

    function setStatus() {
      if (zoomStatus) zoomStatus.textContent = 'Масштаб ' + Math.round(scale * 100) + '%';
    }

    /* Меняем только viewBox (видимую область), геометрия SVG не меняется. */
    function apply() {
      scale = clamp(scale, MIN_SCALE, MAX_SCALE);
      var maxOff = 1 - 1 / scale;
      ox = clamp(ox, 0, maxOff);
      oy = clamp(oy, 0, maxOff);
      svg.setAttribute('viewBox',
        (ox * VIEW_W).toFixed(2) + ' ' + (oy * VIEW_H).toFixed(2) + ' ' +
        (VIEW_W / scale).toFixed(2) + ' ' + (VIEW_H / scale).toFixed(2));
      pinEls.forEach(function (pin) {
        var b = blocksById[pin.getAttribute('data-block')];
        if (!b) return;
        pin.style.left = (((b.x / 100) - ox) * scale * 100).toFixed(3) + '%';
        pin.style.top = (((b.y / 100) - oy) * scale * 100).toFixed(3) + '%';
      });
      mapEl.setAttribute('data-zoom', scale.toFixed(2));
      if (zoomInBtn) zoomInBtn.disabled = scale >= MAX_SCALE - 0.001;
      if (zoomOutBtn) zoomOutBtn.disabled = scale <= MIN_SCALE + 0.001;
      if (resetBtn) resetBtn.disabled = scale <= MIN_SCALE + 0.001 && ox <= 0.0001 && oy <= 0.0001;
    }

    function zoomTo(newScale) {
      newScale = clamp(newScale, MIN_SCALE, MAX_SCALE);
      var ax = 0.5, ay = 0.5;
      var wx = ox + ax / scale;
      var wy = oy + ay / scale;
      scale = newScale;
      ox = wx - ax / scale;
      oy = wy - ay / scale;
      apply();
      setStatus();
    }

    function startPan(id) {
      var p = activePointers[id];
      if (!p) return;
      var r = viewport.getBoundingClientRect();
      pan = {
        id: id, startCx: p.cx, startCy: p.cy,
        startOx: ox, startOy: oy,
        width: r.width || 1, height: r.height || 1
      };
      mode = 'pan';
    }

    function startPinch() {
      var ids = Object.keys(activePointers);
      if (ids.length < 2) return;
      var a = activePointers[ids[0]], b = activePointers[ids[1]];
      var r = viewport.getBoundingClientRect();
      var dx = a.cx - b.cx, dy = a.cy - b.cy;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var midX = (((a.cx + b.cx) / 2) - r.left) / (r.width || 1);
      var midY = (((a.cy + b.cy) / 2) - r.top) / (r.height || 1);
      pinch = {
        dist: dist,
        startScale: scale,
        worldX: ox + midX / scale,
        worldY: oy + midY / scale,
        width: r.width || 1,
        height: r.height || 1
      };
      mode = 'pinch';
    }

    function onMove(e) {
      if (!activePointers[e.pointerId]) return;
      activePointers[e.pointerId].cx = e.clientX;
      activePointers[e.pointerId].cy = e.clientY;
      var ids = Object.keys(activePointers);
      if (mode === 'pinch' && pinch && ids.length >= 2) {
        var a = activePointers[ids[0]], b = activePointers[ids[1]];
        var dx = a.cx - b.cx, dy = a.cy - b.cy;
        var dist = Math.sqrt(dx * dx + dy * dy) || 1;
        var midX = (((a.cx + b.cx) / 2) - viewport.getBoundingClientRect().left) / pinch.width;
        var midY = (((a.cy + b.cy) / 2) - viewport.getBoundingClientRect().top) / pinch.height;
        if (Math.abs(dist - pinch.dist) > 6) moved = true;
        var newScale = clamp(pinch.startScale * (dist / pinch.dist), MIN_SCALE, MAX_SCALE);
        scale = newScale;
        ox = pinch.worldX - midX / newScale;
        oy = pinch.worldY - midY / newScale;
        apply();
        if (e.cancelable) e.preventDefault();
      } else if (mode === 'pan' && pan && activePointers[pan.id]) {
        var p = activePointers[pan.id];
        var dxp = p.cx - pan.startCx, dyp = p.cy - pan.startCy;
        if (!moved && (Math.abs(dxp) > 8 || Math.abs(dyp) > 8)) moved = true;
        if (moved) {
          ox = pan.startOx - dxp / pan.width;
          oy = pan.startOy - dyp / pan.height;
          apply();
          if (e.cancelable) e.preventDefault();
        }
      }
    }

    function onUp(e) {
      if (!activePointers[e.pointerId]) return;
      delete activePointers[e.pointerId];
      var ids = Object.keys(activePointers);
      if (!ids.length) {
        if (moved) {
          suppressClick = true;
          if (suppressTimer) window.clearTimeout(suppressTimer);
          suppressTimer = window.setTimeout(function () { suppressClick = false; suppressTimer = null; }, 400);
        }
        moved = false;
        mode = null;
        pan = null;
        pinch = null;
        setStatus();
        unbindWindow();
      } else if (ids.length === 1) {
        startPan(ids[0]);
      } else {
        startPinch();
      }
    }

    function bindWindow() {
      if (bound) return;
      bound = true;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }

    function unbindWindow() {
      if (!bound) return;
      bound = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (suppressTimer) { window.clearTimeout(suppressTimer); suppressTimer = null; }
      suppressClick = false;
      activePointers[e.pointerId] = { cx: e.clientX, cy: e.clientY };
      bindWindow();
      var ids = Object.keys(activePointers);
      if (ids.length === 1) {
        moved = false;
        startPan(ids[0]);
      } else if (ids.length === 2) {
        startPinch();
      }
    }

    function onClickCapture(e) {
      if (!suppressClick) return;
      e.preventDefault();
      e.stopPropagation();
      suppressClick = false;
      if (suppressTimer) { window.clearTimeout(suppressTimer); suppressTimer = null; }
    }

    function preventGesture(e) { e.preventDefault(); }
    function preventTouchMove(e) { if (e.cancelable) e.preventDefault(); }

    viewport.addEventListener('pointerdown', onDown);
    viewport.addEventListener('click', onClickCapture, true);
    viewport.addEventListener('gesturestart', preventGesture);
    viewport.addEventListener('touchmove', preventTouchMove, { passive: false });

    if (zoomInBtn) zoomInBtn.addEventListener('click', function () { zoomTo(scale * 1.5); });
    if (zoomOutBtn) zoomOutBtn.addEventListener('click', function () { zoomTo(scale / 1.5); });
    if (resetBtn) resetBtn.addEventListener('click', function () {
      scale = 1; ox = 0; oy = 0;
      apply();
      setStatus();
    });

    mapCleanup = function () {
      unbindWindow();
      if (suppressTimer) { window.clearTimeout(suppressTimer); suppressTimer = null; }
      viewport.removeEventListener('pointerdown', onDown);
      viewport.removeEventListener('click', onClickCapture, true);
      viewport.removeEventListener('gesturestart', preventGesture);
      viewport.removeEventListener('touchmove', preventTouchMove);
    };

    apply();
    setStatus();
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
      schemeMountHtml('refusal-deadlines') +
      myDatesHtml() +
      '<div class="note note--info"><strong>Как считаем.</strong> День вручения не считается, отсчёт идёт со следующего дня. Срок в неделях заканчивается в тот же день недели, срок в месяцах — в то же число следующего месяца (если такого числа нет — в последний день месяца). Если последний день выпадает на субботу, воскресенье или праздник, срок обычно переносится на следующий рабочий день. Общегерманские праздники учитываются всегда, праздники земли — если она выбрана.</div>' +
      '<p class="hint">Введённая дата, тип срока и земля сохраняются только в этом браузере и никуда не отправляются.</p>' +
      disclaimerHtml() +
    '</section>';
  }

  /* ---------- Экраны поиска и нормы ---------- */

  function topicChipsHtml() {
    return '<div class="topic-chips">' + RU_TOPICS.map(function (t) {
      return '<button type="button" class="topic-chip" data-topic="' + esc(t.key) + '">' + esc(t.key) + '</button>';
    }).join('') + '</div>';
  }

  function renderSearch() {
    var open = !!lastSearchQuery;
    return '<section class="view">' +
      '<h1 class="view-title">Поиск по законам</h1>' +
      '<p class="lead">Немецкое слово, номер параграфа или тема по-русски. Поиск работает офлайн.</p>' +
      '<form id="search-form" class="search-row" role="search">' +
        '<div class="searchbox' + (open ? ' is-open' : '') + '" id="search-box">' +
          '<button type="button" class="searchbox-toggle" id="search-toggle" aria-label="' + esc(UI.searchOpen) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m15.7 15.7 4.6 4.6"/></svg>' +
          '</button>' +
          '<input id="search-input" class="searchbox-input" type="search" placeholder="Ablehnung, § 61 AsylG, отказ" aria-label="Поиск по законам" value="' + esc(lastSearchQuery) + '" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
          '<button type="button" class="searchbox-cancel" id="search-cancel" aria-label="' + esc(UI.searchClose) + '">×</button>' +
        '</div>' +
      '</form>' +
      '<div id="search-status" class="search-status" role="status" aria-live="polite"></div>' +
      '<div id="search-personal" class="personal-results"></div>' +
      '<div id="search-hint"></div>' +
      '<div id="search-results" class="search-results"></div>' +
      '<div id="search-more" class="search-more"></div>' +
      '<div class="note note--info">Тексты законов — официальные, на немецком языке. База от 15.12.2026, акты ЕС — редакция от 22.05.2024. Это не юридическая консультация.</div>' +
    '</section>';
  }

  function normalizeSearchText(s) {
    return String(s || '').toLocaleLowerCase('ru').replace(/ё/g, 'е');
  }

  function personalMatches(q) {
    var tokens = normalizeSearchText(q).split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    function hit(text) {
      var hay = normalizeSearchText(text);
      for (var i = 0; i < tokens.length; i++) {
        if (hay.indexOf(tokens[i]) < 0) return false;
      }
      return true;
    }
    var out = [];
    loadDeadlines().forEach(function (item) {
      var info = deadlineInfo(item);
      if (!info) return;
      if (hit(info.title + ' ' + (item.title || '') + ' ' + (item.note || ''))) {
        out.push({ kind: UI.personalDeadline, title: info.title, note: item.note || '', href: '#/calc' });
      }
    });
    loadFavorites().forEach(function (f) {
      var title = '', href = '#/favorites';
      if (f.kind === 'situation') {
        var sit = situationsById[f.id];
        title = sit ? sit.title : (f.title || '');
        href = sit ? '#/s/' + encodeURIComponent(sit.id) : '#/favorites';
      } else {
        if (lawsDb && lawsDb.norms) {
          var idx = findNormIndexByKey(f.key);
          if (idx >= 0) {
            var n = lawsDb.norms[idx];
            var law = lawsDb.laws[n[0]];
            title = (law ? law[0] + ' ' : '') + n[1] + (n[2] ? ' ' + n[2] : '');
            href = '#/n/' + idx;
          }
        }
        if (!title) title = ((f.law ? f.law + ' ' : '') + (f.enbez || '') + ' ' + (f.title || '')).trim() || 'Параграф';
      }
      if (hit(title + ' ' + (f.summary || '') + ' ' + (f.note || ''))) {
        out.push({ kind: UI.personalFavorite, title: title, note: f.note || '', href: href });
      }
    });
    return out;
  }

  function personalResultsHtml(q) {
    var list = personalMatches(q);
    if (!list.length) return '';
    return '<h2 class="personal-head">' + esc(UI.personalResults) + '</h2>' + list.map(function (r) {
      return '<a class="personal-result" href="' + r.href + '">' +
        '<span class="personal-kind">' + esc(r.kind) + '</span>' +
        '<span class="personal-title">' + esc(r.title) + '</span>' +
        (r.note ? '<span class="personal-note">' + noteIconSvg() + '<span>' + esc(r.note) + '</span></span>' : '') +
      '</a>';
    }).join('');
  }

  function normCopyText(index) {
    var n = lawsDb.norms[index];
    var law = lawsDb.laws[n[0]];
    return law[0] + ' ' + n[1] + (n[2] ? ' ' + n[2] : '') + '\n\n' + n[3] + (n[4] ? '\n\nИсточник: ' + n[4] : '');
  }

  function renderNorm(index) {
    var n = lawsDb.norms[index];
    var law = lawsDb.laws[n[0]];
    var h = '<article class="view norm">';
    h += '<div class="norm-head">';
    h += '<div class="norm-head-text">';
    h += '<p class="norm-law">' + esc(law[0]) + ' · ' + esc(law[1]) + '</p>';
    h += '<h1 class="view-title">' + esc(n[1]) + (n[2] ? ' ' + esc(n[2]) : '') + '</h1>';
    h += '</div>';
    h += favButtonHtml(isFavorite('norm', normStableKey(n)), 'data-fav-kind="norm" data-fav-index="' + index + '"');
    h += '</div>';
    h += '<p id="fav-status" class="fav-status" role="status" aria-live="polite"></p>';
    var sum = summaryOf(index);
    if (sum) {
      h += '<div class="norm-summary"><strong>Кратко по-русски</strong> <span class="norm-summary-note">(не официальный перевод)</span><p>' + esc(sum) + '</p></div>';
    }
    h += '<div class="norm-text">' + esc(n[3]) + '</div>';
    h += '<div class="norm-actions">';
    h += '<button type="button" class="btn btn--primary" id="copy-norm">Скопировать параграф</button>';
    h += '</div>';
    if (n[4]) {
      h += '<a class="btn btn--ghost norm-source" href="' + esc(n[4]) + '" target="_blank" rel="noopener noreferrer">Официальный источник ↗</a>';
      h += '<p class="hint">Ссылка откроется только при подключении к интернету.</p>';
    }
    h += '<div class="note note--info">Текст закона на немецком языке. Это не юридическая консультация — проверяйте актуальную редакцию на официальном сайте.</div>';
    h += '</article>';
    return h;
  }

  function initNorm(index) {
    var btn = document.getElementById('copy-norm');
    if (!btn) return;
    btn.addEventListener('click', function () {
      copyText(normCopyText(index), btn);
    });
  }

  function initSearch() {
    var form = document.getElementById('search-form');
    var input = document.getElementById('search-input');
    var status = document.getElementById('search-status');
    var resultsBox = document.getElementById('search-results');
    var hintBox = document.getElementById('search-hint');
    var moreBox = document.getElementById('search-more');
    var box = document.getElementById('search-box');
    var toggleBtn = document.getElementById('search-toggle');
    var cancelBtn = document.getElementById('search-cancel');
    var personalBox = document.getElementById('search-personal');
    if (!form || !input) return;

    function setStatus(text) { if (status) status.textContent = text || ''; }

    function openBox(focus) {
      if (!box) return;
      box.classList.add('is-open');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
      if (focus) {
        window.setTimeout(function () {
          try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
        }, prefersReducedMotion() ? 0 : 80);
      }
    }

    function closeBox() {
      if (box) box.classList.remove('is-open');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
      input.value = '';
      lastSearchQuery = '';
      if (searchDebounceTimer) { clearTimeout(searchDebounceTimer); searchDebounceTimer = null; }
      doSearch();
      if (toggleBtn) toggleBtn.focus();
    }

    function renderResults() {
      if (!searchResults.length) {
        var hasPersonal = !!(personalBox && personalBox.children.length);
        resultsBox.innerHTML = '<div class="note note--info">' + esc(hasPersonal ? UI.noLawResults : 'Ничего не найдено. Попробуйте другое слово, номер параграфа или тему из списка.') + '</div>';
        moreBox.innerHTML = '';
        setStatus('');
        return;
      }
      var total = searchResults.length;
      setStatus('Найдено: ' + total + (total > searchShown ? ', показаны первые ' + searchShown : ''));
      var html = '';
      for (var i = 0; i < searchShown && i < total; i++) {
        var r = searchResults[i];
        var norm = lawsDb.norms[r.index];
        var law = lawsDb.laws[norm[0]];
        var titleHtml = norm[2] ? highlightText(norm[2], searchRegexes) : '';
        html += '<a class="law-result" href="#/n/' + r.index + '">' +
          '<span class="law-result-head">' +
            '<span class="law-abbr">' + esc(law[0]) + '</span>' +
            '<span class="law-enbez">' + esc(norm[1]) + '</span>' +
            (titleHtml ? '<span class="law-title">' + titleHtml + '</span>' : '') +
          '</span>' +
          (summaryOf(r.index) ? '<span class="law-summary">' + esc(summaryOf(r.index)) + '</span>' : '') +
          '<span class="law-snippet">' + makeSnippet(norm[3], searchRegexes, r.exact) + '</span>' +
          (r.exact ? '<span class="law-exact">точное совпадение</span>' : '') +
        '</a>';
      }
      resultsBox.innerHTML = html;
      if (total > searchShown) {
        moreBox.innerHTML = '<button type="button" class="btn btn--ghost" id="search-more-btn">Показать ещё (' + (total - searchShown) + ')</button>';
      } else {
        moreBox.innerHTML = '';
      }
    }

    function renderHint(unknown) {
      if (!unknown || !unknown.length) {
        hintBox.innerHTML = '';
        return;
      }
      hintBox.innerHTML = '<div class="note note--warn"><strong>Не знаю такое русское слово' + (unknown.length > 1 ? 'а' : '') + '.</strong> ' +
        'Попробуйте немецкое слово или тему из списка: ' + esc(unknown.join(', ')) + '</div>' +
        '<p class="hint">Темы:</p>' + topicChipsHtml();
    }

    function renderTopics() {
      hintBox.innerHTML = '<p class="hint">Можно искать по-немецки или выбрать тему:</p>' + topicChipsHtml();
    }

    function doSearch() {
      var q = input.value.trim();
      lastSearchQuery = q;
      if (personalBox) personalBox.innerHTML = personalResultsHtml(q);
      if (!searchIndex) return;
      if (!q) {
        searchResults = [];
        searchShown = 0;
        searchRegexes = [];
        resultsBox.innerHTML = '';
        moreBox.innerHTML = '';
        setStatus('');
        renderTopics();
        return;
      }
      var res = runSearch(q);
      searchResults = res.results;
      searchShown = Math.min(SEARCH_PAGE, searchResults.length);
      searchRegexes = res.regexes;
      if (res.unknown.length) renderHint(res.unknown);
      else hintBox.innerHTML = '';
      renderResults();
    }

    function scheduleSearch() {
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(doSearch, 250);
    }

    if (toggleBtn) toggleBtn.addEventListener('click', function () {
      if (box && box.classList.contains('is-open')) {
        try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
        return;
      }
      openBox(true);
    });
    if (box) box.addEventListener('click', function (e) {
      if (e.target === box && !box.classList.contains('is-open')) openBox(true);
    });
    if (cancelBtn) cancelBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      closeBox();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        closeBox();
      }
    });
    input.addEventListener('input', scheduleSearch);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (box && !box.classList.contains('is-open')) openBox(true);
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      doSearch();
    });
    hintBox.addEventListener('click', function (e) {
      var chip = e.target && e.target.closest ? e.target.closest('[data-topic]') : null;
      if (!chip) return;
      input.value = chip.getAttribute('data-topic') || '';
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      doSearch();
      input.focus();
    });
    moreBox.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('#search-more-btn') : null;
      if (!btn) return;
      searchShown += SEARCH_PAGE;
      renderResults();
    });

    function startLoad() {
      setStatus('Загружаю базу законов…');
      ensureLaws().then(function (laws) {
        if (currentRoute && currentRoute.name === 'search') {
          setStatus('Готовлю поиск…');
        }
        return buildSearchIndex(laws);
      }).then(function () {
        if (currentRoute && currentRoute.name === 'search') {
          setStatus('');
          if (input.value.trim()) doSearch();
          else renderTopics();
        }
      }).catch(function () {
        if (currentRoute && currentRoute.name === 'search') {
          setStatus('');
          hintBox.innerHTML = '';
          if (personalBox) personalBox.innerHTML = personalResultsHtml(input.value.trim());
          resultsBox.innerHTML = '<div class="note note--danger">Не удалось загрузить базу законов. Проверьте подключение к интернету и попробуйте ещё раз.</div>';
          moreBox.innerHTML = '<button type="button" class="btn btn--ghost" id="search-retry">Повторить</button>';
          var retry = document.getElementById('search-retry');
          if (retry) retry.addEventListener('click', function () {
            resultsBox.innerHTML = '';
            moreBox.innerHTML = '';
            startLoad();
          });
        }
      });
    }

    if (searchIndex) {
      if (input.value.trim()) doSearch();
      else renderTopics();
    } else {
      startLoad();
    }
    if (box && box.classList.contains('is-open')) {
      openBox(true);
    }
  }

  function renderAbout() {
    var v = DATA.version || '1.1.0';
    function li(items) {
      return '<ul class="plain-list">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>';
    }
    return '<section class="view">' +
      '<h1 class="view-title">О приложении</h1>' +
      '<p class="lead">Прототип путеводителя по законам Германии для людей, которые проходят процедуру Asyl. Версия ' + esc(v) + '.</p>' +
      '<p class="about-meta">Разработчик: Михаил Ермаков</p>' +

      section('Приватность', li([
        'Нет регистрации, аккаунтов, рекламы и аналитики.',
        'Приложение не отправляет данные на сервер: все файлы и тексты уже лежат в телефоне.',
        'Введённая в калькуляторе дата, тип срока и земля сохраняются только в памяти этого браузера (localStorage) — чтобы не вводить их заново. Их можно удалить кнопкой ниже.',
        'Избранное и сроки хранятся только на устройстве (в этом браузере) и никуда не отправляются.',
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
        'Приложение само не присылает push-уведомлений и не следит за датами. Напоминания о сохранённых сроках можно добавить в календарь телефона кнопкой «В календарь» — их пришлёт календарь.',
        'Нет фонового обновления: новые версии подтягиваются, только когда вы открываете приложение с интернетом.',
        'Нет синхронизации между устройствами и резервной копии. Если удалить значок с экрана «Домой» или очистить данные Safari, сохранённые избранное, сроки и настройки калькулятора исчезнут.',
        'Калькулятор не заменяет проверку письма и консультацию: он не знает, что написано в вашем Rechtsbehelfsbelehrung.'
      ])) +

      disclaimerHtml() +
      '<p class="hint center">Прототип · Без регистрации · Без отправки данных на сервер</p>' +
    '</section>';
  }

  /* ---------- 1.0.0: Настройки ---------- */

  function renderSettings() {
    function seg(attr, value, label) {
      var on = (attr === 'data-setting-theme' ? settings.theme : settings.textSize) === value;
      return '<button type="button" class="seg-btn" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" ' + attr + '="' + value + '">' + esc(label) + '</button>';
    }
    return '<section class="view">' +
      '<h1 class="view-title">Настройки</h1>' +
      '<p class="lead">Тема и размер текста применяются сразу на всех экранах и сохраняются только на этом устройстве.</p>' +
      '<div class="settings-group" role="radiogroup" aria-labelledby="settings-theme-title">' +
        '<h2 class="settings-title" id="settings-theme-title">Тема</h2>' +
        '<div class="seg-group">' +
          seg('data-setting-theme', 'auto', 'Как в системе') +
          seg('data-setting-theme', 'light', 'Светлая') +
          seg('data-setting-theme', 'dark', 'Тёмная') +
        '</div>' +
        '<p class="hint">«Как в системе» следует настройке телефона. Светлую или тёмную тему можно выбрать вручную.</p>' +
      '</div>' +
      '<div class="settings-group" role="radiogroup" aria-labelledby="settings-size-title">' +
        '<h2 class="settings-title" id="settings-size-title">Размер текста</h2>' +
        '<div class="seg-group">' +
          seg('data-setting-size', 'normal', 'Обычный') +
          seg('data-setting-size', 'large', 'Крупный') +
        '</div>' +
        '<p class="hint">Крупный шрифт увеличивает текст на всех экранах, включая мастер, карту и этот экран.</p>' +
      '</div>' +
      '<p id="settings-status" class="settings-status" role="status" aria-live="polite"></p>' +
    '</section>';
  }

  function initSettingsScreen() {
    function press(btn) {
      btn.classList.add('is-press');
      window.setTimeout(function () { btn.classList.remove('is-press'); }, prefersReducedMotion() ? 0 : 120);
    }
    document.querySelectorAll('[data-setting-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        press(btn);
        updateSetting('theme', btn.getAttribute('data-setting-theme'));
      });
    });
    document.querySelectorAll('[data-setting-size]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        press(btn);
        updateSetting('textSize', btn.getAttribute('data-setting-size'));
      });
    });
    syncSettingsUi();
  }

  /* ---------- 1.0.0: Контакты и адреса ANKER ---------- */

  function findAnkerItem(blockId, prefix) {
    for (var i = 0; i < ANKER_BLOCKS.length; i++) {
      var b = ANKER_BLOCKS[i];
      if (b.id !== blockId) continue;
      for (var j = 0; j < b.items.length; j++) {
        var it = b.items[j];
        if (it[0] === prefix || it[0].indexOf(prefix) === 0) return { block: b, item: it };
      }
    }
    return null;
  }

  function contactItemHtml(item) {
    return '<div class="contact-item"><strong>' + esc(item[0]) + '</strong><span>' + esc(item[1]) + '</span></div>';
  }

  function contactBlockCardHtml(b) {
    var items = b.items || [];
    var visible = items.slice(0, 2).map(contactItemHtml).join('');
    var rest = items.slice(2).map(contactItemHtml).join('');
    return '<div class="contact-block-card">' +
      '<h3>' + esc(b.title) + '</h3>' +
      '<p class="contact-block-de">' + esc(b.de) + '</p>' +
      visible +
      (rest ? foldHtml(rest) : '') +
    '</div>';
  }

  function renderContacts() {
    var exactSpecs = [
      { block: 'A', title: 'Hausmeister' },
      { block: 'A', title: 'Стенд с письмами' },
      { block: 'G', title: 'Poststelle' },
      { block: 'G', title: 'Materialausgabe' },
      { block: 'H', title: 'Kantine' }
    ];
    var exactCards = exactSpecs.map(function (spec) {
      var found = findAnkerItem(spec.block, spec.title);
      if (!found) return '';
      return '<li class="contact-card contact-card--exact">' +
        '<div class="contact-card-head">' +
          '<h3 class="contact-card-title">' + esc(found.item[0]) + '</h3>' +
          '<span class="contact-block-tag">' + esc(found.block.title) + '</span>' +
        '</div>' +
        '<span class="contact-card-text">' + esc(found.item[1]) + '</span>' +
      '</li>';
    }).join('');

    var blockCards = ANKER_BLOCKS.filter(function (b) {
      return b.id !== 'bus' && b.id !== 'wlan';
    }).map(contactBlockCardHtml).join('');

    var bus = null;
    for (var i = 0; i < ANKER_BLOCKS.length; i++) {
      if (ANKER_BLOCKS[i].id === 'bus') { bus = ANKER_BLOCKS[i]; break; }
    }
    var busHtml = bus ? contactBlockCardHtml(bus) : '';

    return '<section class="view">' +
      '<h1 class="view-title">Контакты и адреса</h1>' +
      '<p class="lead">ANKER-Zentrum Bamberg, Buchenstraße 5. Только ведомства и службы центра — без личных контактов людей.</p>' +

      '<div class="contact-general">' +
        '<strong>График примерный, проверяйте самостоятельно.</strong>' +
        'Обычно ведомства и службы работают пн–пт с 9:00 до 12:00 и с 13:00 до 16:00. Точные часы блоков ANKER ниже взяты из карточек блоков на карте.' +
      '</div>' +

      '<h2 class="contact-section-title">Точные часы в ANKER</h2>' +
      '<p class="hint">Эти часы взяты из карточек блоков на карте. Общий примерный график к ним не применяется.</p>' +
      '<ul class="contact-list">' + exactCards + '</ul>' +
      '<p class="contact-disclaimer">Точные часы могут меняться — сверяйтесь со стендами на месте. Если сомневаетесь, уточняйте в блоке или в Beratung.</p>' +
      '<div class="contact-map-link"><a class="btn btn--ghost" href="#/map">Открыть карту ANKER</a></div>' +

      '<h2 class="contact-section-title">Службы ANKER по блокам</h2>' +
      '<div class="contact-list">' + blockCards + '</div>' +

      '<h2 class="contact-section-title">Блок E: Busticket и Bezahlkarte</h2>' +
      '<p class="hint">По опыту жителей блока E. Это не официальный порядок — спрашивай на месте.</p>' +
      '<div class="scheme-stack">' + schemeMountHtml('busticket') + schemeMountHtml('bezahlkarte') + '</div>' +

      '<h2 class="contact-section-title">Остановка и транспорт</h2>' +
      '<div class="contact-list">' + busHtml + '</div>' +
      '<div class="scheme-stack">' + schemeMountHtml('bus-923') + schemeMountHtml('bamberg-routes') + '</div>' +
      '<p class="hint">Личные контакты сотрудников здесь не публикуются.</p>' +
    '</section>';
  }

  /* ---------- Ещё: поделиться и QR ---------- */

  function renderMore() {
    var v = DATA.version || '1.1.0';
    var favCount = loadFavorites().length;
    var waHref = WHATSAPP_CHANNEL_URL || '#';
    var waAttrs = WHATSAPP_CHANNEL_URL ? ' target="_blank" rel="noopener noreferrer"' : ' aria-disabled="true"';
    return '<section class="view more-view">' +
      '<h1 class="view-title">Ещё</h1>' +
      '<div class="more-list">' +
        '<a class="more-card" href="#/favorites">' +
          '<span class="more-icon" aria-hidden="true">' +
            STAR_SVG +
          '</span>' +
          '<span class="more-card-title">Избранное' + (favCount ? ' <span class="more-count">' + favCount + '</span>' : '') + '</span>' +
          '<span class="more-chev" aria-hidden="true">›</span>' +
        '</a>' +
        '<a class="more-card" href="#/about">' +
          '<span class="more-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><circle cx="12" cy="12" r="8.7"/><path d="M12 11v5.3"/><circle cx="12" cy="7.7" r="0.9" fill="currentColor" stroke="none"/></svg>' +
          '</span>' +
          '<span class="more-card-title">О приложении и приватности</span>' +
          '<span class="more-chev" aria-hidden="true">›</span>' +
        '</a>' +
        '<a class="more-card" href="#/contacts">' +
          '<span class="more-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4 20h16M6 20V8.6L12 4l6 4.6V20"/><path d="M9.6 20v-5h4.8v5"/></svg>' +
          '</span>' +
          '<span class="more-card-title">Контакты и адреса</span>' +
          '<span class="more-chev" aria-hidden="true">›</span>' +
        '</a>' +
        '<a class="more-card" id="whatsapp-channel" href="' + esc(waHref) + '"' + waAttrs + '>' +
          '<span class="more-icon" aria-hidden="true">' +
            WHATSAPP_SVG +
          '</span>' +
          '<span class="more-card-body">' +
            '<span class="more-card-title">Канал приложения в WhatsApp</span>' +
            '<span class="more-card-sub">Новости и новые версии</span>' +
          '</span>' +
          '<span class="more-chev" aria-hidden="true">›</span>' +
        '</a>' +
        '<a class="more-card" href="#/settings">' +
          '<span class="more-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4 7h9.5M18.5 7H20M4 17h1.5M10.5 17H20"/><circle cx="16" cy="7" r="2.3"/><circle cx="8" cy="17" r="2.3"/></svg>' +
          '</span>' +
          '<span class="more-card-title">Настройки: тема и размер текста</span>' +
          '<span class="more-chev" aria-hidden="true">›</span>' +
        '</a>' +
        '<button type="button" class="more-card" id="share-app">' +
          '<span class="more-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><circle cx="6" cy="12" r="2.4"/><circle cx="17.5" cy="5.5" r="2.4"/><circle cx="17.5" cy="18.5" r="2.4"/><path d="m8.2 10.8 7.1-4.1M8.2 13.2l7.1 4.1"/></svg>' +
          '</span>' +
          '<span class="more-card-title">Поделиться приложением</span>' +
          '<span class="more-chev" aria-hidden="true">›</span>' +
        '</button>' +
      '</div>' +
      '<p id="share-status" class="more-status" role="status" aria-live="polite"></p>' +
      '<section class="qr-card" aria-label="QR-код приложения">' +
        '<div class="qr-frame"><img src="qr.svg" width="296" height="296" alt="QR-код для открытия путеводителя"></div>' +
        '<p class="qr-caption">Наведите камеру, чтобы открыть путеводитель</p>' +
        '<a class="qr-link" href="' + APP_URL + '" target="_blank" rel="noopener noreferrer">' + APP_URL + '</a>' +
      '</section>' +
      '<p class="more-version">Версия ' + esc(v) + '</p>' +
    '</section>';
  }

  function setShareStatus(status, text, isError) {
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('is-error', !!isError);
  }

  function copyPlain(text, done) {
    function fallback() {
      var ok = false;
      var ta = null;
      try {
        ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
      done(ok);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else {
      fallback();
    }
  }

  function initMore() {
    var btn = document.getElementById('share-app');
    var status = document.getElementById('share-status');
    var wa = document.getElementById('whatsapp-channel');
    if (wa) {
      wa.addEventListener('click', function (e) {
        if (!WHATSAPP_CHANNEL_URL) {
          e.preventDefault();
          setShareStatus(status, 'Ссылка на канал скоро появится', false);
        }
      });
    }
    if (!btn) return;
    btn.addEventListener('click', function () {
      function copyLink() {
        copyPlain(APP_URL, function (ok) {
          setShareStatus(status, ok ? 'Ссылка скопирована' : 'Не удалось скопировать. Скопируйте ссылку ниже.', !ok);
        });
      }
      if (navigator.share) {
        try {
          var sharing = navigator.share({
            title: 'Путеводитель по Asyl',
            text: 'Путеводитель по законам Германии для Asyl',
            url: APP_URL
          });
          if (sharing && sharing.then) {
            sharing.then(function () {
              setShareStatus(status, 'Готово', false);
            }, function (err) {
              if (err && err.name === 'AbortError') {
                setShareStatus(status, '', false);
                return;
              }
              copyLink();
            });
          }
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          copyLink();
        }
      } else {
        copyLink();
      }
    });
  }

  /* ---------- Роутер ---------- */

  function decodeHashPart(s) {
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }

  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var q = '';
    var qi = h.indexOf('?');
    if (qi >= 0) {
      var qs = h.slice(qi + 1);
      h = h.slice(0, qi);
      qs.split('&').forEach(function (part) {
        var kv = part.split('=');
        if (kv[0] === 'q') q = decodeHashPart((kv[1] || '').replace(/\+/g, ' '));
      });
    }
    var parts = h.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home' };
    if (parts[0] === 's' && parts[1]) return { name: 'situation', id: decodeURIComponent(parts[1]) };
    if (parts[0] === 'search') return { name: 'search', q: q };
    if (parts[0] === 'n' && parts[1]) return { name: 'norm', index: parseInt(parts[1], 10) };
    if (parts[0] === 'calc') return { name: 'calc' };
    if (parts[0] === 'map') return { name: 'map' };
    if (parts[0] === 'more') return { name: 'more' };
    if (parts[0] === 'favorites') return { name: 'favorites' };
    if (parts[0] === 'about') return { name: 'about' };
    if (parts[0] === 'contacts') return { name: 'contacts' };
    if (parts[0] === 'settings') return { name: 'settings' };
    if (parts[0] === 'wizard') {
      if (parts[1] === 'letter') return { name: 'wizard', step: 'letter' };
      if (parts[1] === 'refusal') return { name: 'wizard', step: 'refusal', date: parts[2] ? decodeHashPart(parts[2]) : '' };
      if (parts[1] === 'r' && parts[2]) return { name: 'wizard', result: decodeHashPart(parts[2]), date: '' };
      return { name: 'wizard', step: 'start' };
    }
    return { name: 'home' };
  }

  function navSectionFor(route) {
    if (route.name === 'home' || route.name === 'situation' || route.name === 'wizard') return 'home';
    if (route.name === 'search' || route.name === 'norm') return 'search';
    if (route.name === 'map') return 'map';
    if (route.name === 'calc') return 'calc';
    if (route.name === 'more' || route.name === 'favorites' || route.name === 'about' || route.name === 'contacts' || route.name === 'settings') return 'more';
    return 'home';
  }

  function updateBottomNav(route) {
    var active = navSectionFor(route);
    bottomNavItems.forEach(function (item) {
      if (item.getAttribute('data-nav') === active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }

  var currentRoute = null;
  var previousRoute = null;
  var lastRenderedHash = null;

  function setBack(visible) {
    backLink.classList.toggle('is-hidden', !visible);
    backLink.setAttribute('aria-hidden', visible ? 'false' : 'true');
    if (visible) backLink.removeAttribute('tabindex');
    else backLink.setAttribute('tabindex', '-1');
  }

  function render() {
    var route = parseHash();
    if (mapCleanup) {
      try { mapCleanup(); } catch (e) { /* ignore */ }
      mapCleanup = null;
    }
    if (location.hash !== lastRenderedHash) {
      previousRoute = currentRoute;
      lastRenderedHash = location.hash;
    }
    currentRoute = route;
    backLink.href = '#/';
    setTopActions('');

    if (route.name === 'situation') {
      var s = situationsById[route.id];
      if (!s) { location.replace('#/'); return; }
      app.innerHTML = renderSituation(s);
      setTopActions(favButtonHtml(isFavorite('situation', s.id), 'data-fav-kind="situation" data-fav-id="' + esc(s.id) + '"'));
      topTitle.textContent = s.title;
      setBack(true);
      document.title = s.title + ' — Путеводитель по Asyl';
      afterSituationRender();
    } else if (route.name === 'wizard') {
      app.innerHTML = renderWizard(route);
      topTitle.textContent = route.result ? 'Результат мастера' : 'Что случилось?';
      setBack(true);
      document.title = (route.result ? 'Результат мастера' : 'Что случилось?') + ' — Путеводитель по Asyl';
      initWizard();
    } else if (route.name === 'search') {
      if (route.q) lastSearchQuery = route.q;
      app.innerHTML = renderSearch();
      topTitle.textContent = 'Поиск по законам';
      setBack(true);
      document.title = 'Поиск по законам — Путеводитель по Asyl';
      initSearch();
    } else if (route.name === 'norm') {
      var norm = lawsDb && lawsDb.norms ? lawsDb.norms[route.index] : null;
      if (!norm) { location.replace('#/search'); return; }
      var normLaw = lawsDb.laws[norm[0]];
      app.innerHTML = renderNorm(route.index);
      topTitle.textContent = normLaw[0] + ' ' + norm[1];
      setBack(true);
      backLink.href = '#/search';
      document.title = normLaw[0] + ' ' + norm[1] + ' — Путеводитель по Asyl';
      initNorm(route.index);
    } else if (route.name === 'map') {
      app.innerHTML = renderMap();
      topTitle.textContent = 'Карта центра';
      setBack(true);
      document.title = 'Карта ANKER-Zentrum Bamberg — Путеводитель по Asyl';
      initMap();
    } else if (route.name === 'calc') {
      app.innerHTML = renderCalc();
      topTitle.textContent = 'Сроки';
      setBack(true);
      document.title = 'Калькулятор сроков — Путеводитель по Asyl';
      initCalc();
    } else if (route.name === 'more') {
      app.innerHTML = renderMore();
      topTitle.textContent = 'Ещё';
      setBack(true);
      document.title = 'Ещё — Путеводитель по Asyl';
      initMore();
    } else if (route.name === 'favorites') {
      app.innerHTML = renderFavorites();
      topTitle.textContent = 'Избранное';
      setBack(true);
      backLink.href = '#/more';
      document.title = 'Избранное — Путеводитель по Asyl';
      initFavorites();
    } else if (route.name === 'about') {
      app.innerHTML = renderAbout();
      topTitle.textContent = 'О приложении';
      setBack(true);
      document.title = 'О приложении — Путеводитель по Asyl';
      initAbout();
    } else if (route.name === 'contacts') {
      app.innerHTML = renderContacts();
      topTitle.textContent = 'Контакты и адреса';
      setBack(true);
      backLink.href = '#/more';
      document.title = 'Контакты и адреса — Путеводитель по Asyl';
    } else if (route.name === 'settings') {
      app.innerHTML = renderSettings();
      topTitle.textContent = 'Настройки';
      setBack(true);
      backLink.href = '#/more';
      document.title = 'Настройки — Путеводитель по Asyl';
      initSettingsScreen();
    } else {
      app.innerHTML = renderHome();
      topTitle.textContent = 'Путеводитель';
      setBack(false);
      document.title = 'Путеводитель по Asyl';
      initHomeTiles();
    }

    hydrateSchemes(app);
    fitTopTitle();
    updateBottomNav(route);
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
    var favBtn = e.target && e.target.closest ? e.target.closest('[data-fav-kind]') : null;
    if (favBtn) {
      toggleFavoriteFromButton(favBtn);
      return;
    }
    var btn = e.target && e.target.closest ? e.target.closest('.copy-btn') : null;
    if (!btn) return;
    copyText(btn.getAttribute('data-copy') || '', btn);
  });

  if (topActions) {
    topActions.addEventListener('click', function (e) {
      var favBtn = e.target && e.target.closest ? e.target.closest('[data-fav-kind]') : null;
      if (favBtn) toggleFavoriteFromButton(favBtn);
    });
  }

  function afterSituationRender() { /* задел для будущих улучшений */ }

  /* ---------- Калькулятор ---------- */

  function initCalc() {
    var form = document.getElementById('calc-form');
    var dateInput = document.getElementById('calc-date');
    var typeSelect = document.getElementById('calc-type');
    var stateSelect = document.getElementById('calc-state');
    var clearBtn = document.getElementById('calc-clear');
    var resultBox = document.getElementById('calc-result');
    var schemeMount = document.querySelector('[data-scheme="refusal-deadlines"]');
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

    function refreshScheme() {
      var sch = schemeById('refusal-deadlines');
      if (schemeMount && sch) {
        fillSchemeMount(schemeMount, sch, {
          date: dateInput.value,
          stateId: stateSelect.value || null
        });
      }
    }

    function update() {
      refreshScheme();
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
        update();
      });
    });

    clearBtn.addEventListener('click', function () {
      dateInput.value = '';
      typeSelect.selectedIndex = 0;
      stateSelect.selectedIndex = 0;
      clearState();
      resultBox.innerHTML = '';
      refreshScheme();
    });

    initMyDates();
  }

  /* ---------- О приложении ---------- */

  function initAbout() {
    var btn = document.getElementById('clear-data');
    var status = document.getElementById('clear-status');
    if (!btn) return;
    btn.addEventListener('click', function () {
      clearState();
      try {
        localStorage.removeItem(FAVORITES_KEY);
        localStorage.removeItem(DEADLINES_KEY);
      } catch (e) { /* ignore */ }
      btn.textContent = 'Сохранённые данные удалены';
      btn.disabled = true;
      if (status) status.textContent = 'Избранное, сроки и данные калькулятора удалены с этого устройства.';
    });
  }

  /* ---------- Интернет / офлайн ---------- */

  var offlineState = null;
  var offlineTimer = null;

  function morphBannerText(text, morph) {
    var el = document.getElementById('offline-banner-text') || offlineBanner;
    if (!el) return;
    if (!morph || prefersReducedMotion()) {
      el.textContent = text;
      el.classList.remove('is-in');
      return;
    }
    var chars = Array.prototype.slice.call(text);
    el.innerHTML = chars.map(function (ch, i) {
      return '<span class="ob-ch" style="--c:' + i + '">' + (ch === ' ' ? '&nbsp;' : esc(ch)) + '</span>';
    }).join('');
    el.classList.remove('is-in');
    void el.offsetWidth;
    el.classList.add('is-in');
  }

  function updateOnline() {
    if (!offlineBanner) return;
    var offline = navigator.onLine === false;
    if (offlineTimer) { clearTimeout(offlineTimer); offlineTimer = null; }
    if (offline === offlineState) return;
    var first = offlineState === null;
    offlineState = offline;
    if (offline) {
      offlineBanner.hidden = false;
      offlineBanner.classList.remove('is-on');
      offlineBanner.classList.add('is-off');
      if (first) morphBannerText(UI.offline, false);
      else morphBannerText(UI.offline, true);
    } else if (!offlineBanner.hidden) {
      offlineBanner.classList.remove('is-off');
      offlineBanner.classList.add('is-on');
      morphBannerText(UI.online, true);
      offlineTimer = window.setTimeout(function () {
        offlineTimer = null;
        if (navigator.onLine !== false) offlineBanner.hidden = true;
      }, prefersReducedMotion() ? 0 : 1400);
    } else {
      offlineBanner.classList.remove('is-on');
      offlineBanner.classList.add('is-off');
    }
  }
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  updateOnline();

  app.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var hide = t.closest('[data-nearest-hide]');
    if (hide) {
      nearestHidden = true;
      var wrap = hide.closest('.home-nearest');
      if (wrap) wrap.remove();
      return;
    }
    var sm = t.closest('details.fold > summary');
    if (sm) {
      e.preventDefault();
      toggleFold(sm.parentNode);
    }
  });

  /* ---------- Старт ---------- */

  initSettings();
  window.addEventListener('hashchange', render);
  window.addEventListener('resize', fitTopTitle);
  render();

  if (bottomNav) {
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () { bottomNav.classList.add('is-ready'); });
    });
  }

  /* ---------- Обновление приложения ---------- */

  function initServiceWorkerUpdates() {
    if (!('serviceWorker' in navigator)) return;
    var banner = document.getElementById('update-banner');
    var closeBtn = document.getElementById('update-banner-close');
    var dismissed = false;

    function showBanner() {
      if (!banner || dismissed) return;
      banner.hidden = false;
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        dismissed = true;
        if (banner) banner.hidden = true;
      });
    }

    // Плашка нужна только когда страницей уже управляет прежняя версия.
    var hadController = !!navigator.serviceWorker.controller;

    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(function (reg) {
        if (reg.waiting && hadController) showBanner();
        reg.addEventListener('updatefound', function () {
          var installing = reg.installing;
          if (!installing) return;
          dismissed = false;
          installing.addEventListener('statechange', function () {
            if (installing.state === 'installed' && hadController) showBanner();
          });
        });
        function checkForUpdate() {
          if (document.visibilityState === 'hidden') return;
          reg.update().then(function () {
            if (reg.waiting && hadController) showBanner();
          }).catch(function () { /* нет сети или проверка недоступна */ });
        }
        document.addEventListener('visibilitychange', checkForUpdate);
        window.addEventListener('pageshow', checkForUpdate);
      }).catch(function (err) {
        if (window.console && console.warn) console.warn('Service worker не зарегистрирован:', err);
      });
    });

    if (navigator.serviceWorker.addEventListener) {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) return;
        try {
          if (window.sessionStorage.getItem('putevoditel-reloaded')) { showBanner(); return; }
          window.sessionStorage.setItem('putevoditel-reloaded', '1');
        } catch (err) { /* перезагружаемся без флага */ }
        window.location.reload();
      });
    }
  }

  initServiceWorkerUpdates();
})();
