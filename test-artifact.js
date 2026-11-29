// 聖遺物重塑：驗證案例 + 精確計算 vs 蒙地卡羅比對
// 執行：node test-artifact.js
const E = require('./artifact-engine.js');

let fail = 0;
function check(name, got, want, tol = 1e-9) {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fail++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}：${(got * 100).toFixed(4)}% (預期 ${(want * 100).toFixed(4)}%)`);
}

// 1. 初始 3 詞條，保底 4 次，兩個選定詞條各 1 到 5 次 → 100%
check('初始3 保底4 選定各1到5次',
  E.exact({ init: 3, guarantee: 4, locked: [0, 1], accept: c => c[0] <= 5 && c[1] <= 5 }).success, 1);

// 2. 初始 4 詞條，保底 2 次，選定合計多跳 3 次以上 → 50% (保底不影響 3 次以上)
check('初始4 保底2 選定合計多跳>=3',
  E.exact({ init: 4, guarantee: 2, locked: [0, 1], accept: c => c[0] + c[1] - 2 >= 3 }).success, 0.5);

// 3. 初始 4 詞條，不選定，兩個詞條合計多跳 2 次以上 → 1 - (1+5)/32 = 81.25%
check('初始4 不選定 兩詞條合計多跳>=2',
  E.exact({ init: 4, guarantee: 0, locked: [0, 1], accept: c => c[0] + c[1] - 2 >= 2 }).success, 0.8125);

// 4. 初始 4 詞條，保底 2 次，選定合計多跳剛好 2 次 → P(Binom(5,1/2) <= 2) = 50%
check('初始4 保底2 選定合計多跳剛好2',
  E.exact({ init: 4, guarantee: 2, locked: [0, 1], accept: c => c[0] + c[1] - 2 === 2 }).success, 0.5);

// 5. 機率總和為 1
const all = E.exact({ init: 4, guarantee: 3, locked: [1, 2], accept: () => true });
check('機率總和', all.success, 1);

// 6. 精確 vs 蒙地卡羅 (30 萬次)
const cases = [
  { init: 4, guarantee: 0, locked: [0, 1], accept: c => c[0] >= 2 && c[1] >= 3 },
  { init: 4, guarantee: 3, locked: [0, 1], accept: c => c[0] >= 3 && c[2] <= 1 },
  { init: 3, guarantee: 2, locked: [2, 3], accept: c => c[2] + c[3] >= 5 },
  { init: 4, guarantee: 4, locked: [0, 3], accept: c => c[0] >= 2 && c[3] >= 2 },
];
const T = 300000;
cases.forEach((o, k) => {
  const want = E.exact(o).success;
  let ok = 0;
  for (let t = 0; t < T; t++) if (o.accept(E.simulateCounts(o))) ok++;
  check(`蒙地卡羅比對 #${k + 1}`, ok / T, want, 0.004);
});

