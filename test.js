const E = require('./engine.js');

const assert = require('assert');
const M = E.RADIANCE_MODELS;

// 小保底出五星的隨機結果，直接照規則寫 (不用引擎的 radianceStep)，才能互相檢查
// 明光值模型：先判定明光，沒觸發才 50/50
function rollPoints(v) {
  const light = v >= 9 ? 1 : v === 8 ? 0.25 : v === 7 ? 0.05 : v === 6 ? 0.01 : 0;
  if (Math.random() < light) return [true, 3];
  return Math.random() < 0.5 ? [true, Math.max(0, v - 2)] : [false, v + 3]; // 不設上限，跟引擎記到 9 的結果要一樣
}
// 舊計數模型：計數 3 必定觸發，其他先 50/50，歪的時候有 cr 的機率救回來
const rollCount = (cr) => (c) => {
  if (c >= 3 && cr[3] >= 1) return [true, 1];
  if (Math.random() < 0.5) return [true, Math.max(0, c - 1)];
  return Math.random() < cr[c] ? [true, 1] : [false, Math.min(3, c + 1)];
};
const ROLL = {
  points: rollPoints,
  official: rollCount(E.officialCr(0.00018, 0.55)), conservative: rollCount([0, 0, 0, 1]), community: rollCount([0, 0, 0.5, 1]),
};
function mcChar(target, pity, g, v0, roll, N) {
  const res = [];
  for (let t = 0; t < N; t++) {
    let p = pity, gg = g, v = v0, got = 0, pulls = 0;
    while (got < target) {
      p++; pulls++;
      if (Math.random() < E.charHazard(p)) {
        p = 0;
        if (gg) { got++; gg = false; continue; }
        const [up, nv] = roll(v);
        v = nv;
        if (up) got++; else gg = true;
      }
    }
    res.push(pulls);
  }
  return res;
}
// 武器池：兩把 UP (A 為目前定軌)、命定值、歪常駐的大保底、定軌策略
function mcWeap(o, N) {
  const res = [];
  const [ta, tb] = o.targets;
  for (let t = 0; t < N; t++) {
    let p = o.pity || 0, a = ta, b = tb, c = 'A', f = o.fate ? 1 : 0, g = o.guaranteed ? 1 : 0, pulls = 0;
    while (a + b > 0) {
      p++; pulls++;
      if (Math.random() < E.weaponHazard(p)) {
        p = 0;
        const d = E.weaponDecide(o.strategy || 'optimal', a, b, c, f, g);
        c = d.c; f = d.f;
        let x;
        if (f) x = c;
        else if (g) x = Math.random() < 0.5 ? 'A' : 'B';
        else { const r = Math.random(); x = r < 0.375 ? 'A' : r < 0.75 ? 'B' : 'S'; }
        if (x === 'A' && a > 0) a--;
        if (x === 'B' && b > 0) b--;
        f = x === c ? 0 : 1;
        g = x === 'S' ? 1 : 0;
      }
    }
    res.push(pulls);
  }
  return res;
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.ceil(q * s.length) - 1]; };

