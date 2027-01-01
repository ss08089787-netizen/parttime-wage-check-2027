/* =========================================================
   2027 주휴수당·알바 급여 10초 계산기 — calc.js
   순수 계산 로직 (브라우저 + Node.js 공용, 의존성 0)
   기준일: 2027-01-01 확인 · 2027년 1월 시행 기준

   근거:
   · 2027년 적용 최저임금: 시간급 10,700원 · 월 환산액 2,236,300원(209시간)
     — 고용노동부고시 제2026-60호(2026.8.5. 제정, 2027.1.1.~12.31. 적용)
       「최저임금법」제10조제1항. 2026년 10,320원보다 380원(3.7%) 인상.
   · 주휴수당: 근로기준법 제55조제1항(1주에 평균 1회 이상 유급휴일),
     같은 법 시행령 제30조제1항(1주 소정근로일 개근), 제18조제3항(4주 평균
     1주 소정근로시간 15시간 미만은 제55조·제60조 적용 제외)
     — 공식: (1주 소정근로시간 ÷ 40) × 8 × 시급 (주 40시간 초과는 40시간,
       8시간분이 최대)
     — 주 6~7일 근무 등 주 소정근로일이 5일을 넘거나 1일 평균 소정근로시간이
       다른 경우: 대법원 2025.8.14. 선고 2022다291153 판결 — 유급 주휴시간은
       원칙적으로 1일 평균 소정근로시간(1주 소정근로시간 ÷ 1주 소정근로일 수).
   · 주휴수당은 상시 5인 미만 사업장에도 적용(근로기준법 제55조제1항).
     연장·야간·휴일근로 가산수당(제56조)은 상시 5인 이상 사업장에만 적용.
     — 연장(1일 8시간·1주 40시간 초과) 50% 이상 가산, 야간(22시~다음 날 6시)
       50% 이상 가산.
   · 수습 감액: 최저임금법 제5조제2항 · 시행령 제3조 — 1년 이상 기간을 정한
     근로계약, 수습 시작일부터 3개월 이내, 단순노무업무(고용노동부 고시,
     한국표준직업분류 대분류 9 단순노무 종사자) 제외 → 시간급 최저임금의
     100분의 10 감액(90%) 가능. 2027년 9,630원 · 월 2,012,670원.
   · 최저임금 위반: 최저임금법 제6조(미달 부분 무효 → 최저임금액과 동일한
     임금 지급 간주), 제28조(3년 이하 징역 또는 2,000만 원 이하 벌금).
   · 2027년 4대보험 근로자 부담(2027.1.1. 시행):
     - 국민연금 10%(근로자 5.0%) — 국민연금법 부칙(법률 제20903호)
       기준소득월액 하한 410,000원 · 상한 6,590,000원(2026.7.~2027.6.)
     - 건강보험 7.19%(근로자 3.595%) — 건정심 2026.9.8. 의결(동결)
     - 장기요양 = 건강보험료 × 13.90%(소득의 0.9994%)
       — 대통령령 제37003호(2026.12.29., 2027.1.1. 시행)
     - 고용보험 실업급여 2.0%(근로자 1.0%) — 대통령령 제37052호·제37053호
       (2026.12.31., 2027.1.1. 시행). 고용안정·직업능력개발 0.25~0.85%와
       산재보험은 사업주 전액 부담.
     - 국민연금·건강보험: 1개월 소정근로시간 60시간(주 15시간) 미만은
       원칙적으로 적용 제외.
     - 고용보험: 고용보험법 제10조·시행령 제3조 개정(법률 제21473호,
       2027.1.1. 시행) — 1개월 보수 80만 원 미만이면 적용 제외(그 이상이면
       소정근로시간과 관계없이 적용). 일용근로자, 3개월 이상 계속 근로자는 예외.
   · 3.3% 원천징수 = 소득세 3% + 지방소득세 0.3%(사업소득).
   · 월 환산: 1년 평균 주수 365 ÷ 7 ÷ 12 = 4.345238주.
   ========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WageCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var YEAR = 2027;
  var ASOF = '2027-01-01';

  /* ---------- 2027 최저임금 · 수습 감액 ---------- */
  var MIN_WAGE = 10700;                  // 고용노동부고시 제2026-60호
  var MIN_WAGE_MONTHLY = 2236300;        // 월 환산액 (209시간)
  var MONTHLY_HOURS = 209;               // 주 40시간 + 주휴 8시간 기준
  var MIN_WAGE_2026 = 10320;
  var PROBATION_RATE = 0.9;              // 10% 감액
  var PROBATION_MONTHS = 3;              // 수습 시작일부터 3개월 이내
  var PROBATION_CONTRACT_MONTHS = 12;    // 1년 이상 근로계약
  var PROBATION_MIN_WAGE = 9630;         // 10,700 × 0.9
  var PROBATION_MONTHLY = 2012670;       // 9,630 × 209

  /* ---------- 주휴수당 · 가산수당 ---------- */
  var WEEK_LIMIT_HOURS = 15;             // 근로기준법 제18조제3항 (4주 평균)
  var WEEK_FULL_HOURS = 40;              // 법정 주 소정근로시간
  var HOLIDAY_HOURS_MAX = 8;             // 유급 주휴시간 최대 1일 8시간
  var WEEKS_PER_MONTH = 365 / 7 / 12;    // 4.345238...
  var DAILY_STANDARD_HOURS = 8;          // 연장 판단 기준
  var PREMIUM_OVERTIME = 0.5;            // 근로기준법 제56조제1항
  var PREMIUM_NIGHT = 0.5;               // 근로기준법 제56조제3항
  var NIGHT_START_HOUR = 22;             // 22시
  var NIGHT_END_HOUR = 6;                // 다음 날 06시
  var PREMIUM_MIN_WORKERS = 5;           // 상시 5인 이상 사업장

  /* ---------- 2027 4대보험 (근로자 부담) ---------- */
  var RATES_2027 = {
    pension: 0.05,                       // 국민연금 10%의 절반
    health: 0.03595,                     // 건강보험 7.19%의 절반
    ltcOfHealth: 0.139,                  // 장기요양 = 건강보험료 × 13.90%
    ltc: 0.9994 / 100,                   // 소득 대비 0.9994%
    employ: 0.01                         // 실업급여 2.0%의 절반
  };
  var RATES_2026 = {
    pension: 0.0475, health: 0.03595, ltcOfHealth: 0.1314, ltc: 0.9448 / 100, employ: 0.009
  };
  var PENSION_MIN = 410000;
  var PENSION_MAX = 6590000;
  var HEALTH_MAX_WORKER = 4715790;       // 2027.1분부터 근로자 건강보험료 월 상한
  var MIN_HOURS_FOR_PENSION_HEALTH = 60; // 1개월 소정근로 60시간(주 15시간) 미만
  var EMPLOY_INSURANCE_MIN_PAY = 800000; // 2027.1.1.부터 1개월 보수 80만 원
  var WITHHOLDING_RATE = 0.033;          // 소득세 3% + 지방소득세 0.3%
  var HOLIDAY_INCLUDED_RATIO = 1.2;      // 주 40시간 기준 주휴 포함 시급 = 시급 × 48/40

  /* ---------- 공통 유틸 ---------- */
  function floorWon(x) { return Math.floor(x + 1e-6); }
  function floor10(x) { return Math.floor((x + 1e-6) / 10) * 10; }
  function roundWon(x) { return Math.round(x + 1e-6); }
  function round2(x) { return Math.round(x * 100) / 100; }

  function toAmount(v) {
    if (v === null || v === undefined) return 0;
    var n = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.\-]/g, ''));
    if (!isFinite(n) || n <= 0) return 0;
    return Math.floor(n);
  }

  /* 시간(0~max): 소수 둘째 자리까지. 빈 값·잘못된 값은 null */
  function toHours(v, max) {
    if (v === null || v === undefined) return null;
    var s = typeof v === 'number' ? String(v) : String(v).replace(/[^\d.\-]/g, '');
    if (String(s).trim() === '' || s === '-' || s === '.') return null;
    var n = Number(s);
    if (!isFinite(n) || n < 0) return null;
    var cap = max || 24;
    if (n > cap) n = cap;
    return round2(n);
  }

  function toDays(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(String(v).replace(/[^\d]/g, ''));
    if (!isFinite(n)) return null;
    n = Math.floor(n);
    if (n < 1) n = 1;
    if (n > 7) n = 7;
    return n;
  }

  function clamp(x, lo, hi) { return Math.min(Math.max(x, lo), hi); }

  /**
   * 유급 주휴시간(시간)
   *  - 주 소정근로시간 15시간 미만 → 0 (근로기준법 제18조제3항)
   *  - 주 1~5일 근무: min(주 소정근로시간, 40) ÷ 40 × 8  (= 주 소정근로시간 ÷ 5)
   *  - 주 6~7일 근무: 1일 평균 소정근로시간 = 주 소정근로시간 ÷ 근무일수
   *    (대법원 2025.8.14. 선고 2022다291153)
   *  - 최대 8시간
   */
  function holidayHoursFor(weeklyHours, daysPerWeek) {
    var h = Number(weeklyHours) || 0;
    var d = toDays(daysPerWeek) || 5;
    if (h < WEEK_LIMIT_HOURS) return 0;
    var out;
    if (d <= 5) out = Math.min(h, WEEK_FULL_HOURS) / WEEK_FULL_HOURS * HOLIDAY_HOURS_MAX;
    else out = h / d;
    if (out > HOLIDAY_HOURS_MAX) out = HOLIDAY_HOURS_MAX;
    if (out < 0) out = 0;
    return round2(out);
  }

  /* 세전 기준 4대보험 근로자 부담 (월)
     - 국민연금·건강보험: 1개월 소정근로 60시간(주 15시간) 미만은 원칙적으로 적용 제외
       → 주 소정근로시간 15시간 미만으로 판단(15시간 × 4주 = 60시간)
     - 고용보험: 2027.1.1.부터 1개월 보수 80만 원 미만이면 적용 제외 */
  function calcInsurance2027(monthlyGross, weeklyScheduledHours) {
    var gross = Math.max(0, Math.round(Number(monthlyGross) || 0));
    var weekly = Number(weeklyScheduledHours) || 0;
    var pensionHealthApplied = weekly >= WEEK_LIMIT_HOURS && gross > 0;
    var pension = 0, health = 0, ltc = 0;
    if (pensionHealthApplied) {
      var pBase = clamp(gross, PENSION_MIN, PENSION_MAX);
      pension = floor10(pBase * RATES_2027.pension);
      health = Math.min(floor10(gross * RATES_2027.health), HEALTH_MAX_WORKER);
      ltc = Math.floor(health * RATES_2027.ltcOfHealth + 1e-6);
    }
    /* 고용보험: 2027.1.1.부터 1개월 보수 80만 원 미만이면 적용 제외 */
    var employApplied = gross >= EMPLOY_INSURANCE_MIN_PAY;
    var employ = employApplied ? floor10(gross * RATES_2027.employ) : 0;
    var total = pension + health + ltc + employ;
    return {
      pension: pension, health: health, ltc: ltc, employ: employ, total: total,
      pensionHealthApplied: pensionHealthApplied, employApplied: employApplied,
      ratePct: gross > 0 ? Math.round(total / gross * 10000) / 100 : 0
    };
  }

  /**
   * 주휴수당 · 주급 · 월급 · 공제 후 실수령 계산
   * @param {object} o {
   *   hourlyWage, hoursPerDay, daysPerWeek,
   *   overtimeHours (주 연장근로, 기본 0), nightHours (주 야간근로, 기본 0),
   *   fiveOrMore (상시 5인 이상 여부), taxMode: 'none'|'withholding33'|'insurance4'
   * }
   * @returns {object|null} hourlyWage 가 없으면 null
   */
  function calculatePay(o) {
    o = o || {};
    var wage = toAmount(o.hourlyWage);
    if (wage <= 0) return null;

    var hoursPerDay = toHours(o.hoursPerDay, 24);
    if (hoursPerDay === null) hoursPerDay = DAILY_STANDARD_HOURS;
    var daysPerWeek = toDays(o.daysPerWeek);
    if (daysPerWeek === null) daysPerWeek = 5;
    var overtimeHours = toHours(o.overtimeHours, 60) || 0;
    var nightHours = toHours(o.nightHours, 60) || 0;
    var fiveOrMore = o.fiveOrMore === true;
    var taxMode = o.taxMode === 'withholding33' || o.taxMode === 'insurance4' ? o.taxMode : 'none';

    var weeklyScheduledHours = round2(hoursPerDay * daysPerWeek);
    var holidayEligible = weeklyScheduledHours >= WEEK_LIMIT_HOURS;
    var holidayHours = holidayHoursFor(weeklyScheduledHours, daysPerWeek);

    var weeklyScheduledPay = floorWon(weeklyScheduledHours * wage);
    var weeklyHolidayPay = floorWon(holidayHours * wage);

    /* 연장근로: 근로시간분(시급×1.0) + 가산 50%(5인 이상만) */
    var overtimeBasePay = floorWon(overtimeHours * wage);
    var overtimePremium = fiveOrMore ? floorWon(overtimeHours * wage * PREMIUM_OVERTIME) : 0;
    var overtimePay = overtimeBasePay + overtimePremium;

    /* 야간근로: 22시~06시 근무 시간은 이미 소정/연장 시간에 포함된 것으로 보고 가산 50%만 더한다 */
    var nightPremium = fiveOrMore ? floorWon(nightHours * wage * PREMIUM_NIGHT) : 0;

    var weeklyPremiumNotApplied = !fiveOrMore && (overtimeHours > 0 || nightHours > 0);
    var weeklyExtraPay = overtimePay + nightPremium;
    var weeklyGross = weeklyScheduledPay + weeklyHolidayPay + weeklyExtraPay;

    /* 월 환산: 1년 평균 4.345238주 */
    var monthlyScheduledPay = roundWon(weeklyScheduledPay * WEEKS_PER_MONTH);
    var monthlyHolidayPay = roundWon(weeklyHolidayPay * WEEKS_PER_MONTH);
    var monthlyExtraPay = roundWon(weeklyExtraPay * WEEKS_PER_MONTH);
    var monthlyGross = monthlyScheduledPay + monthlyHolidayPay + monthlyExtraPay;
    var monthlyWorkHours = round2(weeklyScheduledHours * WEEKS_PER_MONTH);
    var monthlyHolidayHours = round2(holidayHours * WEEKS_PER_MONTH);
    var monthlyTotalHours = round2((weeklyScheduledHours + holidayHours) * WEEKS_PER_MONTH);

    /* 세금·보험 공제 */
    var tax = {
      mode: taxMode, label: '없음', ratePct: 0,
      weekly: 0, monthly: 0, pension: 0, health: 0, ltc: 0, employ: 0,
      pensionHealthApplied: false, employApplied: false,
      incomeTaxAssumedZero: false
    };
    if (taxMode === 'withholding33') {
      tax.label = '3.3% 원천징수';
      tax.ratePct = 3.3;
      tax.weekly = floorWon(weeklyGross * WITHHOLDING_RATE);
      tax.monthly = floorWon(monthlyGross * WITHHOLDING_RATE);
    } else if (taxMode === 'insurance4') {
      tax.label = '4대보험 간이(근로자 부담)';
      var ins = calcInsurance2027(monthlyGross, weeklyScheduledHours);
      tax.pension = ins.pension;
      tax.health = ins.health;
      tax.ltc = ins.ltc;
      tax.employ = ins.employ;
      tax.pensionHealthApplied = ins.pensionHealthApplied;
      tax.employApplied = ins.employApplied;
      tax.monthly = ins.total;
      tax.ratePct = ins.ratePct;
      tax.weekly = Math.round(ins.total * 7 / 30.4375);
      tax.incomeTaxAssumedZero = true;
    }
    var weeklyNet = weeklyGross - tax.weekly;
    var monthlyNet = monthlyGross - tax.monthly;

    var belowMinWage = wage < MIN_WAGE;
    var holidaySharePct = weeklyGross > 0 ? Math.round(weeklyHolidayPay / weeklyGross * 1000) / 10 : 0;
    /* 주휴 포함 실질 시급(가산수당 제외): (주 소정근로 급여 + 주휴수당) ÷ 주 소정근로시간 */
    var holidayIncludedWage = weeklyScheduledHours > 0
      ? Math.round((weeklyScheduledPay + weeklyHolidayPay) / weeklyScheduledHours) : 0;
    var effectiveHourlyWage = weeklyScheduledHours > 0 ? Math.round(weeklyGross / weeklyScheduledHours) : 0;

    return {
      hourlyWage: wage,
      hoursPerDay: hoursPerDay,
      daysPerWeek: daysPerWeek,
      weeklyScheduledHours: weeklyScheduledHours,
      weeklyScheduledPay: weeklyScheduledPay,
      holidayEligible: holidayEligible,
      holidayHours: holidayHours,
      weeklyHolidayPay: weeklyHolidayPay,
      overtimeHours: overtimeHours,
      nightHours: nightHours,
      fiveOrMore: fiveOrMore,
      overtimeBasePay: overtimeBasePay,
      overtimePremium: overtimePremium,
      overtimePay: overtimePay,
      nightPremium: nightPremium,
      weeklyPremiumNotApplied: weeklyPremiumNotApplied,
      weeklyExtraPay: weeklyExtraPay,
      weeklyGross: weeklyGross,
      monthlyWorkHours: monthlyWorkHours,
      monthlyHolidayHours: monthlyHolidayHours,
      monthlyTotalHours: monthlyTotalHours,
      monthlyScheduledPay: monthlyScheduledPay,
      monthlyHolidayPay: monthlyHolidayPay,
      monthlyExtraPay: monthlyExtraPay,
      monthlyGross: monthlyGross,
      annualGross: monthlyGross * 12,
      tax: tax,
      weeklyNet: weeklyNet,
      monthlyNet: monthlyNet,
      belowMinWage: belowMinWage,
      wageGapToMin: wage - MIN_WAGE,
      holidaySharePct: holidaySharePct,
      holidayIncludedWage: holidayIncludedWage,
      effectiveHourlyWage: effectiveHourlyWage,
      weeksPerMonth: WEEKS_PER_MONTH
    };
  }

  /**
   * 2027 최저임금 · 수습 3개월 90% 감액 간이 체크
   * @param {object} o { hourlyWage, contractOverYear, within3Months, simpleLabor }
   * @returns {object|null} hourlyWage 가 없으면 null
   */
  function checkMinimumWage(o) {
    o = o || {};
    var wage = toAmount(o.hourlyWage);
    if (wage <= 0) return null;

    var tenure = o.contractOverYear === true;     // 1년 이상 기간을 정한 근로계약
    var period = o.within3Months === true;        // 수습 시작일부터 3개월 이내
    var simple = o.simpleLabor === true;          // 단순노무업무(대분류 9) 종사

    var eligibleReduction = tenure && period && !simple;
    var blocks = [];
    if (!tenure) blocks.push('tenure');
    if (!period) blocks.push('period');
    if (simple) blocks.push('simple');

    var applicableMinWage = eligibleReduction ? PROBATION_MIN_WAGE : MIN_WAGE;
    var status;
    if (wage >= MIN_WAGE) status = 'ok';
    else if (eligibleReduction && wage >= PROBATION_MIN_WAGE) status = 'ok_probation';
    else status = 'below';

    var gapPerHour = status === 'below' ? applicableMinWage - wage : 0;
    var gapMonthly = gapPerHour * MONTHLY_HOURS;

    return {
      status: status,                          // ok | ok_probation | below
      hourlyWage: wage,
      standardMinWage: MIN_WAGE,               // 10,700
      probationMinWage: PROBATION_MIN_WAGE,     // 9,630
      applicableMinWage: applicableMinWage,     // 이에게 적용되는 최저시급
      eligibleReduction: eligibleReduction,
      tenure: tenure,
      period: period,
      simpleLabor: simple,
      blocks: blocks,
      gapPerHour: gapPerHour,
      gapMonthly: gapMonthly,
      wageGapToStandard: wage - MIN_WAGE,
      meetsStandard: wage >= MIN_WAGE,
      meetsProbation: wage >= PROBATION_MIN_WAGE,
      myMonthly209: wage * MONTHLY_HOURS,
      requiredMonthly: applicableMinWage * MONTHLY_HOURS,
      holidayIncludedWage: Math.round(wage * HOLIDAY_INCLUDED_RATIO * 100) / 100
    };
  }

  /* =========================================================
     유입 경로(?ref=·utm_*) → 크몽 CTA UTM 자동 부착
     개인정보 수집 0 · 서버 전송 없음 · sessionStorage에만 임시 저장
     ========================================================= */
  var ATTR_CAMPAIGN = 'parttime_wage_2027';
  var REF_MAP = {
    thread_0101:  { source: 'threads', medium: 'thread_0101' },
    thread_wage:  { source: 'threads', medium: 'thread_wage' },
    thread_holiday: { source: 'threads', medium: 'thread_holiday' },
    threads:      { source: 'threads', medium: 'organic' },
    threads_bio:  { source: 'threads', medium: 'bio' },
    kin:          { source: 'naver_kin', medium: 'answer' },
    kin_0102:     { source: 'naver_kin', medium: 'answer_0102' },
    slack:        { source: 'slack', medium: 'internal' }
  };

  function cleanParam(v, max) {
    if (!v) return '';
    v = String(v).trim().toLowerCase().replace(/[^a-z0-9_\-]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
    return v.slice(0, max || 40);
  }

  function parseSearch(search) {
    var out = {};
    var s = String(search || '');
    if (s.charAt(0) === '?') s = s.slice(1);
    if (!s) return out;
    s.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = i === -1 ? kv : kv.slice(0, i);
      var v = i === -1 ? '' : kv.slice(i + 1);
      try { k = decodeURIComponent(k.replace(/\+/g, ' ')); v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { /* noop */ }
      out[k] = v;
    });
    return out;
  }

  /* URL 검색어·저장값(JSON)에서 유입 속성 결정 (순수 함수) */
  function resolveAttribution(search, savedJson) {
    var q = parseSearch(search);
    var ref = cleanParam(q.ref, 40);
    var us = cleanParam(q.utm_source, 40);
    var um = cleanParam(q.utm_medium, 40);
    var uc = cleanParam(q.utm_campaign, 40);
    if (ref || us || um || uc) {
      var mapped = ref && REF_MAP[ref] ? REF_MAP[ref] : null;
      return {
        ref: ref,
        source: us || (mapped ? mapped.source : (ref || 'direct')),
        medium: um || (mapped ? mapped.medium : (ref ? 'referral' : 'organic')),
        campaign: uc || ATTR_CAMPAIGN
      };
    }
    if (savedJson) {
      try {
        var saved = typeof savedJson === 'string' ? JSON.parse(savedJson) : savedJson;
        if (saved && (saved.ref || saved.source)) {
          return {
            ref: cleanParam(saved.ref, 40),
            source: cleanParam(saved.source, 40) || 'direct',
            medium: cleanParam(saved.medium, 40) || 'organic',
            campaign: cleanParam(saved.campaign, 40) || ATTR_CAMPAIGN
          };
        }
      } catch (e) { /* noop */ }
    }
    return { ref: '', source: 'direct', medium: 'organic', campaign: ATTR_CAMPAIGN };
  }

  var CTA_BASE = {
    t7: 'https://www.postype.com/@lacointechnote/post/24091010'
  };

  function buildCtaUrl(id, place, attr) {
    var cid = cleanParam(id, 20);
    var plc = cleanParam(place, 20) || 'cta';
    var a = attr || { source: 'direct', medium: 'organic', campaign: ATTR_CAMPAIGN };
    var base = CTA_BASE[cid] || ('https://kmong.com/gig/' + cid);
    return base +
      '?utm_source=' + encodeURIComponent(a.source) +
      '&utm_medium=' + encodeURIComponent(a.medium) +
      '&utm_campaign=' + encodeURIComponent(a.campaign) +
      '&utm_content=' + encodeURIComponent(cid + '_' + plc);
  }

  return {
    YEAR: YEAR,
    ASOF: ASOF,
    MIN_WAGE: MIN_WAGE,
    MIN_WAGE_MONTHLY: MIN_WAGE_MONTHLY,
    MONTHLY_HOURS: MONTHLY_HOURS,
    MIN_WAGE_2026: MIN_WAGE_2026,
    PROBATION_RATE: PROBATION_RATE,
    PROBATION_MONTHS: PROBATION_MONTHS,
    PROBATION_CONTRACT_MONTHS: PROBATION_CONTRACT_MONTHS,
    PROBATION_MIN_WAGE: PROBATION_MIN_WAGE,
    PROBATION_MONTHLY: PROBATION_MONTHLY,
    WEEK_LIMIT_HOURS: WEEK_LIMIT_HOURS,
    WEEK_FULL_HOURS: WEEK_FULL_HOURS,
    HOLIDAY_HOURS_MAX: HOLIDAY_HOURS_MAX,
    WEEKS_PER_MONTH: WEEKS_PER_MONTH,
    DAILY_STANDARD_HOURS: DAILY_STANDARD_HOURS,
    PREMIUM_OVERTIME: PREMIUM_OVERTIME,
    PREMIUM_NIGHT: PREMIUM_NIGHT,
    NIGHT_START_HOUR: NIGHT_START_HOUR,
    NIGHT_END_HOUR: NIGHT_END_HOUR,
    PREMIUM_MIN_WORKERS: PREMIUM_MIN_WORKERS,
    RATES_2027: RATES_2027,
    RATES_2026: RATES_2026,
    PENSION_MIN: PENSION_MIN,
    PENSION_MAX: PENSION_MAX,
    HEALTH_MAX_WORKER: HEALTH_MAX_WORKER,
    MIN_HOURS_FOR_PENSION_HEALTH: MIN_HOURS_FOR_PENSION_HEALTH,
    EMPLOY_INSURANCE_MIN_PAY: EMPLOY_INSURANCE_MIN_PAY,
    WITHHOLDING_RATE: WITHHOLDING_RATE,
    HOLIDAY_INCLUDED_RATIO: HOLIDAY_INCLUDED_RATIO,
    ATTR_CAMPAIGN: ATTR_CAMPAIGN,
    REF_MAP: REF_MAP,
    floorWon: floorWon,
    floor10: floor10,
    roundWon: roundWon,
    round2: round2,
    toAmount: toAmount,
    toHours: toHours,
    toDays: toDays,
    holidayHoursFor: holidayHoursFor,
    calcInsurance2027: calcInsurance2027,
    calculatePay: calculatePay,
    checkMinimumWage: checkMinimumWage,
    cleanParam: cleanParam,
    parseSearch: parseSearch,
    resolveAttribution: resolveAttribution,
    buildCtaUrl: buildCtaUrl
  };
});