// 7. 顯示值：遊戲取到小數點後兩位，畫面四捨五入 (使用者提供的檔位表)
const disp = (id, h) => E.fmtValue(id, h);
const eq = (name, got, want) => { const ok = got === want; if (!ok) fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}：${got} (預期 ${want})`); };
eq('暴擊傷害最低檔', disp('cd', 544), '5.4%');
eq('暴擊傷害全跳最高檔 7.77% × 6', disp('cd', 777 * 6), '46.6%');
eq('攻擊力最低檔', disp('atk', 1362), '14');
eq('生命值全跳最高檔 298.75 × 6', disp('hp', 29875 * 6), '1,793');
eq('暴擊傷害 5.44 + 5.44 + 6.22', disp('cd', 544 + 544 + 622), '17.1%');

// 8. 數值機率
check('暴擊傷害跳 5 次、初始隨機，到 46.6% (全部最高檔)', E.probAtLeast('cd', 5, null, 466), Math.pow(0.25, 6));
check('暴擊率跳 0 次、初始第十檔，到 3.9%', E.probAtLeast('cr', 0, 3, 39), 1);
check('暴擊率跳 1 次、初始第七檔，到 6.6% (只有 2.72 + 3.89 = 6.61)', E.probAtLeast('cr', 1, 0, 66), 0.25);
check('暴擊率跳 1 次、初始第七檔，到 5.8% (2.72 + 3.11 = 5.83 起)', E.probAtLeast('cr', 1, 0, 58), 0.75);
let tot = 0; E.valueDist('hp', 4, null).forEach(p => { tot += p; });
check('數值分布總和', tot, 1);

// 9. 數值條件 精確 vs 蒙地卡羅：初始 4 詞條，保底 2 次，暴擊率 (0) 與暴擊傷害 (1) 選定，暴傷至少 20%、暴擊至少 7%
{
  const ids = ['cr', 'cd'], tgt = [70, 200];
  const o = { init: 4, guarantee: 2, locked: [0, 1],
    weight: c => E.probAtLeast('cr', c[0] - 1, null, 70) * E.probAtLeast('cd', c[1] - 1, null, 200) };
  const want = E.exact(o).success;
  let ok = 0;
  for (let t = 0; t < T; t++) {
    const c = E.simulateCounts(o);
    let good = true;
    for (let i = 0; i < 2; i++) {
      let h = 0;
      for (let k = 0; k < c[i]; k++) h += E.rollValue(ids[i]);
      if (E.toDisp(ids[i], h) < tgt[i]) good = false;
    }
    if (good) ok++;
  }
  check('數值條件 蒙地卡羅比對', ok / T, want, 0.004);
}

// 10. 八成機率要重塑幾顆
eq('成功率 50%，八成要幾顆', E.trialsFor(0.5, 0.8), 3);
eq('成功率 80%，八成要幾顆', E.trialsFor(0.8, 0.8), 1);
eq('成功率 10%，八成要幾顆', E.trialsFor(0.1, 0.8), 16);

// 11. Enka 副詞條 ID 解碼：五星 40 個 ID 都要跟官方 affixes.json 一致 (詞條、檔位、數值)
{
  const D = require('./enka-data.js');
  const PROP = { hp: 2, hpp: 3, atk: 5, atkp: 6, def: 8, defp: 9, cr: 20, cd: 22, er: 23, em: 28 };
  let bad = 0;
  for (const [id, [prop, pos, val]] of Object.entries(D.affix5)) {
    const s = E.decodeAffix(id);
    const want = s && Math.round(val * (E.byId[s.stat].pct ? 10000 : 100));
    if (!s || PROP[s.stat] !== prop || s.tier !== pos - 1 || E.byId[s.stat].tiers[pos - 1] !== want) { bad++; console.log('  不一致', id, prop, pos, val); }
  }
  eq('Enka 五星副詞條 ID 解碼 (不一致的數量)', bad, 0);
  // 使用者實際的魈 (UID 900211203)：死之羽 (EQUIP_NECKLACE) 初始 3 詞條，攻擊力% 是 +4 新增的
  const plume = E.parseRelic([501224, 501202, 501234, 501061, 501222, 501202, 501203, 501221], 21);
  eq('死之羽 初始詞條數', plume.init, 3);
  eq('死之羽 詞條順序', plume.subs.map(x => x.stat).join(','), 'cd,cr,er,atkp');
  eq('死之羽 暴擊傷害顯示值', E.fmtValue('cd', plume.subs[0].total), '19.4%');
  eq('死之羽 暴擊傷害升級跳次數', plume.subs[0].rolls.length, 2);
  const sands = E.parseRelic([501231, 501204, 501222, 501023, 501223, 501224, 501224, 501222, 501231], 21);
  eq('時之沙 初始詞條數', sands.init, 4);
  eq('時之沙 暴擊傷害 35.0%', E.fmtValue('cd', sands.subs[2].total), '35.0%');
  eq('時之沙 暴擊傷害升級跳 4 次', sands.subs[2].rolls.length, 4);
  eq('時之沙 生命值 269', E.fmtValue('hp', sands.subs[3].total), '269');
}

// 12. 重塑方案 (reshapeOdds)
{
  const flower = E.parseRelic([501203, 501064, 501232, 501221, 501232, 501224, 501201, 501203, 501223], 21);
  eq('重塑方案 升級跳至少 0 次 → 100%', E.reshapeOdds(flower, [{ stat: 'cd', mode: 'cnt', n: 0 }], 2).p, 1);
  eq('重塑方案 沒有這個詞條', E.reshapeOdds(flower, [{ stat: 'em', mode: 'cnt', n: 1 }], 2).reason, 'missing');
  // 單一目標跟直接用 exact 算的一樣：暴傷 (第 4 個詞條) 選定，升級跳至少 2 次
  const want = E.exact({ init: 4, guarantee: 2, locked: [3, 0], accept: c => c[3] - 1 >= 2 }).success;
  check('重塑方案 暴傷至少跳 2 次 = exact', E.reshapeOdds(flower, [{ stat: 'cd', mode: 'cnt', n: 2 }], 2).p, want);
  // 數值目標 vs 蒙地卡羅：雙暴同時選定，暴擊至少 10.0%、暴傷至少 20.0%，初始那一檔保留
  const goals = [{ stat: 'cr', mode: 'val', target: 100 }, { stat: 'cd', mode: 'val', target: 200 }];
  const r = E.reshapeOdds(flower, goals, 2);
  const o = { init: 4, guarantee: 2, locked: r.lock };
  let ok = 0, sumCd = 0;
  for (let t = 0; t < T; t++) {
    const c = E.simulateCounts(o);
    let h0 = E.byId.cr.tiers[flower.subs[0].initTier], h3 = E.byId.cd.tiers[flower.subs[3].initTier];
    for (let k = 1; k < c[0]; k++) h0 += E.rollValue('cr');
    for (let k = 1; k < c[3]; k++) h3 += E.rollValue('cd');
    if (E.toDisp('cr', h0) >= 100 && E.toDisp('cd', h3) >= 200) ok++;
    sumCd += E.toDisp('cd', h3);
  }
  check('重塑方案 雙暴數值 蒙地卡羅比對', ok / T, r.p, 0.004);
  check('重塑方案 暴傷平均顯示值 蒙地卡羅比對', sumCd / T / 1000, r.avg[1] / 1000, 0.0005);
}

// 13. 重塑划不划算 (reshapeValue)：追提升 (數值比原本高就算) 與減少歪 (有用詞條的升級跳變多，而且數值比原本高)
{
  // 使用者的魈 (UID 900211203)，主要詞條：暴擊、暴傷、充能、攻擊%
  const W = { cr: 2, cd: 2, er: 2, atkp: 2 };
  const P = ids => E.parseRelic(ids, 21);
  const xiao = {
    生之花: P([501203, 501064, 501232, 501221, 501232, 501224, 501201, 501203, 501223]),
    死之羽: P([501224, 501202, 501234, 501061, 501222, 501202, 501203, 501221]),
    時之沙: P([501231, 501204, 501222, 501023, 501223, 501224, 501224, 501222, 501231]),
    空之杯: P([501202, 501222, 501234, 501053, 501221, 501204, 501224, 501054, 501203]),
    理之冠: P([501063, 501201, 501032, 501232, 501202, 501063, 501062, 501061, 501203]),
  };
  // 蒙地卡羅：重塑 T 次，回傳 { p 變好機率, exp 每次平均多幾個有效詞條 }
  const mc = (pr, WW, lock, mode, T) => {
    const w = pr.subs.map(s => WW[s.stat] || 0);
    const up0 = pr.subs.reduce((a, s, i) => a + w[i] * s.rolls.reduce((b, t) => b + E.RATIO[t], 0), 0);
    const now = pr.subs.reduce((a, s, i) => a + w[i] * s.rolls.length, 0);
    let ok = 0, sum = 0;
    for (let t = 0; t < T; t++) {
      const c = E.simulateCounts({ init: pr.init, guarantee: 2, locked: lock });
      let v = 0, cnt = 0;
      c.forEach((n, i) => { cnt += w[i] * (n - 1); for (let j = 1; j < n; j++) v += w[i] * E.RATIO[Math.floor(Math.random() * 4)]; });
      if (v > up0 && (mode !== 'count' || cnt > now)) { ok++; sum += v - up0; }
    }
    return { p: ok / T, exp: sum / T / E.UNIT };
  };
  // 每件、兩個模式都跟蒙地卡羅比對
  for (const k of Object.keys(xiao)) {
    for (const [mode, label] of [['tier', '追提升'], ['count', '減少歪']]) {
      const pr = xiao[k], r = E.reshapeValue(pr, W, 2, mode), m = mc(pr, W, r.lock, mode, 100000);
      check(`魈 ${k} ${label} 重塑變好機率 蒙地卡羅比對`, m.p, r.pUp, 0.006);
      check(`魈 ${k} ${label} 每次平均多幾個 蒙地卡羅比對`, m.exp, r.exp, 0.006);
      check(`魈 ${k} ${label} 變好機率 × 變好時平均多 = 每次平均多`, r.pUp * r.gain, r.exp, 1e-12);
    }
  }
  // 有次要詞條的也比對一次 (主要雙暴、次要攻擊%)
  {
    const W2 = { cr: 2, cd: 2, atkp: 1 };
    for (const mode of ['tier', 'count']) {
      const r = E.reshapeValue(xiao.生之花, W2, 2, mode), m = mc(xiao.生之花, W2, r.lock, mode, 200000);
      check(`魈 生之花 主要雙暴次要攻擊% ${mode} 變好機率 蒙地卡羅比對`, m.p, r.pUp, 0.004);
      check(`魈 生之花 主要雙暴次要攻擊% ${mode} 每次平均多幾個 蒙地卡羅比對`, m.exp, r.exp, 0.004);
    }
  }
  // 追提升不設門檻：死之羽升級跳全在主要詞條但檔位偏低 (80、70、80、90，平均 85)，4 次裡面比 320 高的機率 = 190/256
  const feather = E.reshapeValue(xiao.死之羽, W, 2, 'tier');
  check('追提升 魈 死之羽 沒歪但檔位偏低，變好機率 190/256', feather.pUp, 190 / 256);
  check('追提升 魈 死之羽 每次平均多 0.2610 個', feather.exp, 0.26103, 1e-5);
  // 使用者的例子：主要詞條雙暴，A (暴擊 1、暴傷 4，升級跳全在主要) 重塑不會變好，B (暴擊 2、暴傷 1、次要 1、沒用 1) 會
  const A = { ok: true, init: 4, level: 20, subs: [{ stat: 'cr', initTier: 3, rolls: [3] }, { stat: 'cd', initTier: 3, rolls: [3, 3, 3, 3] }, { stat: 'hp', initTier: 3, rolls: [] }, { stat: 'def', initTier: 3, rolls: [] }] };
  const B = { ok: true, init: 4, level: 20, subs: [{ stat: 'cr', initTier: 3, rolls: [3, 3] }, { stat: 'cd', initTier: 3, rolls: [3] }, { stat: 'atkp', initTier: 3, rolls: [3] }, { stat: 'hp', initTier: 3, rolls: [3] }] };
  const WA = { cr: 2, cd: 2, atkp: 1 };
  for (const mode of ['tier', 'count']) {
    const a = E.reshapeValue(A, WA, 2, mode);
    eq(`例子 A 主要詞條全滿而且都是最高檔，重塑不會變好 (${mode})`, [a.pUp, a.gain, a.exp, a.tries].join(), '0,0,0,Infinity');
    eq(`例子 B 重塑有機會變好 (${mode})`, E.reshapeValue(B, WA, 2, mode).pUp > 0, true);
  }
  eq('沒有主要或次要詞條', E.reshapeValue(xiao.生之花, { em: 2 }, 2).reason, 'none');
}

// 14. 減少歪模式、提升空間與重塑進度保底
{
  const W = { cr: 2, cd: 2, er: 2, atkp: 2 };
  const P = ids => E.parseRelic(ids, 21);
  eq('減少歪 魈 死之羽 升級跳全在主要詞條 → 0 (沒有歪)', E.reshapeValue(P([501224, 501202, 501234, 501061, 501222, 501202, 501203, 501221]), W, 2, 'count').pUp, 0);
  // 空之杯：攻擊歪一次，其他 4 次的檔位合計 360。5 次都不落在攻擊 (25%) 而且 5 次的檔位合計超過 360 (只有 350 和 360 不算，6/1024)
  const cup = E.reshapeValue(P([501202, 501222, 501234, 501053, 501221, 501204, 501224, 501054, 501203]), W, 2, 'count');
  check('減少歪 魈 空之杯 (攻擊歪一次) 變好 = 5 次都不落在攻擊，而且數值比原本高', cup.pUp, 0.25 * (1 - 6 / 1024));
  check('減少歪 魈 空之杯 變好時平均多 0.769 個', cup.gain, 0.7693, 1e-4);
  check('減少歪 魈 空之杯 有效詞條數 (照平均一跳算：暴擊 2.7 + 暴傷 2.5 + 充能 1.0 倍最高檔，÷ 0.85)', cup.total, 6.2 / 0.85, 1e-9);
  check('暴傷最高檔 7.77% 約 1.18 個詞條', E.byId.cd.tiers[3] / E.avgRoll('cd'), 1.176, 0.001);
  // 提升空間照數值算：同樣歪 1 次 (變好機率差不多)，其他 4 次全最低檔的拿回來之後多很多，全最高檔的只多一點
  const one = t => ({ ok: true, init: 4, level: 20, subs: [{ stat: 'cr', initTier: 2, rolls: [t, t] }, { stat: 'cd', initTier: 2, rolls: [t, t] }, { stat: 'atkp', initTier: 2, rolls: [] }, { stat: 'hp', initTier: 2, rolls: [t] }] });
  const W3 = { cr: 2, cd: 2, atkp: 2 };
  const lo = E.reshapeValue(one(0), W3, 2, 'count'), hi = E.reshapeValue(one(3), W3, 2, 'count');
  check('歪 1 次、其他 4 次全最低檔：變好機率 25%', lo.pUp, 0.25);
  check('歪 1 次、其他 4 次全最低檔：變好時平均多 (5 × 85 − 4 × 70) ÷ 85 個', lo.gain, (5 * 85 - 4 * 70) / 85, 1e-9);
  // 5 次的檔位合計要超過 400：每次比最低檔多 0 到 3 格，5 次合計至少 6 格的組合有 802/1024
  check('歪 1 次、其他 4 次全最高檔：變好機率 25% × 802/1024', hi.pUp, 0.25 * 802 / 1024);
  check('歪 1 次、其他 4 次全最高檔：變好時平均多 0.406 個', hi.gain, 0.4056, 1e-4);
  eq('提升空間：全最低檔的那件每次平均多得比較多', lo.exp > hi.exp * 5, true);
  // 歪越多提升空間越大：升級跳 5 次全歪的每次平均多，比歪 4 次的多 (以前兩件都是 100%、分不出來)
  const off = (a, b) => ({ ok: true, init: 4, level: 20, subs: [{ stat: 'cr', initTier: 2, rolls: Array(a).fill(1) }, { stat: 'cd', initTier: 2, rolls: Array(b).fill(2) }, { stat: 'hp', initTier: 2, rolls: Array(Math.min(3, 5 - a - b)).fill(1) }, { stat: 'def', initTier: 2, rolls: Array(Math.max(0, 2 - a - b)).fill(1) }] });
  const WC = { cr: 2, cd: 2 };
  const off5 = E.reshapeValue(off(0, 0), WC, 2, 'count'), off4 = E.reshapeValue(off(1, 0), WC, 2, 'count');
  check('升級跳 5 次全歪：一定變好', off5.pUp, 1);
  check('升級跳歪 4 次：一定變好', off4.pUp, 1);
  eq('升級跳 5 次全歪的提升空間比歪 4 次的大', off5.exp > off4.exp + 0.8, true);
  const seq = cost => { const st = { pts: 0, highs: 0 }, out = []; for (let i = 0; i < 18 / cost; i++) out.push(E.pityStep(st, cost)); return out.join(''); };
  eq('進度保底 每次 1 個：第 6、12 個高階，第 18 個諭告', seq(1), '222223222223222224');
  eq('進度保底 每次 2 個：第 3、6 次高階，第 9 次諭告', seq(2), '223223224');
}

// 15. 符合目標的條件抽樣 (sampleSuccess)
{
  // 極端：暴傷 6 次全最高檔 46.6%，用抽樣一定抽得到
  const o = { init: 4, guarantee: 2, locked: [0, 1] };
  const vals = [{ stat: 'cr', init: null, target: null }, { stat: 'cd', init: null, target: 466 }, { stat: 'atkp', init: null, target: null }, { stat: 'er', init: null, target: null }];
  const x = E.sampleSuccess(o, () => true, vals);
  eq('條件抽樣 暴傷 46.6% 的次數', x && x.counts[1], 6);
  eq('條件抽樣 暴傷 46.6% 的數值', x && E.fmtValue('cd', x.vals[1]), '46.6%');
  eq('條件抽樣 不可能時回傳 null', E.sampleSuccess(o, () => true, [vals[0], { stat: 'cd', init: null, target: 470 }, vals[2], vals[3]]), null);
  // 跟「一直重試直到符合」的分布比較：暴擊至少 7.0%、充能最多跳 1 次，看暴擊的平均次數
  const v2 = [{ stat: 'cr', init: 1, target: 70 }, { stat: 'cd', init: null, target: null }, { stat: 'atkp', init: null, target: null }, { stat: 'er', init: null, target: null }];
  const cnt = c => c[3] - 1 <= 1;
  let a = 0, na = 0, b = 0, nb = 0;
  for (let t = 0; t < 60000; t++) { const y = E.sampleSuccess(o, cnt, v2); a += y.counts[0]; na++; }
  while (nb < 60000) {
    const c = E.simulateCounts(o); if (!cnt(c)) continue;
    let h = E.byId.cr.tiers[1]; for (let k = 1; k < c[0]; k++) h += E.rollValue('cr');
    if (E.toDisp('cr', h) < 70) continue;
    b += c[0]; nb++;
  }
  check('條件抽樣 vs 重試 暴擊平均次數 (/10)', a / na / 10, b / nb / 10, 0.003);
}

// 16. 角色卡的詞條數 (rollCount)：數值 ÷ 平均一跳，固定值用白字換成等效百分比
{
  eq('平均一跳 暴傷 6.605%', E.avgRoll('cd'), 660.5);
  eq('平均一跳 攻擊% 4.955%', E.avgRoll('atkp'), 495.5);
  const n = E.rollCount([{ stat: 'cd', h: 660.5 }, { stat: 'atk', h: 3700 }, { stat: 'atkp', h: 410 }, { stat: 'hp', h: 26900 }, { stat: 'em', h: 1981.5 }],
    { hp: 13188, atk: 1063, def: 828 });
  check('一跳平均的暴傷 = 1 詞條 (/100)', n.cd / 100, 0.01);
  // 魈：攻擊 37 ÷ (1063 × 4.955%) ≈ 0.70，併進攻擊% 4.1% (0.83 詞條)
  check('固定攻擊 37 併進攻擊 (/100)', n.atkp / 100, (3700 / 1063 * 100 / 495.5 + 410 / 495.5) / 100, 1e-12);
  check('固定攻擊 37 約 0.70 詞條 (/100)', (3700 / 1063 * 100 / 495.5) / 100, 0.007025, 1e-5);
  check('固定生命 269 ÷ (13188 × 4.955%) (/100)', n.hpp / 100, 26900 / 13188 * 100 / 495.5 / 100, 1e-12);
  check('精通 19.815 = 1 詞條 (/100)', n.em / 100, 0.01, 1e-12);
  eq('固定值不會留在固定值的 id', n.atk === undefined && n.hp === undefined, true);
  eq('沒有白字時固定值不算', E.rollCount([{ stat: 'def', h: 2000 }], {}).defp, undefined);
}

// 17. 照重塑進度連續重塑，八成機率要幾顆 (trialsWithPity) vs 蒙地卡羅 80% 分位
{
  const opts = g => ({ init: 4, guarantee: g, locked: [0, 1], accept: c => c[0] + c[1] - 2 >= 4 });
  const pOf = {}; [2, 3, 4].forEach(g => { pOf[g] = E.exact(opts(g)).success; });
  check('合計多跳>=4 一般重塑單顆', pOf[2], 0.1875);
  check('合計多跳>=4 諭告重塑單顆', pOf[4], 1);
  for (const [pts, cost] of [[0, 2], [5, 2], [16, 2], [11, 1]]) {
    const k = E.trialsWithPity(pOf, pts, cost, 0.8), T = 100000, ks = [];
    for (let t = 0; t < T; t++) {
      const s = { pts: pts % 6, highs: Math.floor(pts / 6) };
      let n = 0;
      for (;;) { n++; const c = E.simulateCounts(opts(E.pityStep(s, cost))); if (c[0] + c[1] - 2 >= 4) break; }
      ks.push(n);
    }
    ks.sort((a, b) => a - b);
    check(`進度 ${pts}、每次 ${cost} 個塵，八成機率顆數 (/100)`, k / 100, ks[Math.ceil(T * 0.8) - 1] / 100, 0.01);
  }
  eq('不可能時是 Infinity', E.trialsWithPity({ 2: 0, 3: 0, 4: 0 }, 0, 2), Infinity);
}

// 18. 錯位選定 (compareLocks / bestLock)：詞條 0 暴擊率、1 暴擊傷害、2 攻擊力%、3 防禦力
{
  // 目標：雙暴合計至少跳 k 次，防禦一次都不能跳
  const crit = k => c => (c[0] + c[1] - 2 >= k && c[3] === 1 ? 1 : 0);
  const at = (list, lk) => list.find(x => x.locked[0] === lk[0] && x.locked[1] === lk[1]).p;
  const L = E.compareLocks({ init: 4, weight: crit(3) });
  check('一般重塑 常規 (暴率+暴傷) = 192/1024', at(L, [0, 1])[2], 192 / 1024);
  check('一般重塑 錯位 (暴率+攻擊) = 205/1024', at(L, [0, 2])[2], 205 / 1024);
  check('錯位多 13/1024 (7/1024 + 6/1024)', at(L, [0, 2])[2] - at(L, [0, 1])[2], 7 / 1024 + 6 / 1024);
  const b = E.bestLock(L, 2, [0, 1]);
  eq('一般重塑建議錯位 (暴率+攻擊，沒有權重時照卡片順序)', b.locked.join(','), '0,2');
  eq('暴傷+攻擊一樣好', b.ties.map(x => x.join(',')).join('|'), '1,2');
  eq('比目前好', b.better, true);
  // 同一個目標用「最多跳幾次」寫 (攻擊最多 2 次、防禦 0 次) 結果一樣
  const L2 = E.compareLocks({ init: 4, weight: c => (c[2] - 1 <= 2 && c[3] === 1 ? 1 : 0) });
  check('最多跳幾次的寫法 錯位一樣 205/1024', at(L2, [0, 2])[2], 205 / 1024);
  check('最多跳幾次的寫法 常規一樣 192/1024', at(L2, [0, 1])[2], 192 / 1024);
  // 高階重塑 (保底 3 次)：雙暴 >= 3 常規比較好，>= 4 錯位比較好；諭告重塑常規比較好
  check('高階 雙暴>=3 常規 31.25%', at(L, [0, 1])[3], 0.3125);
  check('高階 雙暴>=3 錯位 24.71%', at(L, [0, 2])[3], 253 / 1024);
  eq('高階 雙暴>=3 維持常規', E.bestLock(L, 3, [0, 1]).better, false);
  const L4 = E.compareLocks({ init: 4, weight: crit(4) });
  check('高階 雙暴>=4 常規 112/1024', at(L4, [0, 1])[3], 112 / 1024);
  check('高階 雙暴>=4 錯位 135/1024', at(L4, [0, 2])[3], 135 / 1024);
  eq('高階 雙暴>=4 建議錯位', E.bestLock(L4, 3, [0, 1]).locked.join(','), '0,2');
  check('諭告 雙暴>=3 常規 51.56%', at(L, [0, 1])[4], 528 / 1024);
  eq('諭告 雙暴>=3 維持常規', E.bestLock(L, 4, [0, 1]).better, false);
  // 只有雙暴有用 (攻擊、防禦都不能跳)：選哪個都一樣，不出提示
  const L0 = E.compareLocks({ init: 4, weight: c => (c[2] === 1 && c[3] === 1 ? 1 : 0) });
  check('只有兩個有用詞條 常規 1/32', at(L0, [0, 1])[2], 1 / 32);
  eq('只有兩個有用詞條 不換', E.bestLock(L0, 2, [0, 1]).better, false);
  // 只看雙暴次數 (沒有防禦限制)：六種都是 50%
  const Lf = E.compareLocks({ init: 4, weight: c => (c[0] + c[1] - 2 >= 3 ? 1 : 0) });
  eq('只看雙暴次數 六種都一樣', Lf.every(x => Math.abs(x.p[2] - 0.5) < 1e-12), true);
  // 最好的不一定是第 1 和第 3：1 主要、2 次要 (最多 2 次)、1 沒用，一般重塑選兩個次要詞條最高
  const Ls = E.compareLocks({ init: 4, weight: c => (c[1] - 1 <= 2 && c[2] - 1 <= 2 && c[3] === 1 ? 1 : 0) });
  eq('兩個次要詞條最好', E.bestLock(Ls, 2, [0, 1]).locked.join(','), '1,2');
  // 初始 3 詞條也會發生
  const L3 = E.compareLocks({ init: 3, weight: crit(3) });
  check('初始 3 詞條 錯位 216/1024', at(L3, [0, 2])[2], 216 / 1024);
  // 錯位選法的蒙地卡羅
  let ok = 0; const T = 300000;
  for (let t = 0; t < T; t++) if (crit(3)(E.simulateCounts({ init: 4, guarantee: 2, locked: [0, 2] }))) ok++;
  check('錯位 蒙地卡羅 30 萬次', ok / T, 205 / 1024, 0.003);

  // 照進度連續重塑，每次照當次保底換成最好的選定詞條 (一般用錯位、高階和諭告用常規)：trialsWithPity vs 蒙地卡羅 80% 分位
  const best = {}; [2, 3, 4].forEach(g => { best[g] = E.bestLock(L, g, [0, 1]); });
  eq('照保底換選定：一般 錯位、高階與諭告 常規', [2, 3, 4].map(g => best[g].locked.join('')).join(','), '02,01,01');
  const pOf = {}; [2, 3, 4].forEach(g => { pOf[g] = best[g].p; });
  for (const [pts, cost] of [[0, 2], [3, 1]]) {
    const k = E.trialsWithPity(pOf, pts, cost, 0.8), N = 60000, ks = [];
    for (let t = 0; t < N; t++) {
      const s = { pts: pts % 6, highs: Math.floor(pts / 6) };
      let n = 0;
      for (;;) { n++; const g = E.pityStep(s, cost); if (crit(3)(E.simulateCounts({ init: 4, guarantee: g, locked: best[g].locked }))) break; }
      ks.push(n);
    }
    ks.sort((a, b) => a - b);
    check(`換選定 進度 ${pts}、每次 ${cost} 個塵，八成機率顆數 (/100)`, k / 100, ks[Math.ceil(N * 0.8) - 1] / 100, 0.01);
  }
}

// 19. 重塑方案的錯位選定 (planLock / reshapeBest)：用帶入時的預設目標 (主要不限、次要最多 2 次、其他 0 次) 比六種選定方式，
//     跟計算頁同一個標準與門檻，表格數字也照建議的那組算
{
  // 攻擊% 主要、生命沒用、充能與暴傷次要：預設選定攻擊% + 充能 (13.77%)，建議充能 + 暴傷 (15.04%)
  const p = { ok: true, init: 4, level: 20, subs: [{ stat: 'atkp', initTier: 1, rolls: [2] }, { stat: 'hp', initTier: 0, rolls: [] }, { stat: 'er', initTier: 2, rolls: [1, 3] }, { stat: 'cd', initTier: 3, rolls: [0, 2] }] };
  const W = { atkp: 2, er: 1, cd: 1 };
  const capW = c => (c[1] === 1 && c[2] - 1 <= 2 && c[3] - 1 <= 2 ? 1 : 0);
  const L = E.compareLocks({ init: 4, weight: capW }, [2]);
  const at = lk => L.find(x => x.locked[0] === lk[0] && x.locked[1] === lk[1]).p[2];
  check('預設選定 攻擊% + 充能', at([0, 2]), 141 / 1024);
  check('錯位選定 充能 + 暴傷', at([2, 3]), 154 / 1024);
  eq('建議選定 充能 + 暴傷 (跟計算頁一致)', E.planLock(p, W, 2).join(','), '2,3');
  const rb = E.reshapeBest(p, W, 2, 'count');
  eq('reshapeBest 用建議的選定', rb.alt && rb.lock.join(','), '2,3');
  check('表格數字照建議的選定算', rb.exp, E.reshapeValue(p, W, 2, 'count', [2, 3]).exp);
  eq('沒有建議選定完全沒用的生命', rb.lock.includes(1), false);
  // 蒙地卡羅：建議的選定詞條下的變好機率
  const T = 200000, RATIO = E.RATIO, w = p.subs.map(x => W[x.stat] || 0);
  const now = p.subs.reduce((a, x, i) => a + w[i] * x.rolls.length, 0), cur = p.subs.reduce((a, x, i) => a + w[i] * x.rolls.reduce((b2, t) => b2 + RATIO[t], 0), 0);
  let up = 0;
  for (let t = 0; t < T; t++) {
    const c = E.simulateCounts({ init: 4, guarantee: 2, locked: rb.lock });
    let v = 0, k = 0;
    c.forEach((x, i) => { for (let j = 1; j < x; j++) v += w[i] * RATIO[Math.floor(Math.random() * 4)]; k += w[i] * (x - 1); });
    if (k > now && v > cur) up++;
  }
  check('建議選定 變好機率 蒙地卡羅', rb.pUp, up / T, 0.004);
  // 文章的例子：暴擊、暴傷主要，攻擊% 次要，防禦沒用 → 建議暴擊 + 攻擊%
  const art = { ok: true, init: 4, level: 20, subs: [{ stat: 'cr', initTier: 1, rolls: [1] }, { stat: 'cd', initTier: 2, rolls: [3] }, { stat: 'atkp', initTier: 0, rolls: [0, 2] }, { stat: 'def', initTier: 3, rolls: [2] }] };
  eq('文章的例子 建議暴擊 + 攻擊%', E.planLock(art, { cr: 2, cd: 2, atkp: 1 }, 2).join(','), '0,2');
  // 三個主要詞條、一個沒用：六種裡最好的就是預設，不換
  eq('三個主要詞條、一個沒用：維持預設', !!E.reshapeBest(art, { cr: 2, cd: 2, atkp: 2 }, 2, 'count').alt, false);
}

// 20. 錯位選定的權重：成功率平手時選「成功時平均有效詞條數」最高的 (E.bestLock)，詞條 0 暴擊率、1 暴擊傷害、2 攻擊力%、3 防禦力
{
  const crit = c => (c[0] + c[1] - 2 >= 3 && c[3] === 1 ? 1 : 0);
  const eff = w => ['cr', 'cd', 'atkp', 'def'].map((stat, i) => ({ stat, w: w[i], init: null, target: null }));
  const at = (list, lk) => list.find(x => x.locked[0] === lk[0] && x.locked[1] === lk[1]);
  // 參考數據：一般重塑兩組都是 205/1024，成功時暴擊率平均跳 1.849 次 (選定 1+3) 對 1.888 次 (選定 2+3)
  const Lc = E.compareLocks({ init: 4, weight: crit, eff: eff([1, 0, 0, 0]) }, [2]);
  check('權重不影響成功率 暴率+攻擊 205/1024', at(Lc, [0, 2]).p[2], 205 / 1024);
  check('權重不影響成功率 暴傷+攻擊 205/1024', at(Lc, [1, 2]).p[2], 205 / 1024);
  check('成功時暴擊率平均跳 (選定 1+3) ≈ 1.849 次', at(Lc, [0, 2]).s[2] - 1, 1.8488, 1e-4);
  check('成功時暴擊率平均跳 (選定 2+3) ≈ 1.888 次', at(Lc, [1, 2]).s[2] - 1, 1.8878, 1e-4);
  // 蒙地卡羅：成功時暴擊率平均跳幾次
  { let n = 0, sum = 0; const T = 300000;
    for (let t = 0; t < T; t++) { const c = E.simulateCounts({ init: 4, guarantee: 2, locked: [1, 2] }); if (crit(c)) { n++; sum += c[0] - 1; } }
    check('選定 2+3 成功時暴擊率平均跳 蒙地卡羅 (/100)', (at(Lc, [1, 2]).s[2] - 1) / 100, sum / n / 100, 0.0003); }
  // 權重全部一樣 (預設：防禦固定值 0，其他 1)：兩組有效詞條數一樣，照卡片順序，結果跟沒有權重時一樣
  const L1 = E.compareLocks({ init: 4, weight: crit, eff: eff([1, 1, 1, 0]) });
  const b1 = E.bestLock(L1, 2, [0, 1]);
  eq('權重一樣 照卡片順序 (暴率+攻擊)', b1.locked.join(','), '0,2');
  eq('權重一樣 暴傷+攻擊也一樣好', b1.ties.map(x => x.join(',')).join('|'), '1,2');
  eq('權重一樣 提示原因是成功率', b1.why, 'p');
  eq('權重一樣 目前的也一樣好就不換', E.bestLock(L1, 2, [1, 2]).better, false);
  // 暴擊率權重比較高 → 選暴擊傷害 + 攻擊力% (成功率一樣，照權重)
  const L2 = E.compareLocks({ init: 4, weight: crit, eff: eff([2, 1, 1, 0]) });
  const b2 = E.bestLock(L2, 2, [0, 2]);
  eq('暴擊率權重 2 選暴傷+攻擊', b2.locked.join(','), '1,2');
  eq('成功率一樣、照權重提示', b2.better && b2.why, 'w');
  check('成功時平均多 0.039 個詞條 (/100)', (b2.s - b2.curS) / 100, 0.039 / 100, 0.00001);
  eq('從常規 (暴率+暴傷) 換：成功率高優先，再照權重選暴傷+攻擊', E.bestLock(L2, 2, [0, 1]).locked.join(','), '1,2');
  // 差距小於 0.01 個詞條時照樣選權重高的那組，但不提示
  const L3 = E.compareLocks({ init: 4, weight: crit, eff: eff([1.2, 1, 1, 0]) });
  const b3 = E.bestLock(L3, 2, [0, 2]);
  eq('暴擊率權重 1.2 也選暴傷+攻擊', b3.locked.join(','), '1,2');
  eq('差 0.008 個詞條 不提示', b3.better, false);
  // 提示門檻：成功率多 0.1 個百分點以上或相對多 1% 以上
  const mk = (a, b) => [{ locked: [0, 1], p: { 2: a } }, { locked: [0, 2], p: { 2: b } }];
  eq('多 0.05 個百分點 (相對 0.25%) 不提示', E.bestLock(mk(0.2, 0.2005), 2, [0, 1]).better, false);
  eq('差距小也照成功率選', E.bestLock(mk(0.2, 0.2005), 2, [0, 1]).locked.join(','), '0,2');
  eq('多 0.1 個百分點 提示', E.bestLock(mk(0.2, 0.201), 2, [0, 1]).better, true);
  eq('多 0.02 個百分點但相對多 2% 提示', E.bestLock(mk(0.01, 0.0102), 2, [0, 1]).better, true);
  eq('目前 0% 有選法大於 0 就提示', E.bestLock(mk(0, 1e-6), 2, [0, 1]).better, true);
  // 有數值目標時用達標條件下的檔位分布：暴傷至少 20.0%、攻擊% 與充能各最多跳 1 次，選定暴率+暴傷，權重暴率 1、暴傷 1
  {
    const stats = ['cr', 'cd', 'atkp', 'er'];
    const w = c => (c[2] - 1 <= 1 && c[3] - 1 <= 1 ? E.probAtLeast('cd', c[1] - 1, null, 200) : 0);
    const ef = stats.map((stat, i) => ({ stat, w: i < 2 ? 1 : 0, init: null, target: i === 1 ? 200 : null }));
    const r = E.lockStats({ init: 4, weight: w, eff: ef }, [0, 1], 2);
    let n = 0, sum = 0; const T = 300000;
    for (let t = 0; t < T; t++) {
      const c = E.simulateCounts({ init: 4, guarantee: 2, locked: [0, 1] });
      if (c[2] > 2 || c[3] > 2) continue;
      const h = [0, 1].map(i => { let x = 0; for (let k = 0; k < c[i]; k++) x += E.rollValue(stats[i]); return x; });
      if (E.toDisp('cd', h[1]) < 200) continue;
      n++; sum += h[0] / E.avgRoll('cr') + h[1] / E.avgRoll('cd');
    }
    check('數值目標 成功率 蒙地卡羅', r.p, n / T, 0.003);
    check('數值目標 成功時平均有效詞條數 蒙地卡羅 (/100)', r.s / 100, sum / n / 100, 0.0002);
  }
  // 預設權重與帶入時的權重
  eq('預設權重', ['cr', 'cd', 'er', 'em', 'atkp', 'hpp', 'defp', 'atk', 'hp', 'def'].map(E.defaultWeight).join(','), '1,1,1,1,1,1,1,0,0,0');
  const plan = { main: ['cr', 'cd'], sec: ['atkp'] };
  eq('帶入時 主要 1、次要 0.5、其他 0', ['cr', 'cd', 'atkp', 'def', 'er'].map(s => E.planWeight(plan, s)).join(','), '1,1,0.5,0,0');
}

console.log(fail ? `\n${fail} 項失敗` : '\n全部通過');
process.exit(fail ? 1 : 0);
