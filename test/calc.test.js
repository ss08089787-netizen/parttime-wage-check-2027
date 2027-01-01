/* =========================================================
   2027 주휴수당·알바 급여 10초 계산기 — calc.js 단위 테스트 (Node.js, 의존성 0)
   실행:  node test/calc.test.js
   ========================================================= */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const C = require(path.join(__dirname, '..', 'calc.js'));

let passed = 0;
let failed = 0;
const results = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    results.push({ ok: true, name });
  } catch (err) {
    failed++;
    results.push({ ok: false, name, err });
  }
}
function near(actual, expected, eps) {
  assert.ok(Math.abs(actual - expected) <= (eps === undefined ? 1e-6 : eps), actual + ' !≈ ' + expected);
}

/* ---------- 상수 검증 ---------- */
test('상수: 2027 최저임금 10,700원 · 월 2,236,300원(209시간) · 수습 9,630원 · 월 2,012,670원', () => {
  assert.equal(C.YEAR, 2027);
  assert.equal(C.ASOF, '2027-01-01');
  assert.equal(C.MIN_WAGE, 10700);
  assert.equal(C.MIN_WAGE_MONTHLY, 2236300);
  assert.equal(C.MONTHLY_HOURS, 209);
  assert.equal(C.MIN_WAGE * C.MONTHLY_HOURS, 2236300);
  assert.equal(C.PROBATION_MIN_WAGE, 9630);
  assert.equal(C.PROBATION_MONTHLY, 2012670);
  assert.equal(C.PROBATION_MIN_WAGE * C.MONTHLY_HOURS, 2012670);
  assert.equal(C.PROBATION_RATE, 0.9);
  assert.equal(C.PROBATION_MONTHS, 3);
  assert.equal(C.PROBATION_CONTRACT_MONTHS, 12);
});

test('상수: 주휴 기준(15시간·40시간·최대 8시간) · 가산율 50% · 야간 22~06시 · 5인 이상', () => {
  assert.equal(C.WEEK_LIMIT_HOURS, 15);
  assert.equal(C.WEEK_FULL_HOURS, 40);
  assert.equal(C.HOLIDAY_HOURS_MAX, 8);
  assert.equal(C.DAILY_STANDARD_HOURS, 8);
  assert.equal(C.PREMIUM_OVERTIME, 0.5);
  assert.equal(C.PREMIUM_NIGHT, 0.5);
  assert.equal(C.NIGHT_START_HOUR, 22);
  assert.equal(C.NIGHT_END_HOUR, 6);
  assert.equal(C.PREMIUM_MIN_WORKERS, 5);
  near(C.WEEKS_PER_MONTH, 365 / 84, 1e-12);
  near(C.WEEKS_PER_MONTH, 4.345238, 1e-6);
  assert.equal(C.HOLIDAY_INCLUDED_RATIO, 1.2);
});

test('상수: 2027년 4대보험 근로자 부담 (국민연금 5.0% · 건강 3.595% · 장기요양 건보료×13.90% · 고용 1.0%)', () => {
  assert.equal(C.RATES_2027.pension, 0.05);
  assert.equal(C.RATES_2027.health, 0.03595);
  assert.equal(C.RATES_2027.ltcOfHealth, 0.139);
  near(C.RATES_2027.ltc, 0.009994, 1e-9);
  assert.equal(C.RATES_2027.employ, 0.01);
  assert.equal(C.RATES_2026.pension, 0.0475);
  assert.equal(C.RATES_2026.ltcOfHealth, 0.1314);
  assert.equal(C.RATES_2026.employ, 0.009);
  assert.equal(C.PENSION_MIN, 410000);
  assert.equal(C.PENSION_MAX, 6590000);
  assert.equal(C.HEALTH_MAX_WORKER, 4715790);
  assert.equal(C.MIN_HOURS_FOR_PENSION_HEALTH, 60);
  assert.equal(C.EMPLOY_INSURANCE_MIN_PAY, 800000);
  assert.equal(C.WITHHOLDING_RATE, 0.033);
});

/* ---------- 주휴시간 산정 ---------- */
test('주휴시간: 주 15시간 경계 — 14.99시간 0 · 15시간 3시간', () => {
  assert.equal(C.holidayHoursFor(14.99, 5), 0);
  assert.equal(C.holidayHoursFor(14, 5), 0);
  assert.equal(C.holidayHoursFor(15, 5), 3);
  assert.equal(C.holidayHoursFor(15, 3), 3);
});

