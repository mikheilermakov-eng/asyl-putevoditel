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
        '<a class="tool-link" href="#/search"><span aria-hidden="true">🔎</span> Поиск по законам</a>' +
        '<a class="tool-link" href="#/map"><span aria-hidden="true">🗺️</span> Карта ANKER-Zentrum Bamberg</a>' +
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


  var ANKER_BLOCKS = [{"id":"A","x":25.4,"y":66.7,"title":"Блок A","de":"ZAB · Hausmeister","items":[["Zentrale Ausländerbehörde (ZAB)","Центральное ведомство по делам иностранцев: документы, разрешение на работу, распределение жилья."],["Hausmeister","Комендант / завхоз. Работает пн–пт с 9:00 до 15:00."],["🔴 Стенд с письмами — супер важное место","Здесь основной стенд со списком фамилий — кому пришло письмо. Проверяй каждый день, чтобы не упустить своё."]]},{"id":"B","x":34.1,"y":72.5,"title":"Блок B","de":"Medizin · Security · Registrierung","items":[["Medizinischer Bereich","Медицинский пункт / врач. Очередь долгая — 3–4 часа, закладывай время."],["Sicherheitsdienst (Security)","Охрана."],["Dolmetscher","Переводчики — средний подъезд, нулевой этаж."],["Registrierung","Регистрация."]]},{"id":"C","x":41.4,"y":62.5,"title":"Блок C","de":"BAMF","items":[["Bundesamt für Migration und Flüchtlinge (BAMF)","Федеральное ведомство по миграции и беженцам: процедура Asyl."]]},{"id":"D","x":33.4,"y":57.8,"title":"Блок D","de":"BAMF · Interview","items":[["BAMF — Interview","Если пришло письмо на интервью — приходить именно сюда, в назначенный день, к правому подъезду. Лучше за 15 минут."]]},{"id":"E","x":17.6,"y":54.6,"title":"Блок E","de":"Sozialamt · Gericht · Beratung","items":[["Amt für soziale Angelegenheiten","Ведомство по социальным вопросам (Sozialamt): выплаты, Bustickets (проездные билеты) и карта."],["Verwaltungsgericht","Административный суд."],["Flüchtlings- und Integrationsberatung / Asylverfahrensberatung","Консультация для беженцев и по процедуре Asyl."],["VHS-Kurs für Asyl","Курс VHS для соискателей убежища — там же, где Verfahrensberatung."],["Jugendtreff","Молодёжный клуб."]]},{"id":"F","x":10.3,"y":60,"title":"Блок F","de":"Schule · VHS","items":[["Schule","Школа."],["VHS-Einführungskurs","Вводный курс в Германию от VHS."]]},{"id":"G","x":24.8,"y":17.1,"title":"Блок G","de":"Materialausgabe · Poststelle","items":[["Materialausgabe","Выдача материалов: бытовые вещи для стирки и личной гигиены. С 9:00 до 10:30 и с 14:00 до 15:00."],["Poststelle (Postausgabe)","Почта: письма получать здесь каждый день пн–пт с 11:00 до 12:00."]]},{"id":"K","x":29.5,"y":25,"title":"Блок K","de":"Kleiderkammer","items":[["Kleiderkammer","Гардероб / выдача одежды. Внимание: карточки на одежду и обувь выдают на Materialausgabe в определённые дни — смотри информацию на стенде. Времени дают мало, а очередь зачастую долгая."]]},{"id":"H","x":39.8,"y":13.3,"title":"Блок H","de":"Kantine","items":[["Kantine","Столовая. Завтрак 7:30–9:00, обед 11:00–13:00, ужин 17:30–19:00."]]},{"id":"2","x":36.5,"y":85,"title":"Блок 2","de":"Sprachcafé · Musik · Kinder","items":[["Sprachcafé","Языковое кафе."],["Musikzentrum","Музыкальный центр."],["Eltern-Kind-Gruppe","Группа для родителей с детьми."],["Spielzimmer","Игровая комната."]]},{"id":"bus","x":63.4,"y":57.5,"title":"Bushaltestelle","de":"Остановка автобуса","items":[["Bushaltestelle","Остановка автобуса — за блоком 7, на Buchenstraße (значок H на карте)."]]},{"id":"wlan","x":25.9,"y":59.3,"title":"WLAN","de":"Wi-Fi","items":[["WLAN","Wi-Fi на игровой площадке у блоков B и E."]]}];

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

  function renderMap() {
    var pins = ANKER_BLOCKS.map(function (b) {
      var label = b.id === 'bus' ? 'H' : (b.id === 'wlan' ? 'Wi' : b.id);
      var labelClass = b.id === 'wlan' ? ' pin-label--small' : '';
      return '<button type="button" class="' + mapPinClass(b.id) + '" data-block="' + esc(b.id) + '" style="left:' + b.x + '%;top:' + b.y + '%" aria-label="' + esc(b.title) + '">' +
        '<svg viewBox="0 0 30 40" aria-hidden="true"><path class="pin-body" d="M15 1C7.2 1 1 7.2 1 15c0 10.7 13.9 23.9 13.9 23.9S29 25.7 29 15C29 7.2 22.8 1 15 1z"/><text class="pin-label' + labelClass + '" x="15" y="19.5">' + esc(label) + '</text></svg>' +
      '</button>';
    }).join('');
    var list = ANKER_BLOCKS.map(function (b) {
      return '<button type="button" class="map-chip" data-block="' + esc(b.id) + '">' + esc(b.title) + '</button>';
    }).join('');
    return '<section class="view">' +
      '<h1 class="view-title">Карта ANKER-Zentrum Bamberg</h1>' +
      '<p class="lead">Buchenstraße 5. Нажмите на блок на карте или в списке ниже.</p>' +
      '<div class="anker-map">' + ANKER_MAP_SVG + pins + '</div>' +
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
        }).join('') + '</div>';
    }
    document.querySelectorAll('[data-block]').forEach(function (el) {
      el.addEventListener('click', function () {
        var b = ANKER_BLOCKS.filter(function (x) { return x.id === el.getAttribute('data-block'); })[0];
        if (b) { show(b); card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      });
    });
    var first = ANKER_BLOCKS.filter(function (x) { return x.id === 'E'; })[0];
    if (first) show(first);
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

  /* ---------- Экраны поиска и нормы ---------- */

  function topicChipsHtml() {
    return '<div class="topic-chips">' + RU_TOPICS.map(function (t) {
      return '<button type="button" class="topic-chip" data-topic="' + esc(t.key) + '">' + esc(t.key) + '</button>';
    }).join('') + '</div>';
  }

  function renderSearch() {
    return '<section class="view">' +
      '<h1 class="view-title">Поиск по законам</h1>' +
      '<p class="lead">Немецкое слово, номер параграфа или тема по-русски. Поиск работает офлайн.</p>' +
      '<form id="search-form" class="search-form" role="search">' +
        '<label class="field">' +
          '<span class="field-label">Запрос</span>' +
          '<input id="search-input" class="input" type="search" placeholder="Ablehnung, § 61 AsylG, отказ" value="' + esc(lastSearchQuery) + '" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
        '</label>' +
        '<button type="submit" class="btn btn--primary">Найти</button>' +
      '</form>' +
      '<div id="search-status" class="search-status" role="status" aria-live="polite"></div>' +
      '<div id="search-hint"></div>' +
      '<div id="search-results" class="search-results"></div>' +
      '<div id="search-more" class="search-more"></div>' +
      '<div class="note note--info">Тексты законов — официальные, на немецком языке. База от 15.12.2026, акты ЕС — редакция от 22.05.2024. Это не юридическая консультация.</div>' +
    '</section>';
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
    h += '<p class="norm-law">' + esc(law[0]) + ' · ' + esc(law[1]) + '</p>';
    h += '<h1 class="view-title">' + esc(n[1]) + (n[2] ? ' ' + esc(n[2]) : '') + '</h1>';
    h += '</div>';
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
    if (!form || !input) return;

    function setStatus(text) { if (status) status.textContent = text || ''; }

    function renderResults() {
      if (!searchResults.length) {
        resultsBox.innerHTML = '<div class="note note--info">Ничего не найдено. Попробуйте другое слово, номер параграфа или тему из списка.</div>';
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

    input.addEventListener('input', scheduleSearch);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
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
    if (parts[0] === 'search') return { name: 'search' };
    if (parts[0] === 'n' && parts[1]) return { name: 'norm', index: parseInt(parts[1], 10) };
    if (parts[0] === 'calc') return { name: 'calc' };
    if (parts[0] === 'map') return { name: 'map' };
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
    backLink.href = '#/';

    if (route.name === 'situation') {
      var s = situationsById[route.id];
      if (!s) { location.replace('#/'); return; }
      app.innerHTML = renderSituation(s);
      topTitle.textContent = s.title;
      setBack(true);
      document.title = s.title + ' — Путеводитель по Asyl';
      afterSituationRender();
    } else if (route.name === 'search') {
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