// 捕獲明光的長期小保底勝率、每顆小保底觸發明光的比例 (只看小保底，大保底不改變計數)
function longRun(md) {
  let pi = Array(md.max + 1).fill(0);
  pi[md.start] = 1;
  for (let it = 0; it < 5000; it++) {
    const nx = Array(md.max + 1).fill(0);
    pi.forEach((w, v) => {
      const r = E.radianceStep(md, v);
      nx[r.afterLight] += w * r.light; nx[r.afterWin] += w * r.win; nx[r.afterMiss] += w * r.miss;
    });
    pi = nx.map((x, v) => (x + pi[v]) / 2);
  }
  const sum = (f) => pi.reduce((s, w, v) => s + w * f(E.radianceStep(md, v), v), 0);
  return { up: sum((r) => r.light + r.win), light: sum((r) => r.light), lightAtMax: sum((r, v) => (v === md.max ? r.light : 0)) };
}
for (const key of Object.keys(M)) {
  const r = longRun(M[key]);
  console.log('明光', key, '觸發', M[key].light.map((x) => +x.toFixed(6)).join(', '), '| 長期小保底勝率', (r.up * 100).toFixed(4) + '%', '每顆小保底觸發', (r.light * 100).toFixed(3) + '%');
}
{
  // 影片 (一棵平衡樹 2026-12-27)：長期小保底勝率 55.27%，約九成明光在 9 點以上觸發，滿命 95%、99% 是 798、855 抽 (5.0 前 843、917)
  const r = longRun(M.points);
  assert.strictEqual((r.up * 100).toFixed(2), '55.27');
  console.log('明光值 9 點以上觸發的明光占', (r.lightAtMax / r.light * 100).toFixed(1) + '%');
  assert.ok(Math.abs(r.lightAtMax / r.light - 0.9) < 0.01);
  const q = (model, p) => { const st = E.stats(E.characterMilestones({ target: 7, model })[6]); return st.cdf.findIndex((x) => x >= p - 1e-12); };
  const now = [q(M.points, 0.95), q(M.points, 0.99)], old = [q(M.none, 0.95), q(M.none, 0.99)];
  console.log('滿命 95%、99%', now.join('、'), '(影片 798、855) | 5.0 前', old.join('、'), '(影片 843、917)');
  assert.deepStrictEqual([now, old], [[798, 855], [843, 917]]);
  assert.strictEqual((longRun(M.official).up * 100).toFixed(4), '55.0000');
}

const N = 300000;
const ALL = ['points', 'official', 'conservative', 'community'];
const cases = [
  { name: '角色 1 隻 全新', t: 1, pity: 0, g: false, keys: ['points'] },
  { name: '角色 7 隻 (C6)', t: 7, pity: 0, g: false, keys: ALL },
  { name: '角色 2 隻 墊50 大保底 明光值6', t: 2, pity: 50, g: true, v: 6, keys: ['points'] },
  { name: '角色 1 隻 墊20 明光值8', t: 1, pity: 20, g: false, v: 8, keys: ['points'] },
  { name: '角色 3 隻 明光值9', t: 3, pity: 0, g: false, v: 9, keys: ['points'] },
];
for (const cs of cases) {
  for (const key of cs.keys) {
    const v0 = cs.v == null ? M[key].start : cs.v;
    const ms = E.characterMilestones({ target: cs.t, pity: cs.pity, guaranteed: cs.g, radiance: v0, model: M[key] });
    const st = E.stats(ms[ms.length - 1]);
    const mc = mcChar(cs.t, cs.pity, cs.g, v0, ROLL[key], N);
    console.log(cs.name, key, '| exact', st.mean.toFixed(2), st.p50, st.p90, 'sum', st.total.toFixed(6),
      '| MC', mean(mc).toFixed(2), pct(mc, 0.5), pct(mc, 0.9));
  }
}
const weaponCases = [
  { name: '武器 1 把 全新', targets: [1, 0], pity: 0 },
  { name: '武器 5 把 全新', targets: [5, 0], pity: 0 },
  { name: '武器 1 把 墊40 命定值1', targets: [1, 0], pity: 40, fate: 1 },
  { name: '武器 1 把 上期歪常駐 (大保底、命定值0)', targets: [1, 0], pity: 0, guaranteed: 1 },
  { name: '兩把各 1 最佳策略', targets: [1, 1], pity: 0, strategy: 'optimal' },
  { name: '兩把各 1 缺得多', targets: [1, 1], pity: 0, strategy: 'more' },
  { name: '兩把各 1 分開抽', targets: [1, 1], pity: 0, strategy: 'separate' },
  { name: '兩把 3+2 墊20 命定值1 大保底 最佳', targets: [3, 2], pity: 20, fate: 1, guaranteed: 1, strategy: 'optimal' },
  { name: '兩把 1+3 最佳 (先改定軌另一把)', targets: [1, 3], pity: 0, strategy: 'optimal' },
];
for (const cs of weaponCases) {
  const ms = E.weaponMilestones(cs);
  const st = E.stats(ms[ms.length - 1]);
  const mc = mcWeap(cs, N);
  console.log(cs.name, '| exact', st.mean.toFixed(2), st.p50, st.p90, 'max', st.max, 'sum', st.total.toFixed(6),
    '| MC', mean(mc).toFixed(2), pct(mc, 0.5), pct(mc, 0.9), 'max', mc.reduce((x, y) => Math.max(x, y), 0));
}
// 影片 (一棵平衡樹) 的數值：兩把各 1，從零開始、歪常駐後
{
  const v0 = E.weaponAdvice([1, 1], 0, 0), v1 = E.weaponAdvice([1, 1], 1, 1);
  console.log('影片 1+1 從零 最佳', v0.expected.optimal, '(2.5625) 一般', v0.expected.separate, '(2.640625)',
    '| 歪常駐後 繼續抽', v1.keep, '(2.625) 重新定軌', v1.best, '(2.3125) 建議', v1.action);
  for (const n of [1, 2, 3, 5]) {
    const v = E.weaponAdvice([n, n], 0, 0).expected;
    console.log(`  ${n}+${n} 最佳 ${v.optimal.toFixed(4)} 缺得多 ${v.more.toFixed(4)} (省 ${((1 - v.optimal / v.more) * 100).toFixed(1)}%) 分開抽 ${v.separate.toFixed(4)} (省 ${((1 - v.optimal / v.separate) * 100).toFixed(1)}%)`);
  }
}
// 單一五星期望
const one = E.stats(E.nextFiveStar(E.charHazard, 90, 0));
const onew = E.stats(E.nextFiveStar(E.weaponHazard, 80, 0));
console.log('角色池每隻五星期望', one.mean.toFixed(3), '武器池', onew.mean.toFixed(3), '武器最多', onew.max, '抽');
const t0 = Date.now();
const pl = E.plan({ character: { target: 7, pity: 0, guaranteed: false }, weapon: { target: 5, pity: 0, fate: 0 } });
console.log('C6R5 plan', E.stats(pl.total).mean.toFixed(1), 'ms', Date.now() - t0);
{
  const t1 = Date.now();
  const big = E.plan({ character: { targets: [7, 7], pity: 0 }, weapon: { targets: [5, 5], pity: 0 }, refund: { c6: 0.5, standard: [0, 0, 0, 0, 0, 0, 0, 0] } });
  console.log('雙滿命 + 兩把精5 含返還 plan', E.stats(big.total).mean.toFixed(1), 'ms', Date.now() - t1);
}