test('주휴시간: 1~5일 근무 — 주 근로시간 ÷ 5 (20→4 · 25→5 · 30→6 · 35→7 · 40→8)', () => {
  assert.equal(C.holidayHoursFor(16, 2), 3.2);
  assert.equal(C.holidayHoursFor(20, 5), 4);
  assert.equal(C.holidayHoursFor(25, 5), 5);
  assert.equal(C.holidayHoursFor(30, 5), 6);
  assert.equal(C.holidayHoursFor(35, 5), 7);
  assert.equal(C.holidayHoursFor(40, 5), 8);
  assert.equal(C.holidayHoursFor(30, 4), 6);
});

test('주휴시간: 주 40시간 초과는 40시간 상한 → 최대 8시간 (45·48·50시간 → 8)', () => {
  assert.equal(C.holidayHoursFor(45, 5), 8);
  assert.equal(C.holidayHoursFor(48, 5), 8);
  assert.equal(C.holidayHoursFor(50, 5), 8);
});

test('주휴시간: 주 6~7일 근무 — 1일 평균 소정근로시간(대법원 2025.8.14. 선고 2022다291153)', () => {
  assert.equal(C.holidayHoursFor(30, 6), 5);      // 5시간 × 6일 → 5시간
  assert.equal(C.holidayHoursFor(36, 6), 6);      // 6시간 × 6일 → 6시간
  assert.equal(C.holidayHoursFor(48, 6), 8);      // 8시간 × 6일 → 8시간
  assert.equal(C.holidayHoursFor(28, 7), 4);      // 4시간 × 7일 → 4시간
  assert.equal(C.holidayHoursFor(56, 7), 8);      // 8시간 × 7일 → 최대 8시간
  assert.equal(C.holidayHoursFor(21, 7), 3);      // 3시간 × 7일 → 3시간 (15시간 이상)
});

/* ---------- 주휴수당·주급·월급 ---------- */
test('기본: 최저시급 10,700 · 하루 8시간 · 주 5일 → 주휴 8시간 85,600원 · 주급 513,600원 · 월 2,231,714원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5 });
  assert.equal(r.weeklyScheduledHours, 40);
  assert.equal(r.holidayEligible, true);
  assert.equal(r.holidayHours, 8);
  assert.equal(r.weeklyScheduledPay, 428000);
  assert.equal(r.weeklyHolidayPay, 85600);
  assert.equal(r.weeklyGross, 513600);
  assert.equal(r.monthlyHolidayPay, 371952);
  assert.equal(r.monthlyGross, 2231714);
  assert.equal(r.holidayIncludedWage, 12840);
  assert.equal(r.effectiveHourlyWage, 12840);
  assert.equal(r.holidaySharePct, 16.7);
  assert.equal(r.belowMinWage, false);
  near(r.monthlyWorkHours, 173.81, 0.001);
  near(r.monthlyHolidayHours, 34.76, 0.001);
  near(r.monthlyTotalHours, 208.57, 0.001);
});

test('주 20시간(4시간×5일): 주휴 4시간 42,800원 · 주급 256,800원 · 월 1,115,857원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 4, daysPerWeek: 5 });
  assert.equal(r.weeklyScheduledHours, 20);
  assert.equal(r.holidayHours, 4);
  assert.equal(r.weeklyHolidayPay, 42800);
  assert.equal(r.weeklyGross, 256800);
  assert.equal(r.monthlyGross, 1115857);
  assert.equal(r.holidayIncludedWage, 12840);
});

test('주 15시간 경계(5시간×3일): 주휴 3시간 32,100원 · 주급 192,600원 · 월 836,893원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 5, daysPerWeek: 3 });
  assert.equal(r.weeklyScheduledHours, 15);
  assert.equal(r.holidayEligible, true);
  assert.equal(r.holidayHours, 3);
  assert.equal(r.weeklyHolidayPay, 32100);
  assert.equal(r.weeklyGross, 192600);
  assert.equal(r.monthlyGross, 836893);
});

test('주 15시간 미만(4시간×3일=12시간): 주휴수당 0원 · 주급은 소정근로분 128,400원만', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 4, daysPerWeek: 3 });
  assert.equal(r.weeklyScheduledHours, 12);
  assert.equal(r.holidayEligible, false);
  assert.equal(r.holidayHours, 0);
  assert.equal(r.weeklyHolidayPay, 0);
  assert.equal(r.weeklyGross, 128400);
  assert.equal(r.monthlyHolidayPay, 0);
  assert.equal(r.holidaySharePct, 0);
  assert.equal(r.holidayIncludedWage, 10700);
});

