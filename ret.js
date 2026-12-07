// 주식 수익률 계산 — 확인일 2026-12-07
// 매도 세금(증권거래세법 시행령 5조, 2026-01-01 시행): 코스피 0.05% + 농어촌특별세 0.15% = 0.20%, 코스닥 0.20%, 코넥스 0.10%, 해외주식 0(현지 세금·SEC fee는 수수료 칸에)
// 해외주식 양도세: 소득세법 103조(기본공제 연 250만원)·104조(20%) + 지방소득세 2% = 22%
var SELL_TAX = { kospi: 0.002, kosdaq: 0.002, konex: 0.001, overseas: 0 };
// buy·sell = 주당 가격, q = 수량, f = 매수·매도 각각 수수료율, t = 매도 세율
function trade(buy, sell, q, f, t) {
  var buyAmt = buy * q, sellAmt = sell * q, buyFee = buyAmt * f, sellFee = sellAmt * f, tax = sellAmt * t;
  var cost = buyAmt + buyFee, net = sellAmt - sellFee - tax - cost;
  return { buyAmt: buyAmt, sellAmt: sellAmt, buyFee: buyFee, sellFee: sellFee, tax: tax, cost: cost,
    gross: sellAmt - buyAmt, grossRate: buy ? sell / buy - 1 : 0, net: net, netRate: cost ? net / cost : 0 };
}
// 수수료·세금까지 내고 순수익률 r이 되는 매도가 (r=0 본전, r<0 손절가)
function targetPrice(buy, f, t, r) { return buy * (1 + f) * (1 + r) / (1 - f - t); }
// 보유 days일 동안 수익률 r → 연 환산(복리)
function annualize(r, days) { return days > 0 && r > -1 ? Math.pow(1 + r, 365 / days) - 1 : NaN; }
// 손실률 L(양수) → 본전까지 필요한 상승률
function recover(L) { return 1 / (1 - L) - 1; }
// 해외주식 연간 순양도차익(원) → 양도세(국세 20% + 지방 2%)
function overseasTax(gain) { var base = Math.max(0, gain - 2500000); return { base: base, national: base * 0.2, local: base * 0.02, total: base * 0.22 }; }
if (typeof module !== 'undefined') module.exports = { trade: trade, targetPrice: targetPrice, annualize: annualize, recover: recover, overseasTax: overseasTax, SELL_TAX: SELL_TAX };

// 검증: node ret.js
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert'), near = function (x, y, e) { a.ok(Math.abs(x - y) <= (e || 1e-6), x + ' != ' + y); };
  // 수수료·세금 0: 10,000→11,000원 100주 → +100,000원, +10%
  var x = trade(10000, 11000, 100, 0, 0); near(x.net, 100000); near(x.netRate, 0.1); near(x.grossRate, 0.1);
  // 코스피 70,000→77,000원 10주, 수수료 0.015%, 거래세 0.20%: 매수 700,105 / 매도 770,000−115.5−1,540 → 순손익 68,239.5, 9.747%
  x = trade(70000, 77000, 10, 0.00015, SELL_TAX.kospi);
  near(x.buyFee, 105); near(x.sellFee, 115.5); near(x.tax, 1540); near(x.net, 68239.5); near(x.netRate, 68239.5 / 700105);
  a.ok(x.netRate < x.grossRate); // 비용 때문에 10%보다 낮다
  // 본전 매도가: 70,000×1.00015/0.99785 ≈ 70,155.8원, 그 값에 팔면 순손익 0
  var be = targetPrice(70000, 0.00015, 0.002, 0); near(be, 70000 * 1.00015 / 0.99785); near(trade(70000, be, 10, 0.00015, 0.002).net, 0, 1e-6);
  // 목표 +10%·손절 −5% 매도가에 팔면 순수익률이 정확히 그 값
  [0.1, -0.05, 0.3].forEach(function (r) { near(trade(70000, targetPrice(70000, 0.00015, 0.002, r), 7, 0.00015, 0.002).netRate, r, 1e-12); });
  // 물타기 계산기와 같은 숫자: 평단 9,000·20주, 9,900원 매도, 코스피 → 17,547.3원
  near(trade(9000, 9900, 20, 0.00015, SELL_TAX.kospi).net, 17547.3, 0.01);
  // 연 환산: 1년 10% → 10%, 반년(182.5일) 10% → 21%, 2년 21% → 10%
  near(annualize(0.1, 365), 0.1); near(annualize(0.1, 182.5), 0.21); near(annualize(0.21, 730), 0.1);
  a.ok(isNaN(annualize(0.1, 0)));
  // 손실 회복: −20% → +25%, −50% → +100%
  near(recover(0.2), 0.25); near(recover(0.5), 1);
  // 해외 양도세: 1,000만 → (1,000만−250만)×22% = 165만, 200만 → 0, 3,250만 → 660만(국세 600만+지방 60만)
  near(overseasTax(10000000).total, 1650000); a.strictEqual(overseasTax(2000000).total, 0);
  var o = overseasTax(32500000); near(o.total, 6600000); near(o.national, 6000000); near(o.local, 600000);
  a.strictEqual(SELL_TAX.kospi, 0.0005 + 0.0015); a.strictEqual(SELL_TAX.kosdaq, 0.002); a.strictEqual(SELL_TAX.konex, 0.001);
  console.log('ok 주식 수익률 검증 통과');
}