// ---- 星輝返還：逐抽模擬四星 (含四星保底)、常駐角色命座、星輝餘額，跟引擎的實付抽數比對 ----
function four(pool, n) {
  if (pool === 'char') return n <= 8 ? 0.051 : n === 9 ? 0.561 : 1;
  return n <= 7 ? 0.06 : n === 8 ? 0.66 : n === 9 ? 0.96 : 1;
}
function mcRefund(o, N) {
  const res = [], raw = [];
  let fours = 0, allPulls = 0;
  for (let t = 0; t < N; t++) {
    const cons = o.standard.map((c) => c + 1); // 持有份數
    let glitter = 0, paid = 0, pulls = 0;
    const pull = () => {
      if (glitter >= 5) glitter -= 5; else paid++;
      pulls++;
    };
    const fourStar = (pool) => {
      fours++;
      const isChar = Math.random() < (pool === 'char' ? 0.75 : 0.125);
      glitter += isChar && Math.random() < o.c6 ? 5 : 2;
    };
    // 角色池
    let p = 0, p4 = 0, g = false, v = 3, got = 0;
    const seq = o.charSeq || 'c'.repeat(o.ct); // 第幾隻 UP 是哪一隻角色
    const copies = { c: 0, d: 0 };
    while (got < o.ct) {
      pull(); p++; p4++;
      if (Math.random() < E.charHazard(p)) {
        p = 0;
        let hit;
        if (g) { hit = true; g = false; }
        else { [hit, v] = rollPoints(v); g = !hit; }
        if (hit) { const who = seq[got]; got++; copies[who]++; glitter += E.copyGlitter5(copies[who]); }
        else { const i = Math.floor(Math.random() * cons.length); cons[i]++; glitter += E.copyGlitter5(cons[i]); }
      } else if (Math.random() < four('char', p4)) { p4 = 0; fourStar('char'); }
    }
    // 武器池 (兩把 UP、大保底、最佳策略)
    p = 0; p4 = 0;
    let wa = o.wt, wb = o.wt2 || 0, wc = 'A', wf = 0, wg = 0;
    while (wa + wb > 0) {
      pull(); p++; p4++;
      if (Math.random() < E.weaponHazard(p)) {
        p = 0; glitter += 10;
        const d = E.weaponDecide('optimal', wa, wb, wc, wf, wg);
        wc = d.c; wf = d.f;
        let x;
        if (wf) x = wc;
        else if (wg) x = Math.random() < 0.5 ? 'A' : 'B';
        else { const r = Math.random(); x = r < 0.375 ? 'A' : r < 0.75 ? 'B' : 'S'; }
        if (x === 'A' && wa > 0) wa--;
        if (x === 'B' && wb > 0) wb--;
        wf = x === wc ? 0 : 1; wg = x === 'S' ? 1 : 0;
      } else if (Math.random() < four('weapon', p4)) { p4 = 0; fourStar('weapon'); }
    }
    allPulls += pulls;
    res.push(paid); raw.push(pulls);
  }
  return { res, raw, fourRate: fours / allPulls };
}
const refundCases = [
  { name: '角色 1 隻 四星滿命 0%', ct: 1, wt: 0, c6: 0, standard: [-1, -1, 0, 0, 0, 0, 0, 0] },
  { name: '角色 7 隻 四星滿命 50%', ct: 7, wt: 0, c6: 0.5, standard: [0, 1, 2, 6, -1, 3, 6, 0] },
  { name: '滿命精5 四星滿命 100% 常駐全滿', ct: 7, wt: 5, c6: 1, standard: [6, 6, 6, 6, 6, 6, 6, 6] },
  { name: '兩隻角色 2+1 (順序 cdc) 加兩把武器 1+1', ct: 3, charSeq: 'cdc', wt: 1, wt2: 1, c6: 0.25, standard: [0, 0, 0, 0, 0, 0, 0, 0] },
];
for (const cs of refundCases) {
  const seq = cs.charSeq || 'c'.repeat(cs.ct);
  const pl = E.plan({
    character: { targets: [seq.split('c').length - 1, seq.split('d').length - 1], pity: 0, guaranteed: false },
    weapon: { targets: [cs.wt, cs.wt2 || 0], pity: 0, fate: 0 },
    refund: { c6: cs.c6, standard: cs.standard },
    order: seq,
  });
  const sn = E.stats(pl.totalNet), sr = E.stats(pl.total);
  const mc = mcRefund(cs, 100000);
  console.log('返還', cs.name, '| exact 總抽', sr.mean.toFixed(2), '實付', sn.mean.toFixed(2), sn.p50, sn.p90,
    '| MC 總抽', mean(mc.raw).toFixed(2), '實付', mean(mc.res).toFixed(2), pct(mc.res, 0.5), pct(mc.res, 0.9), '四星率', (mc.fourRate * 100).toFixed(2) + '%');
}