test('시급 12,000 · 하루 6시간 · 주 5일(30시간): 주휴 6시간 72,000원 · 주급 432,000원 · 월 1,877,143원', () => {
  const r = C.calculatePay({ hourlyWage: 12000, hoursPerDay: 6, daysPerWeek: 5 });
  assert.equal(r.holidayHours, 6);
  assert.equal(r.weeklyHolidayPay, 72000);
  assert.equal(r.weeklyScheduledPay, 360000);
  assert.equal(r.weeklyGross, 432000);
  assert.equal(r.monthlyGross, 1877143);
  assert.equal(r.holidayIncludedWage, 14400);
});

test('주 6일(8시간×6일): 주휴 8시간 85,600원 · 주급 599,200원 · 월 2,603,666원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 6 });
  assert.equal(r.weeklyScheduledHours, 48);
  assert.equal(r.holidayHours, 8);
  assert.equal(r.weeklyScheduledPay, 513600);
  assert.equal(r.weeklyHolidayPay, 85600);
  assert.equal(r.weeklyGross, 599200);
  assert.equal(r.monthlyGross, 2603666);
});

test('주 6일(5시간×6일=30시간): 주휴 5시간 53,500원 (40시간 공식 6시간이 아님)', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 5, daysPerWeek: 6 });
  assert.equal(r.holidayHours, 5);
  assert.equal(r.weeklyHolidayPay, 53500);
  assert.equal(r.weeklyGross, 374500);
  assert.equal(r.monthlyGross, 1627291);
});

test('주 7일(4시간×7일=28시간): 주휴 4시간 42,800원 · 주급 342,400원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 4, daysPerWeek: 7 });
  assert.equal(r.weeklyScheduledHours, 28);
  assert.equal(r.holidayHours, 4);
  assert.equal(r.weeklyHolidayPay, 42800);
  assert.equal(r.weeklyGross, 342400);
  assert.equal(r.monthlyGross, 1487809);
});

test('주 2일(8시간×2일=16시간): 주휴시간 3.2시간 · 주휴수당 34,240원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 2 });
  assert.equal(r.weeklyScheduledHours, 16);
  assert.equal(r.holidayHours, 3.2);
  assert.equal(r.weeklyHolidayPay, 34240);
  assert.equal(r.weeklyGross, 205440);
});

test('소수 시간(7.5시간×4일=30시간): 주휴 6시간 64,200원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 7.5, daysPerWeek: 4 });
  assert.equal(r.weeklyScheduledHours, 30);
  assert.equal(r.holidayHours, 6);
  assert.equal(r.weeklyHolidayPay, 64200);
  assert.equal(r.weeklyScheduledPay, 321000);
  assert.equal(r.weeklyGross, 385200);
});

/* ---------- 연장·야간 가산 ---------- */
test('연장 4시간(5인 이상): 시급×1.5 → 64,200원(가산 21,400) · 주급 577,800원 · 월 2,510,678원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5, overtimeHours: 4, fiveOrMore: true });
  assert.equal(r.overtimeBasePay, 42800);
  assert.equal(r.overtimePremium, 21400);
  assert.equal(r.overtimePay, 64200);
  assert.equal(r.weeklyExtraPay, 64200);
  assert.equal(r.weeklyGross, 577800);
  assert.equal(r.monthlyGross, 2510678);
  assert.equal(r.effectiveHourlyWage, 14445);
  assert.equal(r.weeklyPremiumNotApplied, false);
});

test('연장 4시간(5인 미만): 가산 없음 → 근로시간분 42,800원만 · 안내 플래그', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5, overtimeHours: 4, fiveOrMore: false });
  assert.equal(r.overtimePremium, 0);
  assert.equal(r.overtimePay, 42800);
  assert.equal(r.weeklyGross, 556400);
  assert.equal(r.weeklyPremiumNotApplied, true);
});

test('야간 8시간(5인 이상): 50%만 가산 → 42,800원 · 주급 556,400원 · 월 2,417,690원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5, nightHours: 8, fiveOrMore: true });
  assert.equal(r.nightPremium, 42800);
  assert.equal(r.weeklyExtraPay, 42800);
  assert.equal(r.weeklyGross, 556400);
  assert.equal(r.monthlyGross, 2417690);
});

