/* =========================================================
   2027 주휴수당·알바 급여 10초 계산기 — app.js
   순수 브라우저 계산. 서버 전송·개인정보 수집 없음.
   계산 로직은 calc.js(window.WageCalc)에 분리.
   기준(2027-01-01 확인):
   · 고용노동부고시 제2026-60호(2027년 최저임금 10,700원 · 월 2,236,300원)
   · 근로기준법 제55조·제18조제3항·제56조, 시행령 제30조
   · 대법원 2025.8.14. 선고 2022다291153 판결(주휴시간 산정)
   · 최저임금법 제5조제2항·제6조·제28조, 시행령 제3조
   · 2027년 4대보험: 국민연금 5.0% · 건강 3.595% · 장기요양 건보료×13.90% · 고용 1.0%
   ========================================================= */
(function () {
  'use strict';

  var CALC = window.WageCalc;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var SITE_URL = 'https://ss08089787-netizen.github.io/parttime-wage-check-2027/';
  var STORE_KEY = 'wage2027-theme';
  var ATTR_KEY = 'wage2027-attr-v1';

  /* ---------- formatting ---------- */
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
  function won(n) { return fmt(n) + '원'; }
  function fmtHours(x) {
    var v = Math.round((Number(x) || 0) * 100) / 100;
    return String(v);
  }
  function pct1(x) { return (Math.round((Number(x) || 0) * 10) / 10).toFixed(1); }

  /* ---------- inputs ---------- */
  function setupAmount(input, maxDigits) {
    if (!input) return;
    maxDigits = maxDigits || 9;
    input.dataset.value = '';
    function format() {
      var raw = input.value;
      var caret = input.selectionStart;
      if (caret === null || caret === undefined) caret = raw.length;
      var digitsBefore = raw.slice(0, caret).replace(/[^\d]/g, '').length;
      var digits = raw.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, maxDigits);
      input.dataset.value = digits;
      var formatted = digits ? Number(digits).toLocaleString('ko-KR') : '';
      input.value = formatted;
      if (document.activeElement === input) {
        var seen = 0, pos = formatted.length;
        if (digitsBefore === 0) pos = 0;
        else {
          for (var i = 0; i < formatted.length; i++) {
            if (formatted.charCodeAt(i) >= 48 && formatted.charCodeAt(i) <= 57) seen++;
            if (seen >= digitsBefore) { pos = i + 1; break; }
          }
        }
        try { input.setSelectionRange(pos, pos); } catch (e) { /* noop */ }
      }
    }
    input.addEventListener('input', format);
    input.addEventListener('blur', format);
    input.setAmount = function (n) {
      var v = Math.max(0, Math.round(Number(n) || 0));
      var digits = v ? String(v).slice(0, maxDigits) : '';
      input.dataset.value = digits;
      input.value = digits ? Number(digits).toLocaleString('ko-KR') : '';
    };
    input.getAmount = function () { return Number(input.dataset.value || 0); };
  }

  /* 시간 입력: 정수 2자리 + 소수 2자리 (예: 7.5) */
  function setupHours(input) {
    if (!input) return;
    input.dataset.value = '';
    function clean() {
      var s = input.value.replace(/[^\d.]/g, '');
      var first = s.indexOf('.');
      if (first !== -1) s = s.slice(0, first + 1) + s.slice(first + 1).replace(/\./g, '');
      var parts = s.split('.');
      var intPart = (parts[0] || '').replace(/^0+(?=\d)/, '').slice(0, 2);
      var out = intPart;
      if (parts.length > 1) out = (intPart || '0') + '.' + parts[1].slice(0, 2);
      if (out === '.') out = '0.';
      input.dataset.value = out;
      input.value = out;
    }
    input.addEventListener('input', clean);
    input.addEventListener('blur', function () {
      var v = input.dataset.value;
      if (v === '' || v === undefined) return;
      if (v === '0.' || v === '.') { input.dataset.value = '0'; input.value = '0'; return; }
      if (v.slice(-1) === '.') v = v.slice(0, -1);
      var n = Number(v);
      if (isFinite(n)) { v = String(Math.round(n * 100) / 100); }
      input.dataset.value = v;
      input.value = v;
    });
    input.setHours = function (n) {
      var v = Math.round((Number(n) || 0) * 100) / 100;
      input.dataset.value = String(v);
      input.value = String(v);
    };
    input.getHours = function () {
      var v = input.dataset.value;
      if (v === '' || v === undefined || v === null || v === '.') return null;
      var num = Number(v);
      return isFinite(num) ? num : null;
    };
  }

  /* ---------- 유입 경로 구분(개인정보 수집 0 · 서버 전송 없음) ----------
     ?ref=thread_wage 같은 값이 붙은 링크로 들어오면 크몽 CTA 링크에
     utm_source / utm_medium / utm_campaign / utm_content 를 자동으로 붙인다.
     값은 이 브라우저의 sessionStorage에만 임시로 남고 어디로도 보내지 않는다. */
  function loadAttr() {
    var saved = null;
    try { saved = sessionStorage.getItem(ATTR_KEY); } catch (e) { saved = null; }
    var attr = CALC.resolveAttribution(window.location.search, saved);
    if (window.location.search) {
      try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(attr)); } catch (e) { /* noop */ }
    }
    return attr;
  }

  function applyCtaAttribution() {
    var attr = loadAttr();
    $$('a[data-cta]').forEach(function (a) {
      var id = a.getAttribute('data-cta');
      var place = a.getAttribute('data-cta-place') || 'cta';
      a.href = CALC.buildCtaUrl(id, place, attr);
      a.setAttribute('data-cta-ref', attr.ref || 'direct');
    });
    document.documentElement.setAttribute('data-cta-ref', attr.ref || 'direct');
    document.documentElement.setAttribute('data-cta-source', attr.source);
  }

  /* ---------- theme ---------- */
  var themeToggle = $('#themeToggle');
  function updateThemeBtn() {
    if (!themeToggle) return;
    var dark = document.documentElement.dataset.theme === 'dark';
    themeToggle.setAttribute('aria-label', dark ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기');
    themeToggle.setAttribute('title', dark ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기');
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(STORE_KEY); } catch (e) { saved = null; }
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = (saved === 'dark' || saved === 'light') ? saved : (prefersDark ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    updateThemeBtn();
    if (themeToggle) {
      themeToggle.addEventListener('click', function () {
        var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem(STORE_KEY, next); } catch (e) { /* noop */ }
        updateThemeBtn();
      });
    }
  }

  /* ---------- tabs ---------- */
  var tabCalc = $('#tab-calc');
  var tabMin = $('#tab-min');
  var panelCalc = $('#panel-calc');
  var panelMin = $('#panel-min');
  function selectTab(index) {
    var tabs = [tabCalc, tabMin];
    var panels = [panelCalc, panelMin];
    tabs.forEach(function (t, i) {
      if (!t) return;
      var on = i === index;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (panels[i]) panels[i].hidden = !on;
    });
  }
  function initTabs() {
    var tabs = [tabCalc, tabMin];
    tabs.forEach(function (t, i) {
      if (!t) return;
      t.addEventListener('click', function () { selectTab(i); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var next = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
          selectTab(next);
          tabs[next].focus();
        }
      });
    });
  }

  function checkedValue(radios) {
    var c = radios.filter(function (x) { return x.checked; })[0];
    return c ? c.value : '';
  }

  /* =========================================================
     TAB 1 — 주휴수당 · 주급/월급 계산
     ========================================================= */
  var cEls = {
    wage: $('#cWage'), hours: $('#cHours'), days: $('#cDays'),
    five: $('#cFive'), overtime: $('#cOvertime'), night: $('#cNight'),
    tax: $$('input[name="cTax"]'),
    readout: $('#cHoursReadout'), hoursDetail: $('#cHoursDetail'),
    badge: $('#calcBadge'), amount: $('#calcAmount'), sub: $('#calcSub'), pills: $('#calcPills'),
    comp: $('#calcComp'), segBase: $('#compBase'), segHoliday: $('#compHoliday'), segExtra: $('#compExtra'), legend: $('#calcLegend'),
    hint: $('#calcHint'), copyBtn: $('#calcCopyBtn'), copyMsg: $('#calcCopyMsg'),
    b1Wage: $('#b1Wage'), b1WageNote: $('#b1WageNote'), b1Condition: $('#b1Condition'), b1BasePay: $('#b1BasePay'),
    b1Eligible: $('#b1Eligible'), b1HolidayHours: $('#b1HolidayHours'), b1HolidayPay: $('#b1HolidayPay'),
    b1Overtime: $('#b1Overtime'), b1Night: $('#b1Night'), b1WeeklyGross: $('#b1WeeklyGross'),
    b1MonthlyHours: $('#b1MonthlyHours'), b1MonthlyHoursNote: $('#b1MonthlyHoursNote'), b1MonthlyHoliday: $('#b1MonthlyHoliday'),
    b1MonthlyGross: $('#b1MonthlyGross'), b1Deduct: $('#b1Deduct'), b1DeductNote: $('#b1DeductNote'),
    b1MonthlyNet: $('#b1MonthlyNet'), b1HolidayWage: $('#b1HolidayWage'), b1Annual: $('#b1Annual'),
    ins: $('#calcIns'), b1Pension: $('#b1Pension'), b1Health: $('#b1Health'), b1Ltc: $('#b1Ltc'), b1Employ: $('#b1Employ')
  };
  var lastCalc = null;
  var B1_KEYS = ['b1Wage', 'b1WageNote', 'b1Condition', 'b1BasePay', 'b1Eligible', 'b1HolidayHours', 'b1HolidayPay',
    'b1Overtime', 'b1Night', 'b1WeeklyGross', 'b1MonthlyHours', 'b1MonthlyHoliday', 'b1MonthlyGross',
    'b1Deduct', 'b1MonthlyNet', 'b1HolidayWage', 'b1Annual'];

  function calcInput() {
    return {
      hourlyWage: cEls.wage.getAmount(),
      hoursPerDay: cEls.hours.getHours(),
      daysPerWeek: Number(cEls.days.value),
      overtimeHours: cEls.overtime.getHours() || 0,
      nightHours: cEls.night.getHours() || 0,
      fiveOrMore: cEls.five.checked,
      taxMode: checkedValue(cEls.tax) || 'none'
    };
  }

  function setCalcHint(tone, text) {
    if (!cEls.hint) return;
    if (!tone && !text) { cEls.hint.hidden = true; return; }
    cEls.hint.hidden = false;
    cEls.hint.className = 'hintbox' + (tone ? ' ' + tone : '');
    cEls.hint.textContent = text;
  }

  function resetCalc() {
    if (!cEls.badge) return;
    cEls.badge.textContent = '입력 대기';
    cEls.badge.className = 'badge badge-idle';
    cEls.amount.textContent = '—';
    cEls.amount.className = 'result-amount is-idle';
    cEls.sub.textContent = '시급을 넣으면 주휴수당과 주급·월급을 바로 계산해요.';
    cEls.pills.hidden = true;
    cEls.pills.innerHTML = '';
    cEls.comp.hidden = true;
    cEls.ins.hidden = true;
    B1_KEYS.forEach(function (k) { if (cEls[k]) cEls[k].textContent = '—'; });
    if (cEls.b1MonthlyHoursNote) cEls.b1MonthlyHoursNote.textContent = '';
    if (cEls.b1DeductNote) cEls.b1DeductNote.textContent = '';
    cEls.hint.hidden = true;
    lastCalc = null;
  }

  function recalcCalc() {
    if (!cEls.wage || !CALC) return;
    var input = calcInput();
    var hpd = input.hoursPerDay === null ? 8 : input.hoursPerDay;
    var days = input.daysPerWeek || 5;
    var wk = Math.round(hpd * days * 100) / 100;
    cEls.hoursDetail.textContent = '1일 ' + fmtHours(hpd) + '시간 × 주 ' + days + '일';
    cEls.readout.textContent = fmtHours(wk) + '시간';

    var r = CALC.calculatePay(input);
    if (!r) { resetCalc(); return; }
    lastCalc = r;

    /* --- badge / amount / sub --- */
    if (r.holidayEligible) {
      cEls.badge.textContent = '주휴수당 대상 · 주 ' + fmtHours(r.holidayHours) + '시간';
      cEls.badge.className = 'badge badge-good';
      cEls.amount.className = 'result-amount is-good';
    } else {
      cEls.badge.textContent = '주 15시간 미만 · 주휴수당 없음';
      cEls.badge.className = 'badge badge-warn';
      cEls.amount.className = 'result-amount is-warn';
    }
    cEls.amount.textContent = won(r.weeklyHolidayPay);
    if (r.holidayEligible) {
      cEls.sub.innerHTML = '주휴 <strong>' + fmtHours(r.holidayHours) + '시간</strong> × ' + won(r.hourlyWage) +
        ' → 월 주휴수당 <strong>' + won(r.monthlyHolidayPay) + '</strong> · 주급 합계(세전) <strong>' + won(r.weeklyGross) +
        '</strong> · 월 약 <strong>' + won(r.monthlyGross) + '</strong>';
    } else {
      cEls.sub.innerHTML = '주 소정근로 <strong>' + fmtHours(r.weeklyScheduledHours) + '시간</strong>(주 15시간 미만)이라 주휴수당이 없어요. 주급은 소정근로분 <strong>' +
        won(r.weeklyGross) + '</strong>만 받아요.';
    }

    /* --- pills --- */
    var pills = [];
    if (r.holidayEligible) {
      pills.push({ text: '주휴 ' + fmtHours(r.holidayHours) + '시간', cls: 'is-good' });
      pills.push({ text: '주휴 포함 시급 ' + won(r.holidayIncludedWage), cls: '' });
      pills.push({ text: '주급 ' + won(r.weeklyGross), cls: '' });
      pills.push({ text: '월 약 ' + won(r.monthlyGross), cls: '' });
    } else {
      pills.push({ text: '주 소정근로 ' + fmtHours(r.weeklyScheduledHours) + '시간', cls: 'is-warn' });
      pills.push({ text: '15시간 미만 → 주휴수당 0원', cls: 'is-warn' });
      pills.push({ text: '주급 ' + won(r.weeklyGross), cls: '' });
      pills.push({ text: '월 약 ' + won(r.monthlyGross), cls: '' });
    }
    if (r.weeklyExtraPay > 0) pills.push({ text: '가산수당 주 ' + won(r.weeklyExtraPay), cls: '' });
    if (r.weeklyPremiumNotApplied) pills.push({ text: '5인 미만 → 가산 없음', cls: 'is-warn' });
    if (r.weeklyScheduledHours > 40) pills.push({ text: '주 40시간 초과 +' + fmtHours(r.weeklyScheduledHours - 40) + '시간', cls: 'is-warn' });
    if (r.belowMinWage) pills.push({ text: '최저임금 10,700원 미만', cls: 'is-bad' });
    if (r.tax.mode === 'withholding33') pills.push({ text: '3.3% 공제 주 ' + won(r.tax.weekly), cls: '' });
    if (r.tax.mode === 'insurance4') pills.push({ text: '4대보험 후 월 ' + won(r.monthlyNet), cls: 'is-good' });
    cEls.pills.hidden = false;
    cEls.pills.innerHTML = pills.map(function (p) {
      return '<span class="pill ' + p.cls + '">' + p.text + '</span>';
    }).join('');

    /* --- 주급 구성 바 --- */
    if (r.weeklyGross > 0) {
      var pb = r.weeklyScheduledPay / r.weeklyGross * 100;
      var ph = r.weeklyHolidayPay / r.weeklyGross * 100;
      var pe = r.weeklyExtraPay / r.weeklyGross * 100;
      cEls.segBase.style.width = pb.toFixed(2) + '%';
      cEls.segHoliday.style.width = ph.toFixed(2) + '%';
      cEls.segExtra.style.width = pe.toFixed(2) + '%';
      cEls.segExtra.hidden = pe <= 0;
      cEls.legend.innerHTML = '<b>소정근로</b> ' + won(r.weeklyScheduledPay) + ' (' + pct1(pb) + '%) · <b>주휴수당</b> ' +
        won(r.weeklyHolidayPay) + ' (' + pct1(ph) + '%)' +
        (pe > 0 ? ' · <b>연장·야간</b> ' + won(r.weeklyExtraPay) + ' (' + pct1(pe) + '%)' : '');
      cEls.comp.hidden = false;
    } else {
      cEls.comp.hidden = true;
    }

    /* --- breakdown --- */
    cEls.b1Wage.textContent = won(r.hourlyWage);
    if (r.belowMinWage) cEls.b1WageNote.textContent = '최저임금 10,700원보다 ' + fmt(-r.wageGapToMin) + '원 낮음';
    else if (r.wageGapToMin === 0) cEls.b1WageNote.textContent = '2027 최저임금과 같음';
    else cEls.b1WageNote.textContent = '최저임금보다 ' + fmt(r.wageGapToMin) + '원 높음';

    cEls.b1Condition.textContent = '1일 ' + fmtHours(r.hoursPerDay) + '시간 × 주 ' + r.daysPerWeek + '일 = 주 ' + fmtHours(r.weeklyScheduledHours) + '시간';
    cEls.b1BasePay.textContent = won(r.weeklyScheduledPay);
    cEls.b1Eligible.textContent = r.holidayEligible ? '대상 (주 15시간 이상)' : '아님 (주 15시간 미만)';
    cEls.b1HolidayHours.textContent = fmtHours(r.holidayHours) + '시간' + (r.holidayEligible && r.daysPerWeek >= 6 ? ' (1일 평균 소정)' : '');
    cEls.b1HolidayPay.textContent = won(r.weeklyHolidayPay);

    if (r.overtimeHours > 0) cEls.b1Overtime.textContent = won(r.overtimePay) + (r.fiveOrMore ? ' (1.5배)' : ' (가산 없음)');
    else cEls.b1Overtime.textContent = '0원';
    if (r.nightHours > 0) cEls.b1Night.textContent = r.fiveOrMore ? won(r.nightPremium) + ' (50% 가산)' : '0원 (5인 미만)';
    else cEls.b1Night.textContent = '0원';

    cEls.b1WeeklyGross.textContent = won(r.weeklyGross);
    cEls.b1MonthlyHours.textContent = fmtHours(r.monthlyTotalHours) + '시간';
    cEls.b1MonthlyHoursNote.textContent = '소정 ' + fmtHours(r.monthlyWorkHours) + ' + 주휴 ' + fmtHours(r.monthlyHolidayHours);
    cEls.b1MonthlyHoliday.textContent = won(r.monthlyHolidayPay);
    cEls.b1MonthlyGross.textContent = won(r.monthlyGross);

    cEls.b1Deduct.textContent = won(r.tax.monthly);
    if (r.tax.mode === 'none') cEls.b1DeductNote.textContent = '세금·보험 없음';
    else if (r.tax.mode === 'withholding33') cEls.b1DeductNote.textContent = '3.3% 원천징수 · 월 기준';
    else cEls.b1DeductNote.textContent = '4대보험 ' + r.tax.ratePct + '% · 소득세 0원 가정';

    cEls.b1MonthlyNet.textContent = won(r.monthlyNet);
    cEls.b1HolidayWage.textContent = won(r.holidayIncludedWage) + (r.holidayEligible ? '' : ' (주휴 없음)');
    cEls.b1Annual.textContent = won(r.annualGross);

    /* --- 4대보험 내역 --- */
    if (r.tax.mode === 'insurance4') {
      cEls.ins.hidden = false;
      cEls.b1Pension.textContent = r.tax.pensionHealthApplied ? won(r.tax.pension) : '0원 (적용 제외)';
      cEls.b1Health.textContent = r.tax.pensionHealthApplied ? won(r.tax.health) : '0원 (적용 제외)';
      cEls.b1Ltc.textContent = r.tax.pensionHealthApplied ? won(r.tax.ltc) : '0원 (적용 제외)';
      cEls.b1Employ.textContent = r.tax.employApplied ? won(r.tax.employ) : '0원 (적용 제외)';
    } else {
      cEls.ins.hidden = true;
    }

    /* --- hint --- */
    var text = '';
    var tone = 'good';
    if (!r.holidayEligible) {
      tone = 'warn';
      text += '주 소정근로시간이 ' + fmtHours(r.weeklyScheduledHours) + '시간으로 주 15시간 미만이라 주휴수당이 없어요. 4주를 평균해 1주 소정근로시간이 15시간 이상이면 주휴수당 대상이에요(근로기준법 제18조 제3항). ';
    } else {
      text += '주 15시간 이상이고 소정근로일을 개근하면 매주 주휴수당 ' + won(r.weeklyHolidayPay) + '을 받아요. 주휴수당은 5인 미만 사업장에도 적용돼요. ';
      if (r.daysPerWeek >= 6) {
        text += '주 ' + r.daysPerWeek + '일 근무는 대법원 2025.8.14. 선고 2022다291153 판결에 따라 1일 평균 소정근로시간(' + fmtHours(r.holidayHours) + '시간)으로 계산했어요. ';
      }
      if (r.weeklyScheduledHours > 40) {
        tone = 'warn';
        text += '주 소정근로시간이 40시간을 넘어요. 주휴수당은 40시간(8시간분)이 최대이고, 넘는 시간은 연장근로수당(5인 이상 50% 가산) 대상이에요. ';
      }
    }
    if (r.weeklyPremiumNotApplied) {
      tone = 'warn';
      text += '5인 미만 사업장으로 계산해 연장·야간 가산수당 50%는 빼고 근무 시간만큼(시급×1.0)만 반영했어요. ';
    }
    if (r.belowMinWage) {
      tone = 'warn';
      text += '입력한 시급 ' + won(r.hourlyWage) + '은 2027년 최저임금 10,700원보다 낮아요. 2번 탭 최저임금·수습 체크에서 위반 여부와 부족액을 확인해 보세요. ';
    }
    if (r.tax.mode === 'withholding33') {
      text += '3.3% 원천징수는 사업소득 기준이에요. 근로자로 일하는 알바라면 근로소득·4대보험으로 처리돼요. ';
    }
    if (r.tax.mode === 'insurance4') {
      text += '4대보험은 근로자 부담분만 간이 추정했고 소득세는 0원으로 가정했어요. ';
      if (!r.tax.pensionHealthApplied && !r.tax.employApplied) {
        text += '주 15시간 미만이고 월 보수 80만 원 미만이라 4대보험 공제가 0원이에요. ';
      } else if (!r.tax.pensionHealthApplied) {
        text += '주 15시간 미만이라 국민연금·건강보험은 빠지고 고용보험만 적용했어요(2027년부터 월 보수 80만 원 이상이면 적용). ';
      }
    }
    setCalcHint(tone, text);
  }

  function buildCalcCopy() {
    if (!lastCalc) return null;
    var r = lastCalc;
    var lines = [
      '[2027 주휴수당·알바 급여 10초 계산기 — 주휴수당·급여]',
      '· 기준: 2027년 1월 · 최저임금 10,700원 (고용노동부고시 제2026-60호)',
      '· 시급: ' + won(r.hourlyWage) + ' (' + (r.belowMinWage ? '최저임금보다 ' + fmt(-r.wageGapToMin) + '원 낮음' : r.wageGapToMin === 0 ? '2027 최저임금과 같음' : '최저임금보다 ' + fmt(r.wageGapToMin) + '원 높음') + ')',
      '· 근무: 1일 ' + fmtHours(r.hoursPerDay) + '시간 × 주 ' + r.daysPerWeek + '일 = 주 ' + fmtHours(r.weeklyScheduledHours) + '시간 · 상시 5인 ' + (r.fiveOrMore ? '이상' : '미만'),
      r.holidayEligible
        ? '· 주휴수당: 대상 · 주휴 ' + fmtHours(r.holidayHours) + '시간 × ' + won(r.hourlyWage) + ' = 주 ' + won(r.weeklyHolidayPay) + ' (월 ' + won(r.monthlyHolidayPay) + ')'
        : '· 주휴수당: 없음 (주 소정근로 ' + fmtHours(r.weeklyScheduledHours) + '시간 · 15시간 미만)',
      '· 주급(세전): ' + won(r.weeklyGross) + ' (소정근로 ' + won(r.weeklyScheduledPay) + ' + 주휴 ' + won(r.weeklyHolidayPay) + (r.weeklyExtraPay > 0 ? ' + 연장·야간 ' + won(r.weeklyExtraPay) : '') + ')',
      '· 월 예상(세전): ' + won(r.monthlyGross) + ' (평균 4.345주 환산)',
      '· 공제 합계: ' + won(r.tax.monthly) + ' (' + r.tax.label + ') → 월 실수령 ' + won(r.monthlyNet),
      '· 주휴 포함 시급: ' + won(r.holidayIncludedWage),
      '· 참고용 추정 · 실제 급여는 근로계약·개근 여부·급여명세서로 확인하세요.',
      SITE_URL
    ];
    return lines.join('\n');
  }

  /* =========================================================
     TAB 2 — 2027 최저임금 · 수습 감액 간이 체크
     ========================================================= */
  var mEls = {
    wage: $('#mWage'),
    tenure: $$('input[name="mTenure"]'), period: $$('input[name="mPeriod"]'), simple: $$('input[name="mSimple"]'),
    badge: $('#minBadge'), value: $('#minValue'), sub: $('#minSub'), pills: $('#minPills'),
    hint: $('#minHint'), copyBtn: $('#minCopyBtn'), copyMsg: $('#minCopyMsg'),
    b2Wage: $('#b2Wage'), b2Min: $('#b2Min'), b2Applied: $('#b2Applied'), b2Reduction: $('#b2Reduction'),
    b2Gap: $('#b2Gap'), b2GapMonthly: $('#b2GapMonthly'), b2Probation: $('#b2Probation'),
    b2HolidayWage: $('#b2HolidayWage'), b2Monthly: $('#b2Monthly')
  };
  var lastMin = null;
  var B2_KEYS = ['b2Wage', 'b2Min', 'b2Applied', 'b2Reduction', 'b2Gap', 'b2GapMonthly', 'b2Probation', 'b2HolidayWage', 'b2Monthly'];
  var BLOCK_LABEL = { tenure: '1년 미만 계약', period: '3개월 지남·수습 아님', simple: '단순노무업무' };

  function minInput() {
    return {
      hourlyWage: mEls.wage.getAmount(),
      contractOverYear: (checkedValue(mEls.tenure) || 'no') === 'yes',
      within3Months: (checkedValue(mEls.period) || 'no') === 'yes',
      simpleLabor: (checkedValue(mEls.simple) || 'no') === 'yes'
    };
  }

  function setMinHint(tone, text) {
    if (!mEls.hint) return;
    if (!tone && !text) { mEls.hint.hidden = true; return; }
    mEls.hint.hidden = false;
    mEls.hint.className = 'hintbox' + (tone ? ' ' + tone : '');
    mEls.hint.textContent = text;
  }

  function resetMin() {
    if (!mEls.badge) return;
    mEls.badge.textContent = '입력 대기';
    mEls.badge.className = 'badge badge-idle';
    mEls.value.textContent = '—';
    mEls.value.className = 'result-amount is-idle';
    mEls.sub.textContent = '받는 시급을 넣으면 2027년 최저임금 위반 여부와 수습 감액 가능 여부를 바로 확인해요.';
    mEls.pills.hidden = true;
    mEls.pills.innerHTML = '';
    B2_KEYS.forEach(function (k) { if (mEls[k]) mEls[k].textContent = '—'; });
    mEls.hint.hidden = true;
    lastMin = null;
  }

  function recalcMin() {
    if (!mEls.wage || !CALC) return;
    var input = minInput();
    var r = CALC.checkMinimumWage(input);
    if (!r) { resetMin(); return; }
    lastMin = r;

    /* --- badge / value / sub --- */
    if (r.status === 'ok') {
      mEls.badge.textContent = '최저임금 충족';
      mEls.badge.className = 'badge badge-good';
      mEls.value.className = 'result-amount is-good';
      mEls.value.textContent = '최저임금 충족';
      mEls.sub.innerHTML = '입력 시급 <strong>' + won(r.hourlyWage) + '</strong>은 2027년 최저임금 <strong>10,700원</strong> 이상이에요. 월 209시간 기준으로도 <strong>' +
        won(r.requiredMonthly) + '</strong> 이상이에요.';
    } else if (r.status === 'ok_probation') {
      mEls.badge.textContent = '수습 감액(90%) 충족';
      mEls.badge.className = 'badge badge-good';
      mEls.value.className = 'result-amount is-good';
      mEls.value.textContent = '수습 90% 충족';
      mEls.sub.innerHTML = '수습 감액 요건을 모두 갖췄어요. 수습 시작 후 3개월 동안은 최저임금의 90%인 <strong>9,630원</strong>(월 209시간 <strong>' +
        won(r.requiredMonthly) + '</strong>)까지 가능해요.';
    } else {
      mEls.badge.textContent = '최저임금 미달';
      mEls.badge.className = 'badge badge-bad';
      mEls.value.className = 'result-amount is-bad';
      mEls.value.textContent = '시간당 ' + fmt(r.gapPerHour) + '원 부족';
      if (r.eligibleReduction) {
        mEls.sub.innerHTML = '수습 감액(90% · 9,630원)을 적용해도 시간당 <strong>' + fmt(r.gapPerHour) + '원</strong>, 월(209시간) <strong>' +
          won(r.gapMonthly) + '</strong>이 부족해요.';
      } else {
        mEls.sub.innerHTML = '수습 감액 요건을 충족하지 못해 2027년 최저임금 <strong>10,700원</strong>이 적용돼요. 시간당 <strong>' + fmt(r.gapPerHour) +
          '원</strong>, 월(209시간) <strong>' + won(r.gapMonthly) + '</strong>이 부족해요.';
      }
    }

    /* --- pills --- */
    var pills = [];
    pills.push({ text: '시급 ' + won(r.hourlyWage), cls: '' });
    if (r.wageGapToStandard >= 0) pills.push({ text: '최저임금 +' + fmt(r.wageGapToStandard) + '원', cls: 'is-good' });
    else pills.push({ text: '최저임금 ' + fmt(-r.wageGapToStandard) + '원 미만', cls: 'is-bad' });
    if (r.eligibleReduction) pills.push({ text: '수습 감액 가능 9,630원', cls: r.status === 'ok' ? '' : 'is-good' });
    else pills.push({ text: '감액 불가 → 10,700원 기준', cls: 'is-warn' });
    if (r.status === 'below') pills.push({ text: '월 ' + won(r.gapMonthly) + ' 부족', cls: 'is-bad' });
    pills.push({ text: '주휴 포함 시급 ' + won(Math.floor(r.holidayIncludedWage)), cls: '' });
    mEls.pills.hidden = false;
    mEls.pills.innerHTML = pills.map(function (p) {
      return '<span class="pill ' + p.cls + '">' + p.text + '</span>';
    }).join('');

    /* --- breakdown --- */
    mEls.b2Wage.textContent = won(r.hourlyWage);
    mEls.b2Min.textContent = '10,700원 · 월 2,236,300원';
    mEls.b2Applied.textContent = (r.status === 'ok' || !r.eligibleReduction) ? '10,700원' : '9,630원 (수습 90%)';
    if (r.eligibleReduction) {
      mEls.b2Reduction.textContent = '가능 (3요건 충족)';
    } else {
      mEls.b2Reduction.textContent = '불가 (' + r.blocks.map(function (b) { return BLOCK_LABEL[b]; }).join(' · ') + ')';
    }
    if (r.gapPerHour > 0) mEls.b2Gap.textContent = '−' + fmt(r.gapPerHour) + '원';
    else if (r.hourlyWage > r.applicableMinWage) mEls.b2Gap.textContent = '+' + fmt(r.hourlyWage - r.applicableMinWage) + '원';
    else mEls.b2Gap.textContent = '0원';
    mEls.b2GapMonthly.textContent = r.gapMonthly > 0 ? won(r.gapMonthly) : '0원';
    mEls.b2Probation.textContent = '9,630원 · 월 2,012,670원';
    mEls.b2HolidayWage.textContent = won(Math.floor(r.holidayIncludedWage));
    mEls.b2Monthly.textContent = '2,236,300원 (209시간)';

    /* --- hint --- */
    var text = '';
    var tone = 'good';
    if (r.status === 'ok') {
      text = '시급 ' + won(r.hourlyWage) + '은 2027년 최저임금 10,700원 이상이에요. 최저임금은 주휴수당을 뺀 기본 시급으로 따져요. ';
      if (r.eligibleReduction) text += '수습 감액 요건도 갖췄지만, 이미 최저임금 이상이면 감액할 이유가 없어요. ';
      text += '최저임금은 근로자 1명 이상인 모든 사업장에 업종 구분 없이 적용돼요.';
    } else if (r.status === 'ok_probation') {
      tone = 'warn';
      text = '수습 감액 요건(1년 이상 계약 · 수습 시작 후 3개월 이내 · 단순노무 아님)을 모두 충족해요. 최초 3개월 동안만 최저임금의 90%인 9,630원(월 2,012,670원)까지 가능하고, 3개월이 지나면 10,700원 이상을 줘야 해요. 감액은 회사가 선택할 수 있는 것이고, 근로계약서에 수습 기간과 감액 내용이 있어야 다툼이 없어요.';
    } else {
      tone = 'bad';
      text = '2027년 최저임금 10,700원에 미달해요. ';
      if (!r.eligibleReduction) {
        text += '수습 감액 요건이 안 돼 10,700원 기준으로 봤어요(' + r.blocks.map(function (b) { return BLOCK_LABEL[b]; }).join(' · ') + '). ';
      } else {
        text += '수습 감액을 적용해도 9,630원 미만이면 위반이에요. ';
      }
      text += '최저임금에 못 미치는 금액으로 정한 계약 부분은 무효이고 최저임금액과 같은 임금을 지급하기로 본 것이에요(최저임금법 제6조). 차액을 요구하고, 고용노동부 1350 상담이나 노동포털 진정, 관할 지방노동관서 신고를 할 수 있어요(사업주는 3년 이하 징역 또는 2,000만 원 이하 벌금).';
    }
    setMinHint(tone, text);
  }

  function buildMinCopy() {
    if (!lastMin) return null;
    var r = lastMin;
    var verdict = r.status === 'ok' ? '최저임금 충족' : r.status === 'ok_probation' ? '수습 감액(90%) 충족' : '최저임금 미달';
    var lines = [
      '[2027 주휴수당·알바 급여 10초 계산기 — 최저임금·수습 감액 간이 체크]',
      '· 기준: 2027년 최저임금 시간급 10,700원 · 월 2,236,300원(209시간) — 고용노동부고시 제2026-60호',
      '· 판정: ' + verdict,
      '· 내 시급: ' + won(r.hourlyWage),
      '· 적용 최저시급: ' + won(r.applicableMinWage) + (r.eligibleReduction ? ' (수습 90% 감액 가능)' : ' (수습 감액 불가: ' + r.blocks.map(function (b) { return BLOCK_LABEL[b]; }).join(' · ') + ')'),
      '· 부족액: 시간당 ' + won(r.gapPerHour) + ' · 월(209시간) ' + won(r.gapMonthly),
      '· 수습 3개월 90% 최저시급: 9,630원 (월 2,012,670원) — 1년 이상 계약·3개월 이내·단순노무 아님 모두 충족 때',
      '· 주휴 포함 시급(주 40시간 기준): ' + won(Math.floor(r.holidayIncludedWage)),
      '· 참고용 간이 체크 · 실제 판단은 고용노동부 1350 상담·관할 지방노동관서 확인',
      SITE_URL
    ];
    return lines.join('\n');
  }

  /* ---------- copy ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function wireCopy(btn, msgEl, builder, emptyMsg) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      var text = builder();
      if (!text) {
        msgEl.style.color = 'var(--muted)';
        msgEl.textContent = emptyMsg;
        return;
      }
      copyText(text).then(function (ok) {
        if (ok) {
          msgEl.style.color = 'var(--good)';
          msgEl.textContent = '복사됐어요. 카카오톡·메모장에 붙여넣기 하세요.';
          var prev = btn.textContent;
          btn.textContent = '복사됨 ✓';
          setTimeout(function () { btn.textContent = prev; }, 1800);
        } else {
          msgEl.style.color = 'var(--bad)';
          msgEl.textContent = '복사가 안 됐어요. 결과를 길게 눌러 직접 복사해 주세요.';
        }
      });
    });
  }

  /* ---------- deep link ---------- */
  function applyQuery() {
    if (!window.URLSearchParams) return;
    var q = new URLSearchParams(window.location.search);
    var digits = function (v) { return String(v === null || v === undefined ? '' : v).replace(/[^\d]/g, '').slice(0, 9); };
    var hours = function (v) { var n = Number(String(v === null ? '' : v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : null; };

    if (q.get('wage') !== null) cEls.wage.setAmount(Number(digits(q.get('wage')) || 0));
    if (q.get('hpd') !== null) { var h1 = hours(q.get('hpd')); if (h1 !== null) cEls.hours.setHours(h1); }
    if (q.get('days') !== null && cEls.days.querySelector('option[value="' + digits(q.get('days')) + '"]')) cEls.days.value = digits(q.get('days'));
    if (q.get('ot') !== null) { var h2 = hours(q.get('ot')); if (h2 !== null) cEls.overtime.setHours(h2); }
    if (q.get('night') !== null) { var h3 = hours(q.get('night')); if (h3 !== null) cEls.night.setHours(h3); }
    if (q.get('five') === '1' || q.get('five') === 'yes') cEls.five.checked = true;
    if (q.get('tax') === 'none' || q.get('tax') === 'withholding33' || q.get('tax') === 'insurance4') {
      cEls.tax.forEach(function (x) { x.checked = x.value === q.get('tax'); });
    }

    if (q.get('mwage') !== null) mEls.wage.setAmount(Number(digits(q.get('mwage')) || 0));
    if (q.get('tenure') === 'yes' || q.get('tenure') === 'no') mEls.tenure.forEach(function (x) { x.checked = x.value === q.get('tenure'); });
    if (q.get('period') === 'yes' || q.get('period') === 'no') mEls.period.forEach(function (x) { x.checked = x.value === q.get('period'); });
    if (q.get('simple') === 'yes' || q.get('simple') === 'no') mEls.simple.forEach(function (x) { x.checked = x.value === q.get('simple'); });
    if (q.get('tab') === 'min') selectTab(1);

    recalcCalc();
    recalcMin();
  }

  /* ---------- init ---------- */
  function init() {
    if (!CALC) return;
    initTheme();
    initTabs();
    applyCtaAttribution();

    setupAmount(cEls.wage, 8);
    setupHours(cEls.hours);
    setupHours(cEls.overtime);
    setupHours(cEls.night);
    setupAmount(mEls.wage, 8);

    /* chips */
    $$('.chip').forEach(function (btn) {
      if (btn.classList.contains('chip-preset')) {
        btn.addEventListener('click', function () {
          cEls.hours.setHours(Number(btn.dataset.presetHours));
          cEls.days.value = btn.dataset.presetDays;
          recalcCalc();
        });
        return;
      }
      btn.addEventListener('click', function () {
        var target = document.getElementById(btn.dataset.target);
        if (!target) return;
        var val = Number(btn.dataset.value);
        if (target.setAmount) target.setAmount(val);
        else if (target.setHours) target.setHours(val);
        recalcCalc();
        recalcMin();
      });
    });

    /* tab 1 listeners */
    [cEls.wage, cEls.hours, cEls.overtime, cEls.night].forEach(function (el) { el.addEventListener('input', recalcCalc); });
    cEls.days.addEventListener('change', recalcCalc);
    cEls.five.addEventListener('change', recalcCalc);
    cEls.tax.forEach(function (x) { x.addEventListener('change', recalcCalc); });

    /* tab 2 listeners */
    mEls.wage.addEventListener('input', recalcMin);
    mEls.tenure.forEach(function (x) { x.addEventListener('change', recalcMin); });
    mEls.period.forEach(function (x) { x.addEventListener('change', recalcMin); });
    mEls.simple.forEach(function (x) { x.addEventListener('change', recalcMin); });

    wireCopy(cEls.copyBtn, cEls.copyMsg, buildCalcCopy, '먼저 시급을 입력해 주세요.');
    wireCopy(mEls.copyBtn, mEls.copyMsg, buildMinCopy, '먼저 받는 시급을 입력해 주세요.');

    resetCalc();
    resetMin();
    applyQuery();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