// ---- 自訂抽的順序：最後一列的總分布不受順序影響，先抽的武器里程碑等於單抽武器 ----
{
  const base = { character: { targets: [2, 1], pity: 10, guaranteed: false, radiance: 4 }, weapon: { targets: [1, 1], pity: 5, fate: 0 }, refund: { c6: 0.5, standard: [0, 1, 2, 6, -1, 3, 6, 0] } };
  const a = E.plan(base), b = E.plan(Object.assign({}, base, { order: 'wcwdc' }));
  const w1 = E.stats(E.weaponMilestones(base.weapon)[0]).mean;
  console.log('順序', a.order, '→', b.order,
    '| 總抽', E.stats(a.total).mean.toFixed(3), E.stats(b.total).mean.toFixed(3),
    '| 實付', E.stats(a.totalNet).mean.toFixed(3), E.stats(b.totalNet).mean.toFixed(3),
    '| 先抽武器第 1 把', E.stats(b.rows[0].dist).mean.toFixed(3), '單算', w1.toFixed(3));
}

// ---- 兩隻角色：總抽數只看總共幾隻 UP ----
{
  const a = E.plan({ character: { targets: [2, 1], pity: 30, radiance: 4 }, weapon: { targets: [0, 0] } });
  const b = E.plan({ character: { target: 3, pity: 30, radiance: 4 }, weapon: { target: 0 } });
  console.log('角色 2+1 vs 3 隻', E.stats(a.total).mean.toFixed(4), E.stats(b.total).mean.toFixed(4), '列', a.rows.map((r) => r.who + r.n).join(' '));
}