test('야간 8시간(5인 미만): 야간 가산 0원 · 플래그', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5, nightHours: 8, fiveOrMore: false });
  assert.equal(r.nightPremium, 0);
  assert.equal(r.weeklyGross, 513600);
  assert.equal(r.weeklyPremiumNotApplied, true);
});

test('연장 4시간 + 야간 4시간(5인 이상): 64,200 + 21,400 = 85,600원 · 주급 599,200원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5, overtimeHours: 4, nightHours: 4, fiveOrMore: true });
  assert.equal(r.overtimePay, 64200);
  assert.equal(r.nightPremium, 21400);
  assert.equal(r.weeklyExtraPay, 85600);
  assert.equal(r.weeklyGross, 599200);
  assert.equal(r.monthlyExtraPay, 371952);
});

/* ---------- 세금 · 4대보험 ---------- */
test('세금 옵션 없음: 공제 0원 · 실수령 = 세전', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5, taxMode: 'none' });
  assert.equal(r.tax.monthly, 0);
  assert.equal(r.tax.weekly, 0);
  assert.equal(r.monthlyNet, 2231714);
  assert.equal(r.weeklyNet, 513600);
});

test('3.3% 원천징수: 월 73,646원 · 주 16,948원 공제 → 월 실수령 2,158,068원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5, taxMode: 'withholding33' });
  assert.equal(r.tax.mode, 'withholding33');
  assert.equal(r.tax.monthly, 73646);
  assert.equal(r.tax.weekly, 16948);
  assert.equal(r.monthlyNet, 2158068);
  assert.equal(r.tax.pension, 0);
});

test('4대보험 간이(최저시급 40시간): 국민연금 111,580 · 건강 80,230 · 장기요양 11,151 · 고용 22,310 = 225,271원', () => {
  const r = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5, taxMode: 'insurance4' });
  assert.equal(r.tax.mode, 'insurance4');
  assert.equal(r.tax.pension, 111580);
  assert.equal(r.tax.health, 80230);
  assert.equal(r.tax.ltc, 11151);
  assert.equal(r.tax.employ, 22310);
  assert.equal(r.tax.monthly, 225271);
  assert.equal(r.tax.ratePct, 10.09);
  assert.equal(r.tax.weekly, 51808);
  assert.equal(r.monthlyNet, 2006443);
  assert.equal(r.tax.pensionHealthApplied, true);
  assert.equal(r.tax.employApplied, true);
  assert.equal(r.tax.incomeTaxAssumedZero, true);
});

test('4대보험: 연장·야간 포함 12,000원 40시간 → 월 2,920,000원 · 공제 294,760원 · 실수령 2,625,240원', () => {
  const r = C.calculatePay({ hourlyWage: 12000, hoursPerDay: 8, daysPerWeek: 5, overtimeHours: 4, nightHours: 4, fiveOrMore: true, taxMode: 'insurance4' });
  assert.equal(r.monthlyGross, 2920000);
  assert.equal(r.tax.pension, 146000);
  assert.equal(r.tax.health, 104970);
  assert.equal(r.tax.ltc, 14590);
  assert.equal(r.tax.employ, 29200);
  assert.equal(r.tax.monthly, 294760);
  assert.equal(r.monthlyNet, 2625240);
});

test('4대보험: 주 15시간 미만 + 월 80만 원 미만 → 공제 0원 (국민연금·건강보험 적용 제외)', () => {
  const r = C.calculatePay({ hourlyWage: 15000, hoursPerDay: 3, daysPerWeek: 3, taxMode: 'insurance4' });
  assert.equal(r.weeklyScheduledHours, 9);
  assert.equal(r.monthlyGross, 586607);
  assert.equal(r.tax.monthly, 0);
  assert.equal(r.tax.pensionHealthApplied, false);
  assert.equal(r.tax.employApplied, false);
  assert.equal(r.monthlyNet, r.monthlyGross);
});

test('4대보험: 주 15시간 미만이어도 월 보수 80만 원 이상 → 고용보험 1.0%만 공제 (2027.1.1. 시행)', () => {
  const r = C.calculatePay({ hourlyWage: 15000, hoursPerDay: 7, daysPerWeek: 2, taxMode: 'insurance4' });
  assert.equal(r.weeklyScheduledHours, 14);
  assert.equal(r.holidayEligible, false);
  assert.equal(r.monthlyGross, 912500);
  assert.equal(r.tax.pensionHealthApplied, false);
  assert.equal(r.tax.pension, 0);
  assert.equal(r.tax.health, 0);
  assert.equal(r.tax.employApplied, true);
  assert.equal(r.tax.employ, 9120);
  assert.equal(r.tax.monthly, 9120);
});

test('4대보험: 고용보험 80만 원 경계 — 800,000원 8,000원 · 799,999원 0원', () => {
  const a = C.calcInsurance2027(800000, 40);
  assert.equal(a.employApplied, true);
  assert.equal(a.employ, 8000);
  const b = C.calcInsurance2027(799999, 40);
  assert.equal(b.employApplied, false);
  assert.equal(b.employ, 0);
});

test('4대보험: 주 15시간 경계 — 14.5시간은 국민연금·건강보험 제외, 15시간은 적용', () => {
  const a = C.calcInsurance2027(900000, 14.5);
  assert.equal(a.pensionHealthApplied, false);
  assert.equal(a.pension, 0);
  assert.equal(a.health, 0);
  assert.equal(a.employ, 9000);
  const b = C.calcInsurance2027(900000, 15);
  assert.equal(b.pensionHealthApplied, true);
  assert.equal(b.pension, 45000);
  assert.equal(b.health, 32350);
  assert.equal(b.ltc, 4496);
  assert.equal(b.employ, 9000);
  assert.equal(b.total, 90846);
});

test('4대보험: 국민연금 기준소득월액 하한 410,000원 → 월 300,000원도 연금 20,500원', () => {
  const a = C.calcInsurance2027(300000, 15);
  assert.equal(a.pension, 20500);
  assert.equal(a.employApplied, false);
  assert.equal(a.employ, 0);
});

test('4대보험: 국민연금 상한 6,590,000원 기준 → 연금 329,500원', () => {
  const a = C.calcInsurance2027(7000000, 40);
  assert.equal(a.pension, 329500);
  assert.equal(a.health, 251650);
  assert.equal(a.employ, 70000);
});

test('최저임금 미달 플래그: 10,000원 → belowMinWage true · 차이 −700원 / 10,700원 → false', () => {
  const a = C.calculatePay({ hourlyWage: 10000, hoursPerDay: 8, daysPerWeek: 5 });
  assert.equal(a.belowMinWage, true);
  assert.equal(a.wageGapToMin, -700);
  const b = C.calculatePay({ hourlyWage: 10700, hoursPerDay: 8, daysPerWeek: 5 });
  assert.equal(b.belowMinWage, false);
  assert.equal(b.wageGapToMin, 0);
});

/* ---------- 최저임금 · 수습 90% 체크 ---------- */
test('최저임금 체크: 시급 없으면 null', () => {
  assert.equal(C.checkMinimumWage({}), null);
  assert.equal(C.checkMinimumWage({ hourlyWage: 0 }), null);
  assert.equal(C.checkMinimumWage({ hourlyWage: 'abc' }), null);
});

test('최저임금 체크: 10,700원 → 충족 (수습 조건 없어도 최저임금 이상)', () => {
  const r = C.checkMinimumWage({ hourlyWage: 10700 });
  assert.equal(r.status, 'ok');
  assert.equal(r.applicableMinWage, 10700);
  assert.equal(r.gapPerHour, 0);
  assert.equal(r.belowMinWage === undefined, true);
});

test('수습 감액: 9,630원 + 1년 이상 계약 + 3개월 이내 + 단순노무 아님 → 수습 감액 충족', () => {
  const r = C.checkMinimumWage({ hourlyWage: 9630, contractOverYear: true, within3Months: true, simpleLabor: false });
  assert.equal(r.status, 'ok_probation');
  assert.equal(r.eligibleReduction, true);
  assert.equal(r.applicableMinWage, 9630);
  assert.equal(r.gapPerHour, 0);
  assert.deepEqual(r.blocks, []);
  assert.equal(r.meetsStandard, false);
  assert.equal(r.meetsProbation, true);
});