// ---- 匯入祈願紀錄：墊抽、大保底、明光值推算 ----
{
  const row = (name, rank, time) => ({ name, rank_type: String(rank), time });
  const fill = (n, time) => Array.from({ length: n }, () => row('黎明神劍', 3, time));
  // 新到舊：最新 12 抽沒出金，再來是歪了的琴
  const char = [...fill(12, '2026-11-20 10:00:00'), row('琴', 5, '2026-11-01 10:00:00'), ...fill(50, '2026-10-01 10:00:00'),
    row('芙寧娜', 5, '2026-09-01 10:00:00'), ...fill(70, '2026-08-01 10:00:00'), row('那維萊特', 5, '2026-07-01 10:00:00'),
    ...fill(5, '2026-06-01 10:00:00'), row('迪盧克', 5, '2026-05-01 10:00:00')];
  // 舊到新：迪盧克 (歪)、那維萊特 (大保底)、芙寧娜、琴 (歪)
  const r = E.analyzeGachaLog(char, null).char;
  assert.strictEqual(r.pity, 12);
  assert.strictEqual(r.guaranteed, true);
  assert.strictEqual(r.radianceSettled, false); // 只有四顆五星，起點還是會影響結果
  assert.ok(Math.abs(r.radianceList.reduce((t, x) => t + x.p, 0) - 1) < 1e-12);

  // 只寫小保底的結果：L 歪了 (後面自動補大保底的 UP)、W 沒歪。start50 為 true 時最前面放一筆 5.0 之前的紀錄，起點就是 3 點
  const log = (seq, start50) => {
    const out = start50 ? [row('芙寧娜', 5, '2024-08-01 10:00:00')] : [];
    let d = 0;
    const at = () => new Date(Date.UTC(2026, 0, 1) + d++ * 864e5).toISOString().slice(0, 10) + ' 10:00:00';
    for (const x of seq) { if (x === 'L') out.push(row('琴', 5, at())); out.push(row('芙寧娜', 5, at())); }
    return E.analyzeGachaLog(out.reverse(), null).char;
  };
  const sure = (seq, start50) => { const a = log(seq, start50); return [a.radiance, a.radianceSettled, a.radianceList.length, a.radianceOdd]; };
  // 影片的例子 (從 3 點開始)
  assert.deepStrictEqual(sure('LL', true), [9, true, 1, false]); // 連歪兩次：3 → 6 → 9
  assert.deepStrictEqual(sure('W', true), [1, true, 1, false]);
  assert.deepStrictEqual(sure('WLL', true), [7, true, 1, false]); // 3 → 1 → 4 → 7
  assert.deepStrictEqual(sure('LLW', true), [3, true, 1, false]); // 9 點必定明光，回到 3
  // 「歪兩次、出了 UP、又歪兩次」：起點不知道也一定滿 9 點
  assert.deepStrictEqual(sure('LLWLL', false), [9, true, 1, false]);
  assert.deepStrictEqual(sure('LLL', false), [9, true, 1, false]); // 官方保證：連歪三次
  assert.deepStrictEqual(sure('LLLW', false), [3, true, 1, false]);
  // 6 點沒歪：分不出明光 (1%，回到 3) 還是正常中 (49.5%，減到 4)
  const six = log('LW', true);
  assert.deepStrictEqual(six.radianceList.map((x) => x.v), [4, 3]);
  assert.ok(Math.abs(six.radianceList[1].p - 0.01 / 0.505) < 1e-12);
  // 一歪一沒歪慢慢攢：3 → 6 → 4 → 7 → 5 → 8 → 6 → 9，舊模型只會算到計數 2
  assert.strictEqual(log('LWLWLWL', true).radiance, 9);
  // 滿 9 點還歪：跟模型矛盾，照樣加 3 並標記出來
  assert.deepStrictEqual(sure('LLL', true), [9, true, 1, true]);
  assert.deepStrictEqual(sure('LLLW', true), [3, true, 1, true]);
  // 起點不知道時，推算機率跟大量模擬的比例要一樣 (歪、沒歪、歪、沒歪，最後一次之後的明光值)
  {
    const cnt = Array(10).fill(0), LR = E.radianceLongRun(M.points);
    let n = 0;
    while (n < 40000) {
      let u = Math.random(), k = 0;
      while (k < LR.length - 1 && u >= LR[k]) u -= LR[k++];
      let v = k >> 1, ok = true;
      if (k & 1) continue; // 這裡只比對起點不是大保底的情況
      for (const want of [false, true, false, true]) { const [up, nv] = rollPoints(v); v = Math.min(9, nv); if (up !== want) { ok = false; break; } }
      if (ok) { cnt[v]++; n++; }
    }
    const a = log('LWLW', false);
    const worst = Math.max(...cnt.map((c, v) => Math.abs(c / n - ((a.radianceList.find((x) => x.v === v) || { p: 0 }).p))));
    console.log('匯入 歪沒歪歪沒歪', a.radianceList.map((x) => x.v + ' 點 ' + (x.p * 100).toFixed(1) + '%').join('、'), '| 跟模擬最多差', (worst * 100).toFixed(2) + ' 個百分點');
    assert.ok(worst < 0.015);
  }
  // 武器：最新一把是常駐 → 大保底
  const wp = [...fill(7, '2026-11-20 10:00:00'), row('天空之刃', 5, '2026-11-10 10:00:00'), ...fill(3, '2026-11-01 10:00:00')];
  const w = E.analyzeGachaLog(null, wp, { today: '2026-11-21' }).weapon;
  assert.deepStrictEqual([w.pity, w.guaranteed, w.daysAgo], [7, true, 11]);
  // 沒有五星：墊抽就是全部筆數
  assert.strictEqual(E.analyzeGachaLog(fill(33, '2026-11-01'), null).char.pity, 33);
  // 網址解析
  const p = E.parseGachaUrl('複製 https://gs.hoyoverse.com/genshin/event/e20190909gacha-v3/index.html?win_mode=fullscreen&authkey_ver=1&sign_type=2&auth_appid=webview_gacha&init_type=301&gacha_id=x&lang=zh-tw&region=os_cht&authkey=ab%2Bc%3D&game_biz=hk4e_global#/log 結束');
  assert.deepStrictEqual(p.params, { authkey: 'ab+c=', authkey_ver: '1', sign_type: '2', game_biz: 'hk4e_global', region: 'os_cht' });
  assert.strictEqual(p.cn, false);
  assert.strictEqual(E.parseGachaUrl('https://example.com/?a=1'), null);
  // 防呆：多複製一行、前面有別的網址、網址被換行切斷、iOS 的國際服網址
  const good = 'https://gs.hoyoverse.com/genshin/event/e20190909gacha-v3/index.html?authkey_ver=1&sign_type=2&authkey=ab%2Bc%3D&game_biz=hk4e_global#/log';
  assert.strictEqual(E.parseGachaUrl('Link copied to clipboard, paste it back to https://paimon.moe/wish/import\r\n' + good + '\r\n').params.authkey, 'ab+c=');
  assert.strictEqual(E.parseGachaUrl(good.slice(0, 60) + '\n' + good.slice(60)).params.authkey, 'ab+c=');
  assert.strictEqual(E.parseGachaUrl('  ' + good + 'PS C:\\Users\\x>').params.game_biz, 'hk4e_global');
  assert.strictEqual(E.parseGachaUrl('https://hk4e-api-os.mihoyo.com/event/gacha_info/api/getGachaLog?authkey=x&lang=en').cn, false);
  assert.strictEqual(E.parseGachaUrl('https://public-operation-hk4e.mihoyo.com/gacha_info/api/getGachaLog?authkey=x').cn, true);
  console.log('匯入祈願紀錄 測試通過', r.pity, r.guaranteed, r.radiance, r.radianceSettled);
}