test('수습 감액: 9,630원인데 1년 미만 계약 → 최저임금 미달 (1,070원 · 월 223,630원 부족)', () => {
  const r = C.checkMinimumWage({ hourlyWage: 9630, contractOverYear: false, within3Months: true, simpleLabor: false });
  assert.equal(r.status, 'below');
  assert.equal(r.eligibleReduction, false);
  assert.equal(r.applicableMinWage, 10700);
  assert.equal(r.gapPerHour, 1070);
  assert.equal(r.gapMonthly, 223630);
  assert.deepEqual(r.blocks, ['tenure']);
  assert.equal(r.requiredMonthly, 2236300);
});

test('수습 감액: 9,630원인데 단순노무업무(대분류 9) → 감액 불가 · 최저임금 미달', () => {
  const r = C.checkMinimumWage({ hourlyWage: 9630, contractOverYear: true, within3Months: true, simpleLabor: true });
  assert.equal(r.status, 'below');
  assert.equal(r.eligibleReduction, false);
  assert.equal(r.gapPerHour, 1070);
  assert.deepEqual(r.blocks, ['simple']);
});

test('수습 감액: 3개월이 지났으면 → 감액 불가 · 최저임금 미달', () => {
  const r = C.checkMinimumWage({ hourlyWage: 9630, contractOverYear: true, within3Months: false, simpleLabor: false });
  assert.equal(r.status, 'below');
  assert.equal(r.eligibleReduction, false);
  assert.equal(r.gapPerHour, 1070);
  assert.deepEqual(r.blocks, ['period']);
});

test('수습 감액: 10,000원 + 요건 충족 → 수습 감액 범위 안(9,630 이상) → 충족', () => {
  const r = C.checkMinimumWage({ hourlyWage: 10000, contractOverYear: true, within3Months: true, simpleLabor: false });
  assert.equal(r.status, 'ok_probation');
  assert.equal(r.applicableMinWage, 9630);
  assert.equal(r.meetsStandard, false);
  assert.equal(r.meetsProbation, true);
  assert.equal(r.requiredMonthly, 2012670);
  assert.equal(r.myMonthly209, 2090000);
});

test('수습 감액: 10,000원 + 요건 미충족 → 최저임금 미달 (700원 · 월 146,300원 부족)', () => {
  const r = C.checkMinimumWage({ hourlyWage: 10000 });
  assert.equal(r.status, 'below');
  assert.equal(r.applicableMinWage, 10700);
  assert.equal(r.gapPerHour, 700);
  assert.equal(r.gapMonthly, 146300);
  assert.deepEqual(r.blocks, ['tenure', 'period']);
});

test('수습 감액: 9,000원 + 요건 충족 → 수습 하한 9,630원에도 미달 (630원 · 월 131,670원)', () => {
  const r = C.checkMinimumWage({ hourlyWage: 9000, contractOverYear: true, within3Months: true, simpleLabor: false });
  assert.equal(r.status, 'below');
  assert.equal(r.applicableMinWage, 9630);
  assert.equal(r.gapPerHour, 630);
  assert.equal(r.gapMonthly, 131670);
  assert.equal(r.requiredMonthly, 2012670);
});

test('수습 감액: 9,000원 + 요건 미충족 → 최저임금 10,700원 기준 1,700원 · 월 355,300원 부족', () => {
  const r = C.checkMinimumWage({ hourlyWage: 9000, contractOverYear: true, within3Months: false, simpleLabor: false });
  assert.equal(r.status, 'below');
  assert.equal(r.applicableMinWage, 10700);
  assert.equal(r.gapPerHour, 1700);
  assert.equal(r.gapMonthly, 355300);
  assert.deepEqual(r.blocks, ['period']);
});

test('수습 감액: 8,000원 + 요건 충족 → 9,630원에도 미달 (1,630원 · 월 340,670원)', () => {
  const r = C.checkMinimumWage({ hourlyWage: 8000, contractOverYear: true, within3Months: true, simpleLabor: false });
  assert.equal(r.status, 'below');
  assert.equal(r.applicableMinWage, 9630);
  assert.equal(r.gapPerHour, 1630);
  assert.equal(r.gapMonthly, 340670);
});

test('최저임금 체크: 12,000원 → 충족 · 주휴 포함 시급 14,400원 · 월 209시간 환산 2,508,000원', () => {
  const r = C.checkMinimumWage({ hourlyWage: 12000 });
  assert.equal(r.status, 'ok');
  assert.equal(r.wageGapToStandard, 1300);
  assert.equal(r.holidayIncludedWage, 14400);
  assert.equal(r.myMonthly209, 2508000);
});

/* ---------- 입력 정제 · 기본값 ---------- */
test('입력 정제: toAmount · toHours · toDays', () => {
  assert.equal(C.toAmount('10,700원'), 10700);
  assert.equal(C.toAmount(-5), 0);
  assert.equal(C.toAmount(null), 0);
  assert.equal(C.toHours('7.5시간', 24), 7.5);
  assert.equal(C.toHours('', 24), null);
  assert.equal(C.toHours('abc', 24), null);
  assert.equal(C.toHours(30, 24), 24);
  assert.equal(C.toHours(-1, 24), null);
  assert.equal(C.toDays('5일'), 5);
  assert.equal(C.toDays(9), 7);
  assert.equal(C.toDays(0), 1);
  assert.equal(C.toDays(''), null);
});

test('기본값: 하루 근무시간·주 근무일수를 빼면 8시간·5일로 계산', () => {
  const r = C.calculatePay({ hourlyWage: 10700 });
  assert.equal(r.hoursPerDay, 8);
  assert.equal(r.daysPerWeek, 5);
  assert.equal(r.weeklyGross, 513600);
});

test('하루 0시간: 대상 아님·0원 (예외 없이 0으로 반환)', () => {
  const r = C.calculatePay({ hourlyWage: '10,700', hoursPerDay: 0, daysPerWeek: 5 });
  assert.equal(r.weeklyScheduledHours, 0);
  assert.equal(r.holidayEligible, false);
  assert.equal(r.holidayHours, 0);
  assert.equal(r.weeklyGross, 0);
  assert.equal(r.monthlyGross, 0);
  assert.equal(r.holidayIncludedWage, 0);
  assert.equal(r.effectiveHourlyWage, 0);
});

test('시급 없음·0원 → null', () => {
  assert.equal(C.calculatePay({}), null);
  assert.equal(C.calculatePay({ hourlyWage: 0 }), null);
  assert.equal(C.calculatePay({ hourlyWage: '' }), null);
});

/* ---------- 유입 경로 · CTA UTM ---------- */
test('유입 속성: ?ref=thread_wage → threads / thread_wage / parttime_wage_2027', () => {
  const a = C.resolveAttribution('?ref=thread_wage', null);
  assert.equal(a.ref, 'thread_wage');
  assert.equal(a.source, 'threads');
  assert.equal(a.medium, 'thread_wage');
  assert.equal(a.campaign, 'parttime_wage_2027');
});

test('유입 속성: 직접 유입 → direct / organic · 저장값 재사용 · utm_* 직접 지정', () => {
  const d = C.resolveAttribution('', null);
  assert.equal(d.source, 'direct');
  assert.equal(d.medium, 'organic');
  assert.equal(d.ref, '');
  const saved = C.resolveAttribution('', JSON.stringify({ ref: 'kin', source: 'naver_kin', medium: 'answer', campaign: 'parttime_wage_2027' }));
  assert.equal(saved.source, 'naver_kin');
  assert.equal(saved.medium, 'answer');
  const u = C.resolveAttribution('?utm_source=instagram&utm_medium=story&utm_campaign=test', null);
  assert.equal(u.source, 'instagram');
  assert.equal(u.medium, 'story');
  assert.equal(u.campaign, 'test');
});

test('CTA URL: kmong.com/gig/{id} + utm 4종 + utm_content={id}_{위치}', () => {
  const a = C.resolveAttribution('?ref=thread_wage', null);
  const url = C.buildCtaUrl('1019958', 'calc_result', a);
  assert.equal(url, 'https://kmong.com/gig/1019958?utm_source=threads&utm_medium=thread_wage&utm_campaign=parttime_wage_2027&utm_content=1019958_calc_result');
  const url2 = C.buildCtaUrl('992409', 'min_result', null);
  assert.equal(url2, 'https://kmong.com/gig/992409?utm_source=direct&utm_medium=organic&utm_campaign=parttime_wage_2027&utm_content=992409_min_result');
});

/* ---------- 결과 출력 ---------- */
console.log('');
for (const r of results) {
  console.log((r.ok ? '  ✓ ' : '  ✗ ') + r.name);
  if (!r.ok) console.log('      ' + (r.err && r.err.message));
}
console.log('\n' + passed + '/' + (passed + failed) + ' 통과' + (failed ? ' · 실패 ' + failed : ''));
process.exit(failed ? 1 : 0);
