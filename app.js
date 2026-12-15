'use strict';
{
/* ───────── 기본 도구 ───────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const use = n => (window.claude && window.claude.use) ? Promise.resolve(window.claude.use(n)).catch(() => null) : Promise.resolve(null);
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const P = s => { const [y, m, d] = (s || today()).split('-').map(Number); return { y, m, d, dow: '일월화수목금토'[new Date(y, m - 1, d).getDay()] }; };
const dots = s => { if (!s) return ''; const p = P(s); return `${p.y}. ${p.m}. ${p.d}.`; };
const kdate = s => { if (!s) return ''; const p = P(s); return `${p.y}년 ${p.m}월 ${p.d}일`; };
const lines = v => String(v || '').split('\n').map(x => x.trim()).filter(Boolean);
const numd = ls => ls.map((x, i) => `${i + 1}. ${x}`).join('\n');
const box = (opts, sel, gap = '    ') => opts.map(o => ((Array.isArray(sel) ? sel.includes(o) : sel === o) ? '■ ' : '□ ') + o).join(gap);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o ?? null));
const colN = s => { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
const colL = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; };
const pA = a => { const m = /^([A-Z]+)(\d+)$/.exec(a); return { c: colN(m[1]), r: +m[2] }; };
const pR = rg => { const [a, b] = rg.split(':'); const p = pA(a), q = pA(b || a); return { c1: p.c, r1: p.r, c2: q.c, r2: q.r }; };

let SPECS = null;
const tv = (k, a) => (SPECS?.[k]?.cells?.[a]?.v ?? '').toString();

/* ───────── 현장 기본값 ───────── */
const DEF_CFG = {
  siteFull: '오산청학지구 토양오염 정화공사', site: '오산청학지구', company: '동명엔터프라이즈', addr: '오산시 청학동 188',
  agent: '최성진', sup: '유재광', sub: '김효성', rep: '유종호', agentT: '선임', supT: '선임', subT: '부장', cfgV: 3, tbmPlace: '현장사무실 앞', tbmTime: '07:00 ~ 07:10', tbmLeader: '관리감독자(토공 소장)',
  attOrder: '최성진\n유재광\n김효성\n강이구\n박수근\n유종호\n이상곤\n정규천',
  people: '현장대리인 1명\n공사팀장 1명\n토공소장 1명\n신호수 2명', equip: '굴삭기 2대\n덤프 25톤 50대\n살수차 1대'
};

/* TBM 카톡 보고 기준 (TBM보고\아이폰_프로젝트지침.txt 의 참고표) */
const REF = [
  ['토사 굴착', '굴착 사면 붕괴, 굴착면 단부 추락', '굴착면 기울기 확보, 단부 접근금지 및 사면 상태 수시 확인'],
  ['성토·다짐', '성토 가장자리 지반 불량에 따른 장비 전도', '성토 구간 가장자리 안전거리 확보, 다짐상태 확인'],
  ['벌개제근', '수목 전도, 뿌리·잔가지 비산', '벌목 방향 확인 및 작업반경 내 출입통제, 보호구 착용'],
  ['오염토 굴착·반출', '오염토 비산 및 작업자 노출', '반출 시 덮개 설치, 마스크·장갑 착용'],
  ['소운반·상차', '장비와 작업자 충돌, 적재물 낙하', '유도자 배치 및 동선 분리, 과적 금지'],
  ['표토제거', '장비 선회 중 협착, 연약지반 장비 침하', '선회반경 내 접근금지, 진입 전 지반 확인'],
  ['가설도로·램프 조성', '노면 침하 및 장비 전도, 배수 불량', '다짐상태 확인 및 배수작업, 도로 단부 표시'],
  ['배수로 정비', '미끄럼, 개구부 추락', '개구부 표시 및 안전시설 설치'],
  ['굴삭기', '회전 중 근로자 협착, 버킷 낙하, 장비 간 충돌', '회전반경 내 접근금지, 장비 간 이격거리 확보'],
  ['덤프트럭', '후진·하차 중 충돌·전도, 과속', '하차 시 신호수 유도, 후방 확인, 현장 내 제한속도 준수'],
  ['살수차', '살수 후 노면 미끄럼·결빙, 운행 중 충돌', '살수량 조절 및 노면 확인, 운행 시 주변 확인'],
  ['장비 다수 동시 작업', '장비 동선 교차 충돌', '장비 동선 분리 및 신호체계 통일'],
  ['동절기', '노면 결빙 미끄럼, 한랭', '결빙구간 확인 및 미끄럼 방지, 작업 전 장비 예열·점검, 방한장구 착용'],
  ['우천', '지반 연약화, 미끄럼', '작업 중지 기준 준수, 노면 미끄럼 주의']
];

/* 위험요인 목록: 최초 위험성평가 21개 + 참고표 */
let LIB = [];
function buildLib() {
  LIB = [];
  for (let r = 9; r <= 29; r++) {
    const w = tv('risk', 'B' + r), h = tv('risk', 'C' + r);
    if (!h) continue;
    LIB.push({ w, h, cur: tv('risk', 'D' + r), l: +tv('risk', 'E' + r) || 2, s: +tv('risk', 'F' + r) || 3, m: tv('risk', 'H' + r), l2: +tv('risk', 'I' + r) || 3, who: tv('risk', 'J' + r) });
  }
  for (const [w, h, m] of REF) LIB.push({ w, h, cur: '', l: 3, s: 3, m, l2: 3, who: '관리감독자' });
}
const libLabel = x => `[${x.w}] ${x.h}`;

/* 참석자 순서: 현장 설정의 '참석자 순서'에 적힌 이름 순서대로, 목록에 없는 사람은 뒤에 원래 순서대로 */
const attOrder = () => lines(cfg.attOrder).map(x => x.replace(/\s+/g, ''));
/* 서류를 열 때 참석자 표(att·ack)를 순서대로 정리 (바뀐 경우만 저장) */
function orderAtt(r) {
  let changed = false;
  for (const k of ['att', 'ack']) {
    const a = r.data?.[k]; if (!Array.isArray(a)) continue;
    const b = sortAtt(a); if (b.some((x, i) => x !== a[i])) { r.data[k] = b; changed = true; }
  }
  if (changed) touchR(r);
}
function sortAtt(arr) {
  const o = attOrder(); if (!o.length || !Array.isArray(arr)) return arr;
  const rank = x => { const i = o.indexOf((x.name || '').replace(/\s+/g, '')); return i < 0 ? (x.name ? o.length : o.length + 1) : i; };
  return arr.map((x, i) => [x, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(a => a[0]);
}

/* ───────── 서류 종류 ───────── */
const T = {};
const ORDER = ['tbm', 'risk', 'permit', 'plan', 'edu', 'meeting', 'report', 'photo'];

T.tbm = {
  name: 'TBM일지', ico: 'TBM', desc: '작업 전 안전점검회의 · 사진 · 서명',
  title: r => `${kdate(r.data.date)} TBM`,
  sub: r => lines(r.data.works).join(', '),
  schema: () => [
    { t: 'quick' },
    { t: 'h', l: '기본 정보' },
    { k: 'date', l: '일자', t: 'date' },
    { k: 'weather', l: '날씨', t: 'select', o: ['맑음', '흐림', '비', '눈', '강풍', '안개', '한파'] },
    { t: 'fold', k: 'base', l: '시간 · 장소 · 진행자', sum: d => `${d.time || ''} · ${d.place || ''} · ${d.leader || ''}`, fields: [
      { k: 'time', l: '시간' }, { k: 'place', l: '장소' }, { k: 'leader', l: '진행자', wide: 1 }] },
    { t: 'h', l: '작업 · 인원 · 장비', ai: 'works', aiL: '사진으로 작성' },
    { k: 'works', l: '금일 작업내용 (한 줄에 하나)', t: 'lines', wide: 1 },
    { k: 'equip', l: '투입장비', t: 'lines' },
    { t: 'fold', k: 'ppl', l: '투입인원', sum: d => lines(d.people).join(', '), fields: [{ k: 'people', l: '투입인원 (한 줄에 하나)', t: 'lines', wide: 1 }] },
    { t: 'h', l: '주요 위험요인 · 안전대책', ai: 'tbm', aiL: 'AI로 작성' },
    { k: 'risks', t: 'table', max: 5, add: '위험요인 추가', cols: [{ k: 'r', l: '주요 위험요인', lib: 1 }, { k: 'm', l: '안전대책' }] },
    { t: 'fold', k: 'chk', l: '작업 전 확인사항', sum: d => `${(d.checks || []).length} / ${TBM_CHECKS().length}개 확인`, fields: [{ k: 'checks', t: 'checks', o: TBM_CHECKS(), wide: 1 }] },
    { k: 'opinion', l: '근로자 의견 · 아차사고 · 전달사항', t: 'textarea', wide: 1, rows: 2 },
    { t: 'h', l: '참석자 서명' },
    { k: 'att', t: 'table', max: 16, add: '참석자 추가', roster: 'worker', cols: [{ k: 'job', l: '직종' }, { k: 'name', l: '성명' }, { k: 'sign', l: '서명', t: 'sign' }] },
    { t: 'h', l: 'TBM 사진' },
    { k: 'p1', l: 'TBM 사진 1', t: 'photo' }, { k: 'p2', l: 'TBM 사진 2', t: 'photo' },
    { t: 'h', l: '결재 (작성 · 검토 · 확인 · 승인)' },
    { k: 'nW', l: '작성 성명' }, { k: 'sW', l: '작성 서명', t: 'sign' },
    { k: 'nR', l: '검토 성명' }, { k: 'sR', l: '검토 서명', t: 'sign' },
    { k: 'nC', l: '확인 성명' }, { k: 'sC', l: '확인 서명', t: 'sign' },
    { k: 'nA', l: '승인 성명' }, { k: 'sA', l: '승인 서명', t: 'sign' }
  ],
  blank: (c, last) => ({
    date: today(), time: last?.time || c.tbmTime, weather: '맑음', place: last?.place || c.tbmPlace, leader: last?.leader || c.tbmLeader,
    works: last?.works || '', people: last?.people || c.people, equip: last?.equip || c.equip,
    risks: [], checks: TBM_CHECKS(), opinion: '없음',
    att: sortAtt((last?.att || []).map(a => ({ job: a.job, name: a.name, sign: null }))), p1: null, p2: null,
    nW: last?.nW ?? c.sub, sW: null, nR: last?.nR ?? c.sup, sR: null, nC: last?.nC ?? '', sC: null, nA: last?.nA ?? c.agent, sA: null
  }),
  out: (r, c) => {
    const d = r.data, b = new Bld('tbm'), p = P(d.date);
    b.v('C4', c.siteFull);
    b.v('C5', `${p.y}. ${p.m} . ${p.d}. ( ${p.dow} )  ${d.time || ''}`);
    b.v('H5', d.weather); b.v('C6', d.place); b.v('H6', d.leader);
    b.v('A9', numd(lines(d.works))); b.v('E9', numd(lines(d.people))); b.v('H9', numd(lines(d.equip)));
    for (let i = 0; i < 5; i++) { const x = d.risks?.[i] || {}; b.v('B' + (15 + i), x.r || ''); b.v('F' + (15 + i), x.m || ''); b.v('A' + (15 + i), x.r ? i + 1 : ''); }
    const ck = TBM_CHECKS(), pos = ['E22', 'J22', 'E23', 'J23', 'E24', 'J24'];
    ck.forEach((t, i) => b.v(pos[i], (d.checks || []).includes(t) ? '○' : ''));
    b.v('A27', d.opinion || '');
    for (let i = 0; i < 16; i++) {
      const a = d.att?.[i] || {}, L = i < 8, row = 32 + (i % 8);
      b.v((L ? 'B' : 'G') + row, a.job || ''); b.v((L ? 'C' : 'H') + row, a.name || '');
      b.img((L ? 'E' : 'J') + row, a.sign);
    }
    b.img('A42:E49', d.p1); b.img('F42:J49', d.p2);
    b.img('G2', d.sW); b.img('H2', d.sR); b.img('I2', d.sC); b.img('J2', d.sA);
    return [b.done()];
  }
};
function TBM_CHECKS() { return SPECS ? ['A22', 'F22', 'A23', 'F23', 'A24', 'F24'].map(a => tv('tbm', a)).filter(Boolean) : []; }

/* 위험성 8 이상인데 감소대책이 없거나, 개선 후 위험성이 아직 8 이상(또는 빈칸)이면 '개선 필요' */
const needFix = x => (x.l || 0) * (x.s || 0) >= 8 && !(String(x.m || '').trim() && x.l2 && +x.l2 < 8);
T.risk = {
  name: '위험성평가', ico: '위험', desc: '최초 · 정기 · 수시 평가와 공유 서명부',
  title: r => `${r.data.kind}위험성평가 ${dots(r.data.date)}`,
  sub: r => { const rows = r.data.rows || [], n = rows.filter(needFix).length, hi = rows.filter(x => (x.l || 0) * (x.s || 0) >= 8).length;
    return `${rows.length}개 항목 · ` + (n ? `개선 필요 ${n}개` : hi ? `높음 ${hi}개 모두 감소대책 수립` : '개선 필요 없음'); },
  schema: () => [
    { t: 'h', l: '평가 개요' },
    { k: 'kind', l: '평가 구분', t: 'radio', o: ['최초', '정기', '수시'], wide: 1 },
    { k: 'date', l: '평가일', t: 'date' }, { k: 'note', l: '평가일 옆 메모', ph: '예: 착공 시점, 신규 작업 투입 전' },
    { k: 'team', l: '평가팀', t: 'textarea', wide: 1, rows: 2 },
    { t: 'h', l: '유해·위험요인과 감소대책', lib: 'rows', ai: 'risk', aiL: 'AI로 추천' },
    { k: 'rows', t: 'table', max: 60, add: '항목 추가', cols: [
      { k: 'w', l: '작업' }, { k: 'h', l: '유해·위험요인', w: 2 }, { k: 'cur', l: '현재 안전조치' },
      { k: 'l', l: '가능성(1~5)', t: 'sel', o: [1, 2, 3, 4, 5] }, { k: 's', l: '중대성(1~4)', t: 'sel', o: [1, 2, 3, 4] },
      { k: 'x', l: '위험성', t: 'calc', f: x => (x.l || 0) * (x.s || 0) },
      { k: 'm', l: '감소대책', w: 2 }, { k: 'l2', l: '개선 후', t: 'sel', o: [1, 2, 3, 4, 6, 8] }, { k: 'who', l: '담당' }] },
    { t: 'h', l: '평가 결과 공유 서명부' },
    { k: 'shDate', l: '공유 일자', t: 'date' }, { k: 'shTime', l: '공유 시간', ph: '07:00 ~ 07:30' },
    { k: 'shText', l: '공유 내용', wide: 1 },
    { k: 'att', t: 'table', max: 30, add: '참석자 추가', roster: 'worker', cols: [{ k: 'job', l: '직종' }, { k: 'name', l: '성명' }, { k: 'sign', l: '서명', t: 'sign' }] }
  ],
  blank: (c, last) => ({
    kind: last ? '수시' : '최초', date: today(), note: '', team: last?.team?.includes('안전보건관리책임자') ? last.team : riskTeam(c),
    rows: clone(last?.rows) || LIB.slice(0, 21).map(x => ({ w: x.w, h: x.h, cur: x.cur, l: x.l, s: x.s, m: x.m, l2: x.l2, who: x.who })),
    shDate: today(), shTime: '', shText: '', att: sortAtt((last?.att || []).map(a => ({ job: a.job, name: a.name, sign: null })))
  }),
  out: (r, c) => {
    const d = r.data, rows = d.rows || [], n = Math.max(0, rows.length - 21);
    const b = new Bld('risk', n ? [29, n] : null);
    b.v('A1', `위험성평가표 (${d.kind}평가)`);
    b.v('C4', c.siteFull); b.v('I4', `${dots(d.date)}${d.note ? ' (' + d.note + ')' : ''}`); b.v('I5', c.company); b.v('C6', d.team);
    const N = Math.max(21, rows.length);
    for (let i = 0; i < N; i++) {
      const x = rows[i], R = 9 + i;
      const vals = x ? [i + 1, x.w, x.h, x.cur, x.l || '', x.s || '', (x.l && x.s) ? x.l * x.s : '', x.m, x.l2 || '', x.who] : Array(10).fill('');
      vals.forEach((v, j) => b.vr(colL(j + 1) + R, v ?? ''));
    }
    const s = new Bld('risk_sign');
    s.v('C3', `${dots(d.shDate)}  ${d.shTime || ''}`);
    s.v('C4', d.shText || `${d.kind} 위험성평가 주요 위험요인·감소대책 공유`);
    for (let i = 0; i < 30; i++) {
      const a = d.att?.[i] || {}, L = i < 15, row = 7 + (i % 15);
      s.v((L ? 'B' : 'F') + row, a.job || ''); s.v((L ? 'C' : 'G') + row, a.name || ''); s.img((L ? 'D' : 'H') + row, a.sign);
    }
    return [b.done(), s.done()];
  }
};

const PERMIT_KINDS = { '굴착작업': 'permit_dig', '중량물 인양작업': 'permit_lift', '전기작업': 'permit_elec' };
const permitItems = kind => { const k = PERMIT_KINDS[kind]; const a = []; for (let r = 11; r <= 23; r++) a.push({ t: tv(k, 'B' + r), res: tv(k, 'B' + r) ? '적합' : '' }); return a; };
T.permit = {
  name: '안전작업허가서', ico: '허가', desc: '굴착 · 중량물 인양 · 전기 / 작업허가 대장',
  title: r => `${r.data.kind} 허가 제${r.data.no}호`,
  sub: r => `${dots(r.data.date)} · ${r.data.place || ''}`,
  tag: r => r.data.doneTime ? ['완료', 'ok'] : ['진행', 'y'],
  schema: () => [
    { t: 'h', l: '허가 개요' },
    { k: 'kind', l: '허가 작업', t: 'radio', o: Object.keys(PERMIT_KINDS), wide: 1, reset: 'items' },
    { k: 'no', l: '허가번호', ph: '2026-1212' }, { k: 'date', l: '작업일', t: 'date' },
    { k: 'start', l: '시작', t: 'time' }, { k: 'end', l: '종료', t: 'time' },
    { k: 'place', l: '작업장소' }, { k: 'mgr', l: '작업책임자' },
    { k: 'content', l: '작업내용', wide: 1 },
    { k: 'n', l: '투입인원(명)', t: 'number' }, { k: 'equip', l: '사용장비' },
    { t: 'fold', k: 'items', l: '안전조치 확인사항', sum: d => { const a = (d.items || []).filter(x => x.t); const c = v => a.filter(x => x.res === v).length; return `적합 ${c('적합')} · 부적합 ${c('부적합')} · 해당 없음 ${c('해당 없음')} / ${a.length}개`; }, fields: [
      { k: 'items', t: 'table', fixed: 1, cols: [{ k: 't', l: '확인사항', w: 2 }, { k: 'res', l: '결과', t: 'radio', o: ['적합', '부적합', '해당 없음'] }] }] },
    { k: 'extra', l: '추가 안전조치 · 허가 조건', t: 'textarea', wide: 1 },
    { t: 'h', l: '신청 · 확인 · 허가' },
    { k: 'nApp', l: '신청자(작업책임자) 성명' }, { k: 'sApp', l: '신청자 서명', t: 'sign' },
    { k: 'nChk', l: '확인자(관리감독자) 성명' }, { k: 'sChk', l: '확인자 서명', t: 'sign' },
    { k: 'nPer', l: '허가자(현장대리인) 성명' }, { k: 'sPer', l: '허가자 서명', t: 'sign' },
    { t: 'h', l: '작업 완료 확인' },
    { k: 'doneTime', l: '완료시간', t: 'time' }, { k: 'nDone', l: '확인자 성명' },
    { k: 'clean', l: '정리 상태', t: 'checks', o: ['장비·자재 정리', '개구부·단부 조치', '전원 차단'], wide: 1 },
    { k: 'sDone', l: '완료 확인 서명', t: 'sign' }
  ],
  blank: (c, last) => {
    const p = P(today()); const base = `${p.y}-${pad(p.m)}${pad(p.d)}`;
    const used = new Set([...recs.values()].filter(x => x.type === 'permit').map(x => x.data.no));
    let no = base, i = 2; while (used.has(no)) no = `${base}-${i++}`;
    const kind = last?.kind || '굴착작업';
    return { kind, no, date: today(), start: '07:00', end: '17:00', place: last?.place || c.addr + ', 오염부지', mgr: last?.mgr || c.sub,
      content: last?.content || '', n: last?.n || '', equip: last?.equip || '', items: permitItems(kind), extra: '',
      nApp: c.sub, sApp: null, nChk: c.sup, sChk: null, nPer: c.agent, sPer: null, doneTime: '', nDone: '', clean: [], sDone: null };
  },
  out: (r, c) => {
    const d = r.data, b = new Bld(PERMIT_KINDS[d.kind] || 'permit_dig');
    b.v('C4', c.siteFull); b.v('C5', `제 ${d.no} 호`); b.v('H5', `${dots(d.date)} ${d.start || ''}~${d.end || ''}`);
    b.v('C6', d.place); b.v('H6', d.mgr); b.v('C7', d.content); b.v('C8', d.n ? `${d.n}명` : ''); b.v('H8', d.equip);
    for (let i = 0; i < 13; i++) {
      const x = d.items?.[i] || {}, R = 11 + i;
      b.v('B' + R, x.t || ''); b.v('H' + R, x.res === '적합' ? '○' : ''); b.v('I' + R, x.res === '부적합' ? '○' : ''); b.v('J' + R, x.res === '해당 없음' ? '○' : '');
    }
    b.v('C25', d.extra || '');
    b.v('G29', d.nApp); b.v('G30', d.nChk); b.v('G31', d.nPer);
    b.img('J29', d.sApp); b.img('J30', d.sChk); b.img('J31', d.sPer);
    b.img('H2', d.sApp); b.img('I2', d.sChk); b.img('J2', d.sPer);
    b.v('C34', d.doneTime || ''); b.v('C35', box(['장비·자재 정리', '개구부·단부 조치', '전원 차단'], d.clean || [], '   '));
    b.v('C36', d.nDone || ''); b.img('H36:J36', d.sDone);
    return [b.done()];
  }
};

const PLAN_INS = () => SPECS ? ['A60', 'A61', 'A62', 'A63', 'F60', 'F61', 'F62', 'F63'].map(a => tv('plan', a)) : [];
const PLAN_SURVEY = () => SPECS ? [18, 19, 20, 21, 22, 23].map(r => tv('plan', 'A' + r)) : [];
T.plan = {
  name: '장비작업계획서', ico: '장비', desc: '차량계 건설기계 작업계획서 · 주지 확인',
  title: r => `${r.data.work || '장비작업'} 작업계획서`,
  sub: r => `${dots(r.data.d1)} ~ ${dots(r.data.d2)} · 장비 ${(r.data.eq || []).length}대`,
  schema: () => [
    { t: 'h', l: '1. 작업 개요' },
    { k: 'work', l: '공종/작업명' }, { k: 'place', l: '작업장소' },
    { k: 'd1', l: '작업기간 시작', t: 'date' }, { k: 'd2', l: '작업기간 끝', t: 'date' },
    { k: 'time', l: '작업시간', ph: '07:00 ~ 17:00' }, { k: 'n', l: '작업인원(명)', t: 'number' },
    { t: 'h', l: '2. 사용 장비 현황' },
    { k: 'eq', t: 'table', max: 20, add: '장비 추가', roster: 'machine', cols: [{ k: 'nm', l: '장비명' }, { k: 'sp', l: '규격/성능' }, { k: 'reg', l: '등록번호' }, { k: 'op', l: '조종원' }, { k: 'lic', l: '면허번호' }, { k: 'ins', l: '보험 유효기간' }, { k: 'chk', l: '검사 유효기간' }, { k: 'doc', l: '서류확인', t: 'check' }] },
    { t: 'fold', k: 'sv', l: '3. 사전조사', sum: d => { const b = (d.sv || []).filter(x => x.res === '불량').length; return b ? `불량 ${b}개 · 나머지 양호` : `${(d.sv || []).length}개 모두 양호`; }, fields: [
      { k: 'sv', t: 'table', fixed: 1, cols: [{ k: 't', l: '조사 항목', ro: 1 }, { k: 'res', l: '결과', t: 'radio', o: ['양호', '불량'] }, { k: 'act', l: '조치 내용' }] }] },
    { t: 'h', l: '4. 운행경로 및 장비 배치도' },
    { k: 'route', l: '배치도 사진 (도면 캡처 또는 현장 사진)', t: 'photo', wide: 1 },
    { t: 'fold', k: 'steps', l: '5. 작업방법 및 순서', sum: d => `${(d.steps || []).filter(x => x.t).length}단계 (기본 순서)`, fields: [
      { k: 'steps', t: 'table', fixed: 1, cols: [{ k: 't', l: '작업 순서' }] }] },
    { t: 'fold', k: 'pr', l: '6. 위험요인 및 안전대책', sum: d => `${(d.risks || []).filter(x => x.r).length}개 (기본 항목)`, fields: [
      { k: 'risks', t: 'table', fixed: 1, cols: [{ k: 'r', l: '위험요인', lib: 1 }, { k: 'm', l: '안전대책', w: 2 }] }] },
    { t: 'fold', k: 'ins', l: '7. 작업 전 장비 점검', sum: d => `${(d.ins || []).length} / ${PLAN_INS().length}개 확인`, fields: [
      { k: 'ins', t: 'checks', o: PLAN_INS(), wide: 1 }] },
    { t: 'h', l: '8. 작업지휘자 및 유도자' },
    { k: 'cmd', l: '작업지휘자' }, { k: 'guide', l: '유도자(신호수)' },
    { k: 'sig', l: '신호방법', t: 'checks', o: ['수신호', '호루라기', '무전기'] }, { k: 'sigEtc', l: '기타 신호방법' },
    { t: 'h', l: '작성 · 검토 · 승인' },
    { k: 'wDate', l: '작성일', t: 'date', wide: 1 },
    { k: 'nW', l: '작성자(협력업체)' }, { k: 'sW', l: '작성자 서명', t: 'sign' },
    { k: 'nR', l: '검토(관리감독자)' }, { k: 'sR', l: '검토 서명', t: 'sign' },
    { k: 'nA', l: '승인(안전보건관리책임자)' }, { k: 'sA', l: '승인 서명', t: 'sign' },
    { t: 'h', l: '근로자 주지 확인서' },
    { k: 'ackDate', l: '주지 일자', t: 'date', wide: 1 },
    { k: 'ack', t: 'table', max: 25, add: '근로자 추가', roster: 'worker', cols: [{ k: 'org', l: '소속' }, { k: 'name', l: '성명' }, { k: 'job', l: '직종' }, { k: 'sign', l: '서명', t: 'sign' }] },
    { k: 'nK1', l: '주지자' }, { k: 'sK1', l: '주지자 서명', t: 'sign' },
    { k: 'nK2', l: '관리감독자' }, { k: 'sK2', l: '관리감독자 서명', t: 'sign' },
    { k: 'nK3', l: '안전보건관리책임자' }, { k: 'sK3', l: '안전보건관리책임자 서명', t: 'sign' }
  ],
  blank: (c, last) => ({
    work: last?.work || '', place: last?.place || c.addr, d1: today(), d2: today(), time: '07:00 ~ 17:00', n: '',
    eq: clone(last?.eq) || [{ nm: '굴착기', sp: '', reg: '', op: '', lic: '', ins: '', chk: '', doc: false }, { nm: '덤프트럭', sp: '', reg: '', op: '', lic: '', ins: '', chk: '', doc: false }],
    sv: PLAN_SURVEY().map(t => ({ t, res: '양호', act: '' })), route: null,
    steps: [40, 41, 42, 43, 44, 45].map(r => ({ t: tv('plan', 'B' + r) })),
    risks: [49, 50, 51, 52, 53, 54, 55, 56].map(r => ({ r: tv('plan', 'B' + r), m: tv('plan', 'E' + r) })),
    ins: PLAN_INS(), cmd: c.sub, guide: '', sig: ['수신호', '무전기'], sigEtc: '',
    wDate: today(), nW: c.sub, sW: null, nR: c.sup, sR: null, nA: c.agent, sA: null,
    ackDate: today(), ack: [], nK1: c.sub, sK1: null, nK2: c.sup, sK2: null, nK3: c.agent, sK3: null
  }),
  out: (r, c) => {
    const d = r.data, eq = d.eq || [], n = Math.max(0, eq.length - 4);
    const b = new Bld('plan', n ? [13, n] : null);
    b.v('C4', c.site); b.v('H4', d.work); b.v('C5', d.place); b.v('H5', d.n ? `${d.n} 명` : '');
    b.v('C6', `${dots(d.d1)} ~ ${dots(d.d2)}`); b.v('H6', d.time);
    for (let i = 0; i < Math.max(4, eq.length); i++) {
      const x = eq[i] || {}, R = 10 + i;
      [['A', x.nm ? i + 1 : ''], ['B', x.nm], ['C', x.sp], ['E', x.reg], ['F', x.op], ['G', x.lic], ['H', x.ins], ['I', x.chk], ['J', x.nm ? (x.doc ? '■' : '□') : '']]
        .forEach(([col, v]) => b.vr(col + R, v ?? ''));
    }
    (d.sv || []).forEach((x, i) => { b.v('D' + (18 + i), box(['양호', '불량'], x.res, '   ')); b.v('F' + (18 + i), x.act || ''); });
    b.img('A26:J38', d.route);
    for (let i = 0; i < 6; i++) { const t = d.steps?.[i]?.t || ''; b.v('B' + (40 + i), t); }
    for (let i = 0; i < 8; i++) { const x = d.risks?.[i] || {}; b.v('B' + (49 + i), x.r || ''); b.v('E' + (49 + i), x.m || ''); b.v('A' + (49 + i), x.r ? i + 1 : ''); }
    const ins = PLAN_INS(), pos = ['E60', 'E61', 'E62', 'E63', 'J60', 'J61', 'J62', 'J63'];
    ins.forEach((t, i) => b.v(pos[i], (d.ins || []).includes(t) ? '■' : '□'));
    b.v('C66', d.cmd); b.v('H66', d.guide);
    b.v('C67', box(['수신호', '호루라기', '무전기'], d.sig || []) + `    ${d.sigEtc ? '■' : '□'} 기타 (${d.sigEtc || '               '})`);
    const p = P(d.wDate); b.v('A69', `${p.y} 년  ${p.m} 월  ${p.d} 일`);
    b.v('A71', `${d.nW || ''}          (서명)`); b.v('D71', `${d.nR || ''}          (서명)`); b.v('G71', `${d.nA || ''}          (서명)`);
    b.img('A71:C71', d.sW); b.img('D71:F71', d.sR); b.img('G71:J71', d.sA);
    const k = new Bld('plan_ack');
    k.v('C3', d.work); k.v('H3', dots(d.ackDate));
    for (let i = 0; i < 25; i++) { const a = d.ack?.[i] || {}, R = 6 + i; k.v('B' + R, a.org || ''); k.v('D' + R, a.name || ''); k.v('F' + R, a.job || ''); k.img('H' + R + ':J' + R, a.sign); }
    k.v('A33', `${d.nK1 || ''}          (서명)`); k.v('D33', `${d.nK2 || ''}          (서명)`); k.v('G33', `${d.nK3 || ''}          (서명)`);
    k.img('A33:C33', d.sK1); k.img('D33:F33', d.sK2); k.img('G33:J33', d.sK3);
    return [b.done(), k.done()];
  }
};

const EDU_ITEMS = () => SPECS ? [16, 17, 18, 19, 20, 21].map(r => tv('edu', 'A' + r)).concat([16, 17, 18, 19, 20, 21].map(r => tv('edu', 'F' + r))) : [];
const PPE = ['안전모', '안전화', '각반', '안전조끼', '안전장갑', '보안경', '방진 마스크', '귀마개', '기 타'];
T.edu = {
  name: '신규채용자 교육·보호구', ico: '교육', desc: '채용 시 교육 · 보호구 지급 확인서',
  title: r => `${r.data.name || '이름 없음'} 교육·보호구 확인서`,
  sub: r => `${dots(r.data.date)} · ${r.data.company || ''} · ${r.data.job || ''}`,
  schema: () => [
    { t: 'h', l: '1. 인적사항', one: 'worker', toRoster: 1 },
    { k: 'company', l: '소속(업체명)' }, { k: 'name', l: '성명' }, { k: 'birth', l: '생년월일', ph: '1965년 04월 21일' },
    { k: 'job', l: '직종' }, { k: 'phone', l: '연락처', t: 'tel' },
    { k: 'face', l: '인적사항 사진 (선택)', t: 'photo' },
    { t: 'h', l: '2. 안전보건교육' },
    { k: 'date', l: '교육일', t: 'date' }, { k: 'place', l: '장소' },
    { k: 'start', l: '시작', t: 'time' }, { k: 'end', l: '종료', t: 'time' },
    { k: 'cls', l: '교육구분', t: 'radio', o: ['채용 시 교육(8시간 이상)', '일용근로자 채용 시 교육(1시간 이상)'], wide: 1 },
    { k: 'basic', l: '기초안전보건교육', t: 'radio', o: ['이수증 확인', '미확인'] }, { k: 'basicNo', l: '이수번호' },
    { t: 'fold', k: 'items', l: '교육 내용', sum: d => `12개 중 ${(d.items || []).length}개 실시`, fields: [{ k: 'items', t: 'checks', o: EDU_ITEMS(), wide: 1 }] },
    { t: 'fold', k: 'ppe', l: '3. 안전보호구 지급', sum: d => { const g = (d.ppe || []).filter(x => x.q); return g.length ? g.map(x => `${x.it} ${x.q}`).join(', ') : '지급 수량 입력 전'; }, fields: [
      { t: 'h', l: '', ppeAll: 1 },
      { k: 'ppe', t: 'table', fixed: 1, cols: [{ k: 'it', l: '품목', ro: 1 }, { k: 'sp', l: '규격·사이즈' }, { k: 'q', l: '수량' }, { k: 'd', l: '지급일' }] }] },
    { t: 'h', l: '4. 서약 및 확인' },
    { k: 'sDate', l: '확인일', t: 'date', wide: 1 },
    { k: 's1', l: '교육이수·보호구수령자 서명', t: 'sign' }, { k: 'n2', l: '교육 실시자' }, { k: 's2', l: '교육 실시자 서명', t: 'sign' },
    { k: 'n3', l: '보호구 지급자' }, { k: 's3', l: '보호구 지급자 서명', t: 'sign' },
    { k: 'n4', l: '안전보건관리책임자(확인)' }, { k: 's4', l: '안전보건관리책임자 서명', t: 'sign' },
    { t: 'h', l: '5. 사진' },
    { k: 'pEdu', l: '교육 실시 사진', t: 'photo' }, { k: 'pCert', l: '기초안전보건교육 이수증', t: 'photo' }
  ],
  blank: (c, last) => ({
    company: last?.company || '', name: '', birth: '', job: '', phone: '010-', face: null,
    date: today(), place: '현장사무실', start: '07:00', end: '08:00', cls: '일용근로자 채용 시 교육(1시간 이상)', basic: '이수증 확인', basicNo: '',
    items: EDU_ITEMS(), ppe: PPE.map((it, i) => ({ it, sp: tv('edu', colL(i + 2) + '25'), q: '', d: '' })),
    sDate: today(), s1: null, n2: last?.n2 || c.sub, s2: null, n3: last?.n3 || c.sub, s3: null, n4: last?.n4 || c.agent, s4: null, pEdu: null, pCert: null
  }),
  out: (r, c) => {
    const d = r.data, b = new Bld('edu'), p = P(d.date);
    b.v('C4', c.site); b.v('C5', d.company); b.v('C6', d.name); b.v('C7', d.birth); b.v('C8', d.job); b.v('C9', d.phone);
    b.img('H4:J9', d.face);
    const hrs = (() => { const [a, b2] = [d.start, d.end].map(t => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; }); const h = (b2 - a) / 60; return h > 0 ? (Math.round(h * 10) / 10) : ''; })();
    b.v('C12', `     ${p.y}년  ${p.m}월  ${p.d}일    ${d.start || ''}    ~  ${d.end || ''}   ( ${hrs}시간)`);
    b.v('I12', d.place);
    b.v('C13', box(['채용 시 교육(8시간 이상)', '일용근로자 채용 시 교육(1시간 이상)'], d.cls));
    b.v('C14', `${box(['이수증 확인', '미확인'], d.basic)}        이수번호 : ${d.basicNo || ''}`);
    EDU_ITEMS().forEach((t, i) => b.v((i < 6 ? 'E' : 'J') + (16 + (i % 6)), (d.items || []).includes(t) ? '■' : '□'));
    (d.ppe || []).forEach((x, i) => { const C = colL(i + 2); b.v(C + '25', x.sp || ''); b.v(C + '26', x.q || ''); b.v(C + '27', x.d || ''); });
    const q = P(d.sDate); b.v('A31', `${q.y} 년  ${q.m} 월  ${q.d} 일`);
    b.v('A33', `${d.name || ''}          (서명)`); b.v('D33', `${d.n2 || ''}     (서명)`); b.v('F33', `${d.n3 || ''}     (서명)`); b.v('H33', `${d.n4 || ''}          (서명)`);
    b.img('A33:C33', d.s1); b.img('D33:E33', d.s2); b.img('F33:G33', d.s3); b.img('H33:J33', d.s4);
    b.img('A36:E43', d.pEdu); b.img('F36:J43', d.pCert);
    return [b.done()];
  }
};

T.meeting = {
  name: '안전회의록', ico: '회의', desc: '정기 · 수시 · 특별 안전회의',
  title: r => `${r.data.kind} 안전회의 ${dots(r.data.date)}`,
  sub: r => lines(r.data.agenda)[0] || '',
  schema: () => [
    { t: 'h', l: '회의 개요' },
    { k: 'kind', l: '회의구분', t: 'radio', o: ['정기', '수시', '특별'], wide: 1 },
    { k: 'date', l: '일자', t: 'date' }, { k: 'place', l: '장소' },
    { k: 'start', l: '시작', t: 'time' }, { k: 'end', l: '종료', t: 'time' },
    { k: 'host', l: '주관자' }, { k: 'writer', l: '작성자' },
    { t: 'h', l: '안건과 결정사항' },
    { k: 'agenda', l: '1. 회의 안건', t: 'textarea', wide: 1, rows: 4 },
    { k: 'dec', l: '2. 논의 및 결정사항', t: 'textarea', wide: 1, rows: 6 },
    { k: 'acts', t: 'table', max: 5, add: '조치사항 추가', cols: [{ k: 't', l: '3. 조치 내용', w: 2 }, { k: 'who', l: '담당' }, { k: 'due', l: '기한', t: 'date' }] },
    { t: 'h', l: '4. 참석자' },
    { k: 'att', t: 'table', max: 16, add: '참석자 추가', roster: 'worker', cols: [{ k: 'org', l: '소속' }, { k: 'name', l: '성명' }, { k: 'job', l: '직종' }, { k: 'sign', l: '서명', t: 'sign' }] },
    { t: 'h', l: '회의 사진' },
    { k: 'p1', l: '회의 사진 1', t: 'photo' }, { k: 'p2', l: '회의 사진 2', t: 'photo' },
    { t: 'h', l: '결재 (작성 · 검토 · 승인)' },
    { k: 'nW', l: '작성 성명' }, { k: 'sW', l: '작성 서명', t: 'sign' },
    { k: 'nR', l: '검토 성명' }, { k: 'sR', l: '검토 서명', t: 'sign' },
    { k: 'nA', l: '승인 성명' }, { k: 'sA', l: '승인 서명', t: 'sign' }
  ],
  blank: (c, last) => ({
    kind: '정기', date: today(), place: '현장사무실', start: '10:00', end: '11:00', host: c.agent, writer: c.sub,
    agenda: '', dec: '', acts: [], att: sortAtt((last?.att || []).map(a => ({ org: a.org, name: a.name, job: a.job, sign: null }))), p1: null, p2: null,
    nW: c.sub, sW: null, nR: c.sup, sR: null, nA: c.agent, sA: null
  }),
  out: (r, c) => {
    const d = r.data, b = new Bld('meeting');
    b.v('C4', box(['정기', '수시', '특별'], d.kind)); b.v('C5', c.siteFull);
    b.v('C6', `${dots(d.date)}  ${d.start || ''} ~ ${d.end || ''}`); b.v('H6', d.place); b.v('C7', d.host); b.v('H7', d.writer);
    b.v('A10', d.agenda || ''); b.v('A16', d.dec || '');
    for (let i = 0; i < 5; i++) { const x = d.acts?.[i] || {}; b.v('B' + (25 + i), x.t || ''); b.v('G' + (25 + i), x.who || ''); b.v('I' + (25 + i), x.due ? dots(x.due) : ''); }
    for (let i = 0; i < 16; i++) {
      const a = d.att?.[i] || {}, L = i < 8, R = 33 + (i % 8), cs = L ? ['B', 'C', 'D', 'E'] : ['G', 'H', 'I', 'J'];
      b.v(cs[0] + R, a.org || ''); b.v(cs[1] + R, a.name || ''); b.v(cs[2] + R, a.job || ''); b.img(cs[3] + R, a.sign);
    }
    b.img('A43:E50', d.p1); b.img('F43:J50', d.p2);
    b.img('H2', d.sW); b.img('I2', d.sR); b.img('J2', d.sA);
    return [b.done()];
  }
};

T.report = {
  name: '안전신고', ico: '신고', desc: '위험 발견 · 아차사고 신고와 조치',
  title: r => `${r.data.cat} · ${r.data.place || '위치 미입력'}`,
  sub: r => `${dots(r.data.date)} · ${r.data.content || ''}`,
  tag: r => r.data.status === '조치완료' ? ['조치완료', 'ok'] : r.data.status === '조치중' ? ['조치중', 'y'] : ['접수', 'red'],
  schema: () => [
    { t: 'h', l: '신고 내용' },
    { k: 'date', l: '발견일', t: 'date' }, { k: 'reporter', l: '신고자' },
    { k: 'place', l: '위치', wide: 1 },
    { k: 'cat', l: '유형', t: 'radio', o: ['불안전한 상태', '불안전한 행동', '아차사고', '기타'], wide: 1 },
    { k: 'level', l: '위험도', t: 'radio', o: ['상', '중', '하'] },
    { k: 'content', l: '내용', t: 'textarea', wide: 1 },
    { k: 'before', l: '조치 전 사진', t: 'photo', wide: 1 },
    { t: 'h', l: '조치' },
    { k: 'status', l: '처리 상태', t: 'radio', o: ['접수', '조치중', '조치완료'], wide: 1 },
    { k: 'action', l: '조치 내용', t: 'textarea', wide: 1 },
    { k: 'actDate', l: '조치일', t: 'date' }, { k: 'actor', l: '조치자' },
    { k: 'after', l: '조치 후 사진', t: 'photo', wide: 1 },
    { k: 'nChk', l: '확인자(안전보건관리책임자)' }, { k: 'sChk', l: '확인 서명', t: 'sign' }
  ],
  blank: c => ({ date: today(), reporter: '', place: '', cat: '불안전한 상태', level: '중', content: '', before: null, status: '접수', action: '', actDate: '', actor: '', after: null, nChk: c.agent, sChk: null }),
  out: (r, c) => {
    const d = r.data, g = new Gen('안전신고 조치 보고서');
    g.title('안전신고 조치 보고서');
    g.pair('현 장 명', c.siteFull, '발 견 일', dots(d.date));
    g.pair('위    치', d.place, '신 고 자', d.reporter);
    g.full('유    형', box(['불안전한 상태', '불안전한 행동', '아차사고', '기타'], d.cat, '   '));
    g.full('위 험 도', box(['상', '중', '하'], d.level));
    g.text('신고 내용', d.content, 3);
    g.photos(['■ 조치 전 사진', '■ 조치 후 사진'], [d.before, d.after], 10);
    g.full('처리 상태', box(['접수', '조치중', '조치완료'], d.status));
    g.text('조치 내용', d.action, 3);
    g.pair('조 치 일', dots(d.actDate), '조 치 자', d.actor);
    g.sign('확인자(안전보건관리책임자)', d.nChk, d.sChk);
    return [g.done()];
  }
};

T.photo = {
  name: '사진대지', ico: '사진', desc: '현장 사진을 모아 사진대지로 출력',
  title: r => `사진대지 · ${r.data.part || dots(r.data.date)}`,
  sub: r => `${dots(r.data.date)} · 사진 ${(r.data.items || []).filter(x => x.p).length}장`,
  schema: () => [
    { t: 'h', l: '사진대지 개요' },
    { k: 'title', l: '공사명', wide: 1 }, { k: 'date', l: '촬영일', t: 'date' }, { k: 'part', l: '공종 / 구분' },
    { t: 'h', l: '사진' },
    { k: 'items', t: 'table', max: 24, add: '사진 추가', cols: [{ k: 'p', l: '사진', t: 'photo' }, { k: 'loc', l: '위치' }, { k: 'desc', l: '내용', w: 2 }] }
  ],
  blank: c => ({ title: c.siteFull, date: today(), part: '', items: [{ p: null, loc: '', desc: '' }, { p: null, loc: '', desc: '' }] }),
  out: (r, c) => {
    const d = r.data, g = new Gen('사진대지');
    g.title('사 진 대 지');
    g.pair('공 사 명', d.title || c.siteFull, '촬 영 일', dots(d.date));
    g.full('공종/구분', d.part);
    const it = d.items || [];
    for (let i = 0; i < Math.max(2, it.length); i += 2) {
      const a = it[i] || {}, b = it[i + 1] || {};
      g.photos(null, [a.p, b.p], 9);
      g.caps([a.loc ? `위치: ${a.loc}` : '', b.loc ? `위치: ${b.loc}` : ''], [a.desc || '', b.desc || '']);
    }
    return [g.done()];
  }
};

/* ───────── 명부 (한 번 등록 → 서류에서 골라 쓰기) ───────── */
const ROSTER = ['worker', 'machine'];
const daysLeft = s => { if (!s) return null; const p = P(s), t = P(today()); return Math.round((new Date(p.y, p.m - 1, p.d) - new Date(t.y, t.m - 1, t.d)) / 864e5); };
const expTag = d => { const v = [daysLeft(d.ins), daysLeft(d.chk)].filter(x => x !== null); if (!v.length) return null; const m = Math.min(...v); return m < 0 ? ['만료', 'red'] : m <= 14 ? [`${m}일 남음`, 'y'] : null; };
T.worker = {
  roster: 1, name: '근로자 명부', ico: '명부', desc: '한 번 등록하면 TBM·회의·교육 서류에서 골라 써요',
  title: r => `${r.data.name || '이름 없음'}${r.data.job ? ' · ' + r.data.job : ''}`,
  sub: r => [r.data.org, r.data.phone && r.data.phone !== '010-' ? r.data.phone : '', r.data.basicNo ? '기초교육 ' + r.data.basicNo : ''].filter(Boolean).join(' · '),
  tag: r => r.data.active === '종료' ? ['종료', ''] : ['근무중', 'ok'],
  schema: () => [
    { t: 'h', l: '근로자 정보' },
    { k: 'name', l: '성명' }, { k: 'job', l: '직종', ph: '굴삭기 운전원, 신호수 …' },
    { k: 'org', l: '소속(업체명)' }, { k: 'phone', l: '연락처', t: 'tel' },
    { k: 'birth', l: '생년월일', ph: '1965년 04월 21일' }, { k: 'basicNo', l: '기초안전보건교육 이수번호' },
    { k: 'active', l: '상태', t: 'radio', o: ['근무중', '종료'], wide: 1 },
    { k: 'memo', l: '메모', t: 'textarea', wide: 1, rows: 2 }
  ],
  blank: () => ({ name: '', job: '', org: '', phone: '010-', birth: '', basicNo: '', active: '근무중', memo: '' })
};
T.machine = {
  roster: 1, name: '장비 명부', ico: '기계', desc: '등록번호·조종원·보험·검사 기간 · 만료 알림',
  title: r => `${r.data.nm || '장비'} ${r.data.reg || ''}`.trim(),
  sub: r => [r.data.sp, r.data.op ? '조종원 ' + r.data.op : '', r.data.ins ? '보험 ' + dots(r.data.ins) : '', r.data.chk ? '검사 ' + dots(r.data.chk) : ''].filter(Boolean).join(' · '),
  tag: r => r.data.active === '반출' ? ['반출', ''] : (expTag(r.data) || ['반입중', 'ok']),
  schema: () => [
    { t: 'h', l: '장비 정보' },
    { k: 'nm', l: '장비명', ph: '굴착기, 덤프트럭, 살수차 …' }, { k: 'sp', l: '규격/성능', ph: '0.8㎥ (20톤급), 25톤' },
    { k: 'reg', l: '등록번호' }, { k: 'op', l: '조종원' }, { k: 'lic', l: '면허번호' },
    { k: 'ins', l: '보험 유효기간(만료일)', t: 'date' }, { k: 'chk', l: '검사 유효기간(만료일)', t: 'date' },
    { k: 'active', l: '상태', t: 'radio', o: ['반입중', '반출'], wide: 1 },
    { k: 'memo', l: '메모', t: 'textarea', wide: 1, rows: 2 }
  ],
  blank: () => ({ nm: '굴착기', sp: '', reg: '', op: '', lic: '', ins: '', chk: '', active: '반입중', memo: '' })
};
function rosterRow(f, d, kind) {
  const row = {}; f.cols.forEach(c => row[c.k] = c.t === 'sign' || c.t === 'photo' ? null : c.t === 'check' ? false : '');
  if (kind === 'worker') { for (const k of ['job', 'name', 'org']) if (k in row) row[k] = d[k] || ''; }
  else Object.assign(row, { nm: d.nm || '', sp: d.sp || '', reg: d.reg || '', op: d.op || '', lic: d.lic || '', ins: dots(d.ins), chk: dots(d.chk), doc: !!(d.ins && d.chk) });
  return row;
}
function pickRoster(kind, multi, already = new Set()) {
  return new Promise(ok => {
    const o = kind === 'worker' ? attOrder() : [], rk = r => { const i = o.indexOf((r.data.name || '').replace(/\s+/g, '')); return i < 0 ? o.length : i; };
    const list = docsOf(kind).filter(r => r.data.active !== '종료' && r.data.active !== '반출').sort((a, b) => rk(a) - rk(b) || T[kind].title(a).localeCompare(T[kind].title(b), 'ko'));
    if (!list.length) { toast(`${T[kind].name}가 비어 있어요. 메뉴의 ${T[kind].name}에서 먼저 등록해 주세요.`); return ok([]); }
    const ov = modal(`<h4>${esc(T[kind].name)}에서 ${multi ? '고르기 (여러 명)' : '고르기'}</h4><input id="rq" placeholder="이름·직종·업체 검색">
      ${multi ? '<div class="row"><button class="btn sm" data-x="all">전체 선택</button><button class="btn sm" data-x="none">선택 해제</button></div>' : ''}
      <div class="lib" id="rl">${list.map(r => { const key = kind === 'worker' ? r.data.name : r.data.reg || r.data.nm; const on = already.has(key); const tg = T[kind].tag?.(r);
        return `<label data-s="${esc(T[kind].title(r) + ' ' + T[kind].sub(r))}"><input type="${multi ? 'checkbox' : 'radio'}" name="rp" value="${esc(r.id)}"${on ? ' checked disabled' : ''}><span><b>${esc(T[kind].title(r))}</b>${esc(T[kind].sub(r))}${on ? ' (이미 있음)' : ''}${tg && tg[1] === 'red' || tg?.[1] === 'y' ? ` <span class="tag ${tg[1]}">${esc(tg[0])}</span>` : ''}</span></label>`; }).join('')}</div>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-x="0">취소</button><button class="btn pri" data-x="1">넣기</button></div>`);
    $('#rq', ov).oninput = e => $$('#rl label', ov).forEach(l => { l.hidden = !l.dataset.s.includes(e.target.value.trim()); });
    ov.addEventListener('click', e => {
      const x = e.target.dataset.x; if (!x) return;
      if (x === 'all' || x === 'none') { $$('#rl input:not(:disabled)', ov).forEach(i => { if (!i.closest('label').hidden) i.checked = x === 'all'; }); return; }
      const sel = x === '1' ? $$('#rl input:checked:not(:disabled)', ov).map(i => recs.get(i.value).data) : [];
      ov.remove(); ok(sel);
    });
  });
}

/* ───────── 자료 옮기기 (Claude 버전 → 구글 버전) ───────── */
const isRef = v => v && typeof v === 'object' && !Array.isArray(v) && (('a' in v) || ('d' in v) || ('g' in v)) && Object.keys(v).length === 1;
async function mapRefs(v, fn) {
  if (isRef(v)) return await fn(v);
  if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await mapRefs(x, fn)); return o; }
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await mapRefs(x, fn); return o; }
  return v;
}
async function exportData() {
  const list = [...recs.values()], done = new Map(), docs = [];
  for (const r of list) docs.push(await mapRefs(clone(r), async ref => {
    const u = refURL(ref); if (!u) return null; if (u.startsWith('data:')) return { d: u };
    if (!done.has(u)) { try { done.set(u, await blobURL(await (await fetch(u)).blob())); } catch { done.set(u, ''); } }
    return done.get(u) ? { d: done.get(u) } : null;
  }));
  const conv = async ref => { const u = refURL(ref); if (!u) return null; if (u.startsWith('data:')) return { d: u }; try { return { d: await blobURL(await (await fetch(u)).blob()) }; } catch { return null; } };
  return { kind: 'osan-safety-backup', v: 1, cfg: await mapRefs(clone(cfg), conv), docs };
}
async function exportAll() {
  const list = [...recs.values()]; if (!list.length) return toast('옮길 자료가 없어요');
  toast(`자료 ${list.length}건과 사진을 묶는 중…`);
  try {
    const data = await exportData();
    const p = P(today());
    await saveFile(`안전서류_자료옮기기_${p.y}${String(p.m).padStart(2, '0')}${String(p.d).padStart(2, '0')}.json`, new TextEncoder().encode(JSON.stringify(data)));
  } catch (e) { toast('묶지 못했어요: ' + (e?.message || e)); }
}
function importAll() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    let j; try { j = JSON.parse(await f.text()); } catch { return toast('파일을 읽지 못했어요'); }
    await importData(j);
  };
  i.click();
}
async function importData(j, yes) {
    if (j?.kind !== 'osan-safety-backup' || !Array.isArray(j.docs)) return toast('안전서류 자료 파일이 아니에요');
    const todo = j.docs.filter(d => d?.id && T[d.type] && !((recs.get(d.id)?.updatedAt || 0) >= (d.updatedAt || 0)));
    if (!yes && !(await ask(`자료 ${todo.length}건을 가져올까요? (이미 있는 같은 서류 ${j.docs.length - todo.length}건은 건너뜀)`, '가져오기'))) return;
    let n = 0;
    for (const d of todo) {
      n++; status(`가져오는 중 ${n}/${todo.length}`);
      const r = await mapRefs(d, async ref => { if (!ref.d) return ref.g ? ref : null; const b = await (await fetch(ref.d)).blob(); return await storeBlob(b); });
      recs.set(r.id, r); await saveRec(r.id);
    }
    if (j.cfg && (yes || await ask('현장 설정(공사명·담당자 등)도 가져올까요?', '가져오기'))) await saveCfg(normCfg(await mapRefs({ ...j.cfg }, async ref => { if (!ref.d) return ref.g ? ref : null; return await storeBlob(await (await fetch(ref.d)).blob()); })));
    status(); route(); toast(`${todo.length}건을 가져왔어요`); return todo.length;
}

function addRoster(kind, x) {
  const data = kind === 'worker'
    ? { ...T.worker.blank(), name: (x.name || '').trim(), job: x.job || '', org: x.org || '', phone: x.phone || '010-', birth: x.birth || '', basicNo: x.basicNo || '' }
    : { ...T.machine.blank(), nm: x.nm || '기타', sp: x.sp || '', reg: x.reg || '', op: x.op || '', lic: x.lic || '', ins: toISO(x.ins), chk: toISO(x.chk) };
  const r = { id: uid(), type: kind, createdAt: Date.now(), updatedAt: Date.now(), data }; touchR(r); return r;
}
const toISO = s => { const m = String(s || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
function bootRoster(kind) {
  const known = new Set(docsOf(kind).map(r => rosterKey(kind, r.data))); let n = 0;
  const src = kind === 'worker'
    ? [...recs.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).flatMap(r => [...(r.data.att || []), ...(r.data.ack || [])])
    : docsOf('plan').flatMap(r => r.data.eq || []);
  for (const x of src) { const key = rosterKey(kind, x); if (!key || known.has(key) || (kind === 'machine' && !x.reg)) continue; known.add(key); addRoster(kind, x); n++; }
  toast(n ? `${n}${kind === 'worker' ? '명' : '대'}을 명부에 넣었어요. 연락처·이수번호는 하나씩 채워 주세요.` : '새로 넣을 사람이 없어요'); route();
}

/* ───────── 엑셀 양식 채우기 도구 ───────── */
function growSpec(spec, after, n) {
  const s = clone(spec), cells = {};
  for (const [a, v] of Object.entries(s.cells)) { const p = pA(a); cells[p.r > after ? colL(p.c) + (p.r + n) : a] = v; }
  for (let i = 1; i <= n; i++) for (let c = 1; c <= s.maxC; c++) { const src = spec.cells[colL(c) + after]; if (src) cells[colL(c) + (after + i)] = { s: src.s }; }
  s.cells = cells;
  const ms = [];
  for (const m of s.merges) {
    const q = pR(m);
    if (q.r1 > after) { q.r1 += n; q.r2 += n; }
    ms.push(q);
    if (q.r1 === after && q.r2 === after) for (let i = 1; i <= n; i++) ms.push({ ...q, r1: after + i, r2: after + i });
  }
  s.merges = ms.map(q => `${colL(q.c1)}${q.r1}:${colL(q.c2)}${q.r2}`);
  s.rows.splice(after, 0, ...Array(n).fill(s.rows[after - 1]));
  s.maxR += n;
  return s;
}
class Bld {
  constructor(key, grow) { this.spec = SPECS[key]; this.after = 0; this.n = 0; if (grow) { [this.after, this.n] = grow; this.spec = growSpec(this.spec, this.after, this.n); } this.set = {}; this.imgs = []; }
  m(a) { return this.n ? a.replace(/([A-Z]+)(\d+)/g, (x, c, r) => c + (+r > this.after ? +r + this.n : r)) : a; }
  v(a, val) { this.set[this.m(a)] = val ?? ''; }
  vr(a, val) { this.set[a] = val ?? ''; }
  img(rg, ref) {
    if (!ref) return;
    const r = this.m(rg.includes(':') ? rg : rg + ':' + rg), tl = r.split(':')[0];
    if (!(tl in this.set) && /사진 부착|사진 넣기|도면 캡처/.test(this.spec.cells[tl]?.v ?? '')) this.set[tl] = '';
    this.imgs.push({ rg: r, ref });
  }
  done() {
    /* 양식 안의 '엑셀에서 사진 넣는 방법' 안내 문구는 완성본에 찍히지 않게 */
    for (const [a, c] of Object.entries(this.spec.cells)) {
      if (a in this.set || typeof c.v !== 'string' || !c.v.includes('셀 선택 →')) continue;
      this.set[a] = c.v.replace(/\(?[^\n(]*셀 선택 →[^\n]*\)?/g, '').replace(/^사진 넣기$/m, '').trim();
    }
    return { spec: this.spec, set: this.set, imgs: this.imgs };
  }
}
/* 양식 파일이 없는 서류(안전신고, 사진대지)는 같은 스타일로 만들어 씀 */
class Gen {
  constructor(name) {
    this.s = { key: name, sheet: name, maxR: 0, maxC: 10, cols: [6, 10, 10, 10, 10, 6, 10, 10, 10, 10], rows: [], merges: [], styles: [], cells: {}, print: { orient: 'portrait', margins: [0.4, 0.4, 0.5, 0.5] } };
    this.si = new Map(); this.set = {}; this.imgs = [];
  }
  st(o) { const k = JSON.stringify(o); if (!this.si.has(k)) { this.si.set(k, this.s.styles.length); this.s.styles.push(o); } return this.si.get(k); }
  row(h = 20) { this.s.rows.push(h); return ++this.s.maxR; }
  put(c1, r1, c2, r2, v, o = {}, border = true) {
    const st = this.st({ fn: '맑은 고딕', sz: 10, h: 'center', v: 'center', w: 1, ...o, ...(border ? { bd: { l: 'thin', r: 'thin', t: 'thin', b: 'thin' } } : {}) });
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) this.s.cells[colL(c) + r] = { s: st };
    if (v !== '' && v != null) this.s.cells[colL(c1) + r1].v = v;
    if (c1 !== c2 || r1 !== r2) this.s.merges.push(`${colL(c1)}${r1}:${colL(c2)}${r2}`);
  }
  title(t) { const r = this.row(30); this.row(10); this.put(1, r, 10, r, t, { sz: 18, b: 1 }, false); }
  pair(l1, v1, l2, v2) { const r = this.row(24); this.put(1, r, 2, r, l1, { b: 1, bg: 'FFD9E1F2' }); this.put(3, r, 5, r, v1, { h: 'left' }); this.put(6, r, 7, r, l2, { b: 1, bg: 'FFD9E1F2' }); this.put(8, r, 10, r, v2, { h: 'left' }); }
  full(l, v) { const r = this.row(24); this.put(1, r, 2, r, l, { b: 1, bg: 'FFD9E1F2' }); this.put(3, r, 10, r, v, { h: 'left' }); }
  text(l, v, n) { const r = this.row(22); for (let i = 1; i < n; i++) this.row(22); this.put(1, r, 2, r + n - 1, l, { b: 1, bg: 'FFD9E1F2' }); this.put(3, r, 10, r + n - 1, v, { h: 'left', v: 'top' }); }
  photos(heads, refs, n) {
    if (heads) { const r = this.row(22); this.put(1, r, 5, r, heads[0], { b: 1, h: 'left' }, false); this.put(6, r, 10, r, heads[1], { b: 1, h: 'left' }, false); }
    const r = this.row(24); for (let i = 1; i < n; i++) this.row(24);
    this.put(1, r, 5, r + n - 1, refs[0] ? '' : '(사진 없음)', { fc: 'FF999999' }); this.put(6, r, 10, r + n - 1, refs[1] ? '' : '(사진 없음)', { fc: 'FF999999' });
    if (refs[0]) this.imgs.push({ rg: `A${r}:E${r + n - 1}`, ref: refs[0] });
    if (refs[1]) this.imgs.push({ rg: `F${r}:J${r + n - 1}`, ref: refs[1] });
  }
  caps(a, b) { const r = this.row(20), r2 = this.row(30); this.put(1, r, 5, r, a[0], { h: 'left' }); this.put(6, r, 10, r, a[1], { h: 'left' }); this.put(1, r2, 5, r2, b[0], { h: 'left', v: 'top' }); this.put(6, r2, 10, r2, b[1], { h: 'left', v: 'top' }); this.row(8); }
  sign(l, name, ref) { this.row(10); const r = this.row(36); this.put(1, r, 4, r, l, { b: 1, bg: 'FFD9E1F2' }); this.put(5, r, 7, r, name); this.put(8, r, 10, r, ref ? '' : '(서명)', { h: 'right' }); if (ref) this.imgs.push({ rg: `H${r}:J${r}`, ref }); }
  done() { return { spec: this.s, set: this.set, imgs: this.imgs }; }
}

/* ───────── 저장소 (공유 DB / 이 기기) ───────── */
const recs = new Map();
let cfg = { ...DEF_CFG };
/* 역할: 안전관리자 미선임 현장 → 안전보건관리책임자(현장대리인) · 관리감독자 2명 */
function normCfg(c) {
  if (!c.cfgV) { if (!c.sub) c.sub = c.sup && c.sup !== '유재광' ? c.sup : '김효성'; c.sup = '유재광'; c.cfgV = 2; }
  if (c.cfgV < 3) { c.agentT = c.agentT ?? '선임'; c.supT = c.supT ?? '선임'; c.subT = c.subT ?? '부장'; c.cfgV = 3; }
  return c;
}
const riskTeam = c => `안전보건관리책임자 : ${c.agent} ${c.agentT || ''}      관리감독자 : ${c.sup} ${c.supT || ''}(공사팀장), ${c.sub} ${c.subT || ''}(토공 소장)      근로자 대표(신호수) : ${c.rep || ''}`.replace(/ +\(/g, '(').replace(/ {2,}(?=,)/g, '');
/* 양식 정렬 통일: 항목명 가운데 · 기본정보 값 왼쪽 · 표의 짧은 칸(번호·성명·결과) 가운데 · 긴 문장 칸 왼쪽 */
const SPEC_ALIGN = {
  plan: { center: ['C10'], left: ['F18', 'F19', 'F20', 'F21', 'F22', 'F23', 'B49', 'B50', 'B51', 'B52', 'B53', 'B54', 'B55', 'B56'] },
  permit_dig: { left: ['C5', 'H5', 'C6', 'H6', 'C8', 'H8'] },
  edu: { left: ['I12'] }
};
function alignSpecs() {
  for (const [k, m] of Object.entries(SPEC_ALIGN)) {
    const sp = SPECS[k]; if (!sp) continue;
    for (const [h, cells] of Object.entries(m)) for (const a of cells) {
      const c = sp.cells[a]; if (!c || c.s == null) continue;
      const ns = { ...sp.styles[c.s], h }; let i = sp.styles.findIndex(x => JSON.stringify(x) === JSON.stringify(ns));
      if (i < 0) { i = sp.styles.length; sp.styles.push(ns); } c.s = i;
    }
  }
}
const SPEC_RENAME = { edu: { H32: '안전보건관리책임자(확인)' }, plan: { D70: '검 토 (관리감독자)', G70: '승 인 (안전보건관리책임자)' }, plan_ack: { D32: '관리감독자', G32: '안전보건관리책임자' } };
function renameSpecs() { for (const [k, m] of Object.entries(SPEC_RENAME)) for (const [a, v] of Object.entries(m)) if (SPECS[k]?.cells[a]) SPECS[k].cells[a].v = v; alignSpecs(); }

const S = { db: null, assets: null, mode: 'wait', ready: false, cfgReady: false };
const LKEY = 'osan-safety-docs-v1', LCFG = 'osan-safety-cfg-v1';
const lget = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const lset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

/* ── 구글 서버 모드 (config.js 의 SAFE_API 가 있고 Claude 밖에서 열었을 때) ── */
const API = !window.claude && window.SAFE_API ? window.SAFE_API : '';
const LPIN = 'osan-safety-pin', LSINCE = 'osan-safety-since', LQ = 'osan-safety-queue';
class PinError extends Error { }
async function api(op, body = {}) {
  const r = await fetch(API, { method: 'POST', body: JSON.stringify({ pin: S.pin, op, ...body }) });
  if (!r.ok) throw new Error('서버 응답 ' + r.status);
  const j = await r.json();
  if (!j.ok) { if (j.code === 'pin') throw new PinError('비밀번호가 맞지 않아요'); throw new Error(j.message || j.code); }
  return j;
}
function askPin(msg) {
  return new Promise(ok => {
    const m = $('#main');
    m.innerHTML = `<div class="pin"><h2>현장 비밀번호</h2><p class="muted">${esc(msg || '처음 한 번만 넣으면 이 기기에서 기억해요.')}</p>
      <input id="pinI" type="password" inputmode="numeric" autocomplete="current-password" placeholder="비밀번호"><button class="btn pri" id="pinB">들어가기</button></div>`;
    const go = () => { const v = $('#pinI').value.trim(); if (v) ok(v); };
    $('#pinB').onclick = go; $('#pinI').onkeydown = e => { if (e.key === 'Enter') go(); }; $('#pinI').focus();
  });
}
let syncing = false;
async function gasSync(full) {
  if (syncing) return; syncing = true;
  try {
    await gasRetryQueue();
    const since = full ? 0 : +(localStorage.getItem(LSINCE) || 0);
    const j = await api('list', { since: Math.max(0, since - 60000) });
    const keep = cur && Date.now() - lastEdit < 6000 ? cur.id : null;
    for (const d of j.docs) { if (d.id === keep || pending.has(d.id) || inflight[d.id]) continue; const old = recs.get(d.id); if (!old || (old.updatedAt || 0) <= (d.updatedAt || 0) || full) recs.set(d.id, d); }
    for (const id of j.deleted) if (id !== keep) recs.delete(id);
    if (j.cfg && Object.keys(j.cfg).length) { cfg = normCfg({ ...DEF_CFG, ...j.cfg }); applyCfg(); }
    localStorage.setItem(LSINCE, j.now); lset(LKEY, [...recs.values()]); lset(LCFG, cfg);
    S.online = true; status(); refresh();
  } catch (e) {
    if (e instanceof PinError) { localStorage.removeItem(LPIN); S.pin = await askPin('비밀번호가 바뀌었거나 틀렸어요. 다시 넣어 주세요.'); localStorage.setItem(LPIN, S.pin); syncing = false; return gasSync(true); }
    S.online = false; status('오프라인 · 이 기기에 보관 중', 1);
  }
  syncing = false;
}
async function gasRetryQueue() {
  const q = lget(LQ) || []; if (!q.length) return;
  const left = [];
  for (const it of q) {
    try { if (it.del) await api('del', { id: it.id }); else { const r = recs.get(it.id); if (r) await api('save', { doc: r }); } }
    catch (e) { if (e instanceof PinError) throw e; left.push(it); }
  }
  lset(LQ, left);
}
const queueAdd = (id, del) => { const q = (lget(LQ) || []).filter(x => x.id !== id); q.push({ id, del }); lset(LQ, q); };

async function initStore() {
  if (API) {
    S.mode = 'gas';
    for (const r of lget(LKEY) || []) recs.set(r.id, r);
    cfg = normCfg({ ...DEF_CFG, ...(lget(LCFG) || {}) });
    S.pin = localStorage.getItem(LPIN);
    if (!S.pin) {
      for (let msg; ;) {
        S.pin = await askPin(msg);
        try { await api('ping'); break; } catch (e) { msg = e instanceof PinError ? '비밀번호가 맞지 않아요. 다시 넣어 주세요.' : /틀렸/.test(e.message) ? e.message : '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'; }
      }
      localStorage.setItem(LPIN, S.pin);
    }
    S.ready = true; S.cfgReady = true; applyCfg(); status(); route();
    await gasSync(!recs.size);
    setInterval(() => { if (document.visibilityState === 'visible') gasSync(); }, 20000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') gasSync(); });
    addEventListener('online', () => gasSync());
    return;
  }
  const t = setTimeout(() => { if (!S.ready) status('저장소 응답 대기 중', 1); }, 10000);
  const db = await use('db');
  if (db) {
    S.db = db; S.mode = 'db';
    db.collection('docs').onSnapshot(snap => {
      clearTimeout(t);
      const keep = cur && Date.now() - lastEdit < 6000 ? cur.id : null;
      const seen = new Set();
      for (const d of snap.docs) { seen.add(d.id); if (d.id === keep) continue; recs.set(d.id, { ...clone(d.data()), id: d.id }); }
      for (const id of [...recs.keys()]) if (!seen.has(id) && id !== keep && !pending.has(id)) recs.delete(id);
      S.ready = true; status(); refresh();
    }, e => { status('불러오기 오류', 1); toast('문서를 불러오지 못했어요: ' + (e?.message || e?.code || '')); });
    db.doc('config/site').onSnapshot(s => { if (s.exists) cfg = normCfg({ ...DEF_CFG, ...clone(s.data()) }); S.cfgReady = true; if (location.hash === '#settings') route(); applyCfg(); }, () => {});
  } else {
    clearTimeout(t);
    S.mode = 'local';
    for (const r of lget(LKEY) || []) recs.set(r.id, r);
    cfg = normCfg({ ...DEF_CFG, ...(lget(LCFG) || {}) });
    S.ready = true; S.cfgReady = true; status(); applyCfg(); refresh();
  }
  use('assets').then(a => { S.assets = a; });
}
function status(msg, warn) {
  const el = $('#st');
  el.textContent = msg || (S.mode === 'db' || (S.mode === 'gas' && S.online) ? `저장됨 · ${[...recs.values()].filter(r => !T[r.type]?.roster).length}건` : S.mode === 'gas' ? '연결 중…' : S.mode === 'local' ? '이 기기에만 저장' : '불러오는 중');
  el.className = 'st' + (warn || S.mode === 'local' ? ' warn' : '');
}
const pending = new Set(); const inflight = {};
let saveTimer = null, lastEdit = 0;
function touchR(r) { r.updatedAt = Date.now(); recs.set(r.id, r); pending.add(r.id); clearTimeout(saveTimer); saveTimer = setTimeout(flush, 700); status('저장 중…'); if (r === cur) { lastEdit = Date.now(); schedulePreview(); } }
function touch() { touchR(cur); }
async function flush() {
  for (const id of [...pending]) { pending.delete(id); await saveRec(id); }
  status();
}
async function saveRec(id) {
  const r = recs.get(id); if (!r) return;
  if (S.mode === 'db') {
    if (inflight[id]) { inflight[id].again = true; return; }
    inflight[id] = {};
    try { await S.db.doc('docs/' + id).set(clone(r)); } catch (e) { toast('저장하지 못했어요: ' + (e?.message || e?.code || '')); status('저장 실패', 1); }
    const again = inflight[id].again; delete inflight[id]; if (again) await saveRec(id);
  } else if (S.mode === 'gas') {
    lset(LKEY, [...recs.values()]);
    if (inflight[id]) { inflight[id].again = true; return; }
    inflight[id] = {};
    try { await api('save', { doc: r }); S.online = true; } catch (e) { queueAdd(id); S.online = false; if (e instanceof PinError) gasSync(); else status('오프라인 · 연결되면 올려요', 1); }
    const again = inflight[id].again; delete inflight[id]; if (again) await saveRec(id);
  } else if (!lset(LKEY, [...recs.values()])) toast('이 기기 저장 공간이 가득 찼어요. 사진 수를 줄여 주세요.');
}
async function removeRec(id) {
  recs.delete(id); pending.delete(id);
  if (S.mode === 'db') { try { await S.db.doc('docs/' + id).delete(); } catch (e) { toast('삭제하지 못했어요'); } }
  else if (S.mode === 'gas') { lset(LKEY, [...recs.values()]); try { await api('del', { id }); } catch { queueAdd(id, 1); } }
  else lset(LKEY, [...recs.values()]);
}
async function saveCfg(n) {
  cfg = { ...cfg, ...n }; applyCfg();
  if (S.mode === 'db') { try { await S.db.doc('config/site').set(clone(cfg)); toast('현장 정보를 저장했어요'); } catch { toast('저장하지 못했어요'); } }
  else if (S.mode === 'gas') { lset(LCFG, cfg); try { await api('cfg', { cfg }); toast('현장 정보를 저장했어요'); } catch { toast('인터넷 연결 후 다시 저장해 주세요'); } }
  else { lset(LCFG, cfg); toast('현장 정보를 저장했어요 (이 기기)'); }
}
function applyCfg() { $('#siteName').textContent = `${cfg.site} 안전서류`; }

/* ───────── 사진 · 서명 ───────── */
const gImg = new Map(), gWait = new Map();
const refURL = ref => !ref ? '' : ref.a ? '/_blob/' + ref.a : ref.g ? (gImg.get(ref.g) || (loadG(ref.g), '')) : ref.d || '';
/* 구글 드라이브 사진: 이 기기 캐시 → 없으면 서버에서 받아 옴 */
function loadG(id) {
  if (gWait.has(id)) return gWait.get(id);
  const p = (async () => {
    let c = null; try { c = await caches.open('safe-img'); const hit = await c.match('/img/' + id); if (hit) { gImg.set(id, await blobURL(await hit.blob())); return; } } catch { }
    const j = await api('img', { id }); const b = await (await fetch(`data:${j.mime};base64,${j.b64}`)).blob();
    gImg.set(id, await blobURL(b)); try { await c?.put('/img/' + id, new Response(b)); } catch { }
  })().then(() => imgArrived(), () => gWait.delete(id));
  gWait.set(id, p); return p;
}
let imgTimer = null;
function imgArrived() { clearTimeout(imgTimer); imgTimer = setTimeout(() => { if (cur && $('#f') && !document.querySelector('.ov')) { rerenderForm(); schedulePreview(); } else if (!cur && location.hash === '#settings' && !document.querySelector('.ov')) route(); }, 150); }
const waitRefs = refs => Promise.all(refs.filter(r => r?.g && !gImg.has(r.g)).map(r => loadG(r.g)));
async function shrink(file, max = 1600, q = 0.82) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { bmp = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); }); }
  const w0 = bmp.width, h0 = bmp.height, k = Math.min(1, max / Math.max(w0, h0));
  const cv = document.createElement('canvas'); cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k);
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
  return await new Promise(ok => cv.toBlob(ok, 'image/jpeg', q));
}
const blobURL = b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
async function storeBlob(blob) {
  if (S.mode === 'gas') {
    const d = await blobURL(blob);
    try { const j = await api('up', { b64: d.split(',')[1], mime: blob.type }); gImg.set(j.id, d); try { await (await caches.open('safe-img')).put('/img/' + j.id, new Response(blob)); } catch { } return { g: j.id }; }
    catch (e) { toast('사진을 서버에 올리지 못해 이 서류에만 담았어요'); if (blob.type === 'image/jpeg' && blob.size > 300000) blob = await shrink(blob, 1100, 0.7); return { d: await blobURL(blob) }; }
  }
  if (S.assets) {
    try { const r = await S.assets.upload(blob); return { a: r.id }; }
    catch (e) { if (e?.code === 'unsupported_type') { toast(e.message); return null; } }
  }
  if (blob.type === 'image/jpeg' && blob.size > 300000) blob = await shrink(blob, 1100, 0.7);
  return { d: await blobURL(blob) };
}
function pickPhoto() {
  return new Promise(ok => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => { const f = i.files[0]; if (!f) return ok(null); toast('사진을 올리는 중…'); try { ok(await storeBlob(await shrink(f))); } catch { toast('사진을 읽지 못했어요'); ok(null); } };
    i.click();
  });
}
function pickPhotos(max) {
  return new Promise(ok => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true;
    i.onchange = async () => {
      const fs = [...i.files].slice(0, max); if (!fs.length) return ok([]);
      toast(`사진 ${fs.length}장을 올리는 중…`); const out = [];
      for (const f of fs) { try { const r = await storeBlob(await shrink(f)); if (r) out.push(r); } catch { } }
      ok(out);
    };
    i.click();
  });
}
/* ───────── 등록 서명 (본인이 한 번 직접 서명하거나 본인 서명 사진을 올려 두고 서명란에서 불러옴) ───────── */
const signs = () => cfg.signs || {};
const signNames = () => Object.keys(signs()).sort((a, b) => a.localeCompare(b, 'ko'));
/* "김효성 부장" · "김효성(토공)" 같은 이름에서 등록된 사람 찾기 */
function signFor(name) {
  const s = (name || '').replace(/\s+/g, ''); if (!s) return null;
  const hit = signNames().filter(n => s.includes(n.replace(/\s+/g, ''))).sort((a, b) => b.length - a.length)[0];
  return hit ? { name: hit, ref: signs()[hit] } : null;
}
/* 서명 이미지 다듬기: 흰 배경 → 투명, 글씨 → 진한 색, 여백 잘라내기 */
async function cleanSign(src, photo) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const k = Math.min(1, 1200 / Math.max(img.width, img.height));
  const W = Math.round(img.width * k), H = Math.round(img.height * k);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  if (photo) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
  g.drawImage(img, 0, 0, W, H); const im = g.getImageData(0, 0, W, H), a = im.data;
  let thr = 0;
  if (photo) { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11; thr = (s / (a.length / 4)) * 0.72; }
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (photo) {
      const L = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11;
      const al = L < thr ? Math.min(255, Math.round((thr - L) / thr * 255 * 2.2)) : 0;
      a[i] = a[i + 1] = a[i + 2] = 17; a[i + 3] = al;
    }
    if (a[i + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  g.putImageData(im, 0, 0);
  const m = 8; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W - 1, x1 + m); y1 = Math.min(H - 1, y1 + m);
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return await new Promise(r => o.toBlob(r, 'image/png'));
}
function pickSignPhoto() {
  return new Promise(ok => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => {
      const f = i.files[0]; if (!f) return ok(null);
      try { const u = URL.createObjectURL(f); const b = await cleanSign(u, true); URL.revokeObjectURL(u); if (!b) { toast('서명을 찾지 못했어요. 흰 종이에 진하게 쓴 서명을 가까이 찍어 주세요.'); return ok(null); } ok(b); }
      catch { toast('사진을 읽지 못했어요'); ok(null); }
    };
    i.click();
  });
}
async function registerSign(name, how) {
  name = (name || '').trim(); if (!name) return toast('이름을 먼저 넣어 주세요');
  let ref = null;
  if (how === 'photo') {
    const b = await pickSignPhoto(); if (!b) return;
    const u = URL.createObjectURL(b);
    const ov = modal(`<h4>${esc(name)} 서명</h4><p class="muted" style="margin:0">배경을 지운 모습이에요. 서명이 또렷하게 보이면 저장하세요.</p><div class="sgprev"><img src="${u}" alt="서명"></div><div class="row" style="justify-content:flex-end"><button class="btn" data-x="0">취소</button><button class="btn pri" data-x="1">이 서명 저장</button></div>`);
    const yes = await new Promise(r => ov.addEventListener('click', e => { const x = e.target.dataset.x; if (x) { ov.remove(); r(x === '1'); } }));
    URL.revokeObjectURL(u); if (!yes) return;
    toast('서명을 저장하는 중…'); ref = await storeBlob(b);
  } else {
    ref = await signPad(`${name} 서명 등록`, null, { register: 1 });
  }
  if (!ref || ref === 'skip') return;
  await saveCfg({ signs: { ...signs(), [name]: ref } });
  route(); toast(`${name} 서명을 등록했어요`);
}
async function useRegistered(name) {
  const hit = signFor(name);
  if (hit) return hit.ref;
  const names = signNames(); if (!names.length) { toast('등록된 서명이 없어요. 현장 설정 → 서명 등록에서 먼저 등록해 주세요.'); return null; }
  const ov = modal(`<h4>누구의 서명을 넣을까요?</h4><p class="muted" style="margin:0">본인이 확인한 서류에만 넣어 주세요.</p><div class="sglist">${names.map(n => { const u = refURL(signs()[n]); return `<button type="button" class="sgpick" data-n="${esc(n)}"><b>${esc(n)}</b>${u ? `<img src="${esc(u)}" alt="">` : ''}</button>`; }).join('')}</div><div class="row" style="justify-content:flex-end"><button class="btn" data-x="no">취소</button></div>`);
  return await new Promise(r => ov.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (b) { ov.remove(); r(signs()[b.dataset.n] || null); return; }
    if (e.target.dataset.x === 'no') { ov.remove(); r(null); }
  }));
}
function signsHTML() {
  const names = signNames();
  return `<h3 class="sec">서명 등록</h3><p>각 사람이 <b>본인 서명</b>을 한 번 직접 하거나, 흰 종이에 쓴 본인 서명을 사진으로 올려 두세요. 서류의 서명란에서 [등록된 서명]을 누르면 이름에 맞는 서명이 들어가요.</p>
  ${names.length ? `<div class="sglist">${names.map(n => { const u = refURL(signs()[n]); return `<div class="sgitem"><b>${esc(n)}</b><div class="sg">${u ? `<img src="${esc(u)}" alt="${esc(n)} 서명">` : '불러오는 중'}</div><div class="row"><button class="btn sm" data-x="sgdraw" data-n="${esc(n)}">다시 서명</button><button class="btn sm" data-x="sgphoto" data-n="${esc(n)}">사진으로</button><button class="btn sm del" data-x="sgdel" data-n="${esc(n)}">지우기</button></div></div>`; }).join('')}</div>` : '<div class="empty" style="padding:14px">아직 등록된 서명이 없어요.</div>'}
  <div class="row" style="margin-top:10px"><input id="sgname" placeholder="이름 (예: 김효성)" style="flex:1;min-width:140px"><button class="btn pri" data-x="sgdraw">직접 서명해서 등록</button><button class="btn" data-x="sgphoto">서명 사진 올리기</button></div>`;
}

/* seq: { n, total } 이면 연속 서명 모드 (건너뛰기 · 그만 버튼) */
function signPad(who, seq, opt = {}) {
  const reg = !opt.register && opt.name ? signFor(opt.name) : null;
  return new Promise(ok => {
    const ov = modal(`<h4>${esc(who || '서명')}${seq ? ` <small class="muted">${seq.n} / ${seq.total}</small>` : ''}</h4><p class="muted" style="margin:0">${seq ? '본인이 직접 서명한 뒤 다음 사람에게 넘겨 주세요.' : '아래 칸에 손가락이나 마우스로 서명해 주세요.'}</p><canvas class="pad" id="pad"></canvas>
      <div class="row"><button class="btn" data-x="clr">다시 쓰기</button><span style="flex:1"></span>${reg ? `<button class="btn" data-x="reg">등록된 서명 (${esc(reg.name)})</button>` : ''}${seq ? '<button class="btn" data-x="no">그만</button><button class="btn" data-x="skip">건너뛰기</button>' : '<button class="btn" data-x="no">취소</button>'}<button class="btn pri" data-x="ok">${seq && seq.n < seq.total ? '저장 → 다음 사람' : '서명 저장'}</button></div>`);
    ov.addEventListener('click', e => { if (e.target.dataset.x === 'skip') { ov.remove(); ok('skip'); } if (e.target.dataset.x === 'reg') { ov.remove(); ok(reg.ref); } });
    const cv = $('#pad', ov), dpr = devicePixelRatio || 1; const W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr); g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#111';
    let on = false, used = false, lx = 0, ly = 0;
    const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.onpointerdown = e => { on = true; used = true; [lx, ly] = pt(e); cv.setPointerCapture(e.pointerId); g.beginPath(); g.arc(lx, ly, 1.2, 0, 7); g.fillStyle = '#111'; g.fill(); };
    cv.onpointermove = e => { if (!on) return; const [x, y] = pt(e); g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); lx = x; ly = y; };
    cv.onpointerup = cv.onpointercancel = () => { on = false; };
    ov.addEventListener('click', async e => {
      const x = e.target.dataset.x; if (!x) return;
      if (x === 'clr') { g.clearRect(0, 0, W, H); used = false; }
      if (x === 'no') { ov.remove(); ok(undefined); }
      if (x === 'ok') { if (!used) return toast('서명을 먼저 해 주세요'); let b = await new Promise(r => cv.toBlob(r, 'image/png')); if (opt.register) { const u = URL.createObjectURL(b); b = (await cleanSign(u, false)) || b; URL.revokeObjectURL(u); } ov.remove(); ok(await storeBlob(b)); }
    });
  });
}

/* ───────── 화면 공통 ───────── */
function toast(t) { $$('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3200); }
function modal(html) { const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = `<div class="dlg">${html}</div>`; ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); }); document.body.append(ov); return ov; }
function ask(text, okL = '확인', danger) {
  return new Promise(ok => {
    const ov = modal(`<h4>${esc(text)}</h4><div class="row" style="justify-content:flex-end"><button class="btn" data-x="0">취소</button><button class="btn ${danger ? 'del' : 'pri'}" data-x="1">${esc(okL)}</button></div>`);
    ov.addEventListener('click', e => { const x = e.target.dataset.x; if (x) { ov.remove(); ok(x === '1'); } });
  });
}
const NAV = [['home', '홈', '홈'], ...ORDER.map(k => ['t-' + k, T[k].name, T[k].ico]), ...ROSTER.map(k => ['t-' + k, T[k].name, T[k].ico]), ['settings', '현장 설정', '설정']];
function renderNav() {
  const h = location.hash.slice(1) || 'home', curT = cur ? 't-' + cur.type : '';
  $('#side').innerHTML = NAV.map(([k, l, i], n) => `${n === 1 || k === 't-worker' || k === 'settings' ? '<hr>' : ''}<a href="#${k}" class="${h === k || curT === k ? 'on' : ''}"><i>${esc(i.slice(0, 2))}</i>${esc(l)}</a>`).join('');
  const B = [['home', '홈', '홈'], ['t-tbm', 'TBM', 'T'], ['docs', '서류', '서'], ['t-report', '안전신고', '신'], ['settings', '설정', '설']];
  $('#bottom').innerHTML = B.map(([k, l, i]) => `<a href="#${k}" class="${h === k || curT === k || (k === 'docs' && /^t-(risk|permit|plan|edu|meeting|photo|worker|machine)/.test(h || curT)) ? 'on' : ''}"><b>${esc(i)}</b>${esc(l)}</a>`).join('');
}
const byDate = (a, b) => (b.data.date || b.data.d1 || '').localeCompare(a.data.date || a.data.d1 || '') || (b.updatedAt || 0) - (a.updatedAt || 0);
const docsOf = t => [...recs.values()].filter(r => r.type === t).sort(byDate);
function itemHTML(r) {
  const t = T[r.type]; const p = P(r.data.date || r.data.d1 || r.data.wDate); const tg = t.tag?.(r);
  return `<a class="item" href="#doc-${esc(r.id)}"><div class="d">${t.roster ? `<b style="font-size:15px">${esc(t.ico)}</b>` : `${p.m}월<b>${p.d}</b>`}</div><div><div class="t">${esc(t.title(r))}</div><div class="s">${esc(t.sub(r))}</div></div>${tg ? `<span class="tag ${tg[1]}">${esc(tg[0])}</span>` : `<span class="tag">${esc(t.ico)}</span>`}</a>`;
}

/* 홈 */
function viewHome() {
  const td = today(), p = P(td), ym = td.slice(0, 7);
  const tbmToday = docsOf('tbm').find(r => r.data.date === td);
  const open = docsOf('report').filter(r => r.data.status !== '조치완료');
  const monthTBM = new Set(docsOf('tbm').filter(r => (r.data.date || '').startsWith(ym)).map(r => r.data.date)).size;
  const monthAll = [...recs.values()].filter(r => (r.data.date || r.data.d1 || '').startsWith(ym)).length;
  const permitsToday = docsOf('permit').filter(r => r.data.date === td).length;
  const expiring = docsOf('machine').filter(r => r.data.active !== '반출' && expTag(r.data));
  const recent = [...recs.values()].filter(r => !T[r.type].roster).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 8);
  return `<section class="hero">
    <div><div class="date">${p.y}년 ${p.m}월 ${p.d}일 (${p.dow}) · ${esc(cfg.siteFull)}</div>
      <div class="big">${tbmToday ? '오늘 TBM <em>작성 완료</em>' : '오늘 TBM을<br><em>아직 안 했어요</em>'}</div>
      <div class="row">${tbmToday ? `<a class="btn pri" href="#doc-${esc(tbmToday.id)}">오늘 TBM 열기</a>` : `<button class="btn pri" data-new="tbm">오늘 TBM 작성</button>`}
      <button class="btn" data-new="report" style="background:transparent;color:inherit;border-color:#ffffff40">위험 신고하기</button></div></div>
    <div class="stats">
      <div class="stat ${open.length ? 'alert' : ''}"><b>${open.length}</b><span>미조치 안전신고</span></div>
      <div class="stat"><b>${monthTBM}</b><span>${p.m}월 TBM 실시일</span></div>
      <div class="stat"><b>${permitsToday}</b><span>오늘 작업허가</span></div>
      <div class="stat"><b>${monthAll}</b><span>${p.m}월 작성 서류</span></div>
    </div></section>
  ${expiring.length ? `<div class="note warn"><b>장비 보험·검사 기간 확인</b> · ${expiring.map(r => esc(T.machine.title(r) + ' ' + expTag(r.data)[0])).join(', ')} <a href="#t-machine">장비 명부</a></div>` : ''}
  ${S.mode === 'local' ? '<div class="note">지금은 이 기기에만 저장돼요. claude.ai에 로그인한 상태로 열면 휴대폰과 PC가 같은 자료를 봐요.</div>' : ''}
  <div class="tiles">${ORDER.map(k => `<a class="tile" href="#t-${k}"><i>${esc(T[k].ico)}</i><b>${esc(T[k].name)}</b><small>${docsOf(k).length}건 · ${esc(T[k].desc)}</small></a>`).join('')}</div>
  <div class="grid2">
    <div><h3 class="sec">미조치 안전신고</h3>${open.length ? `<div class="list">${open.slice(0, 5).map(itemHTML).join('')}</div>` : '<div class="empty">미조치 신고가 없어요</div>'}</div>
    <div><h3 class="sec">최근 작성</h3>${recent.length ? `<div class="list">${recent.map(itemHTML).join('')}</div>` : '<div class="empty">아직 작성한 서류가 없어요. 위에서 오늘 TBM부터 시작해 보세요.</div>'}</div>
  </div>`;
}
function viewDocs() {
  const tile = k => `<a class="tile" href="#t-${k}"><i>${esc(T[k].ico)}</i><b>${esc(T[k].name)}</b><small>${docsOf(k).length}${T[k].roster ? (k === 'worker' ? '명' : '대') : '건'} · ${esc(T[k].desc)}</small></a>`;
  return `<h2>서류</h2><div class="tiles">${ORDER.map(tile).join('')}</div><h3 class="sec">명부</h3><div class="tiles">${ROSTER.map(tile).join('')}</div>`;
}
let query = '';
function viewList(k) {
  const t = T[k], all = docsOf(k), q = query.trim();
  const list = q ? all.filter(r => (t.title(r) + ' ' + t.sub(r)).includes(q)) : all;
  return `<h2>${esc(t.name)}</h2><p class="muted" style="margin-top:-8px">${esc(t.desc)}</p>
  <div class="row" style="margin:12px 0"><button class="btn pri" data-new="${k}">${t.roster ? '새로 등록' : '새로 작성'}</button>
  ${all.length && !t.roster ? `<button class="btn" data-new="${k}" data-copy="1">지난 서류 이어서 작성</button>` : ''}
  ${t.roster ? `<button class="btn" data-x="boot-${k}">${k === 'worker' ? '지난 서류의 참석자로 명부 채우기' : '지난 작업계획서 장비로 명부 채우기'}</button>` : ''}
  ${k === 'permit' && all.length ? `<button class="btn" data-x="ledger">작업허가 대장 엑셀</button>` : ''}
  <span style="flex:1"></span><input class="search" id="q" placeholder="검색" value="${esc(query)}"></div>
  ${list.length ? `<div class="list">${list.map(itemHTML).join('')}</div>` : `<div class="empty">${q ? '검색 결과가 없어요' : '아직 없어요. 새로 작성을 눌러 시작하세요.'}</div>`}`;
}
function viewSettings() {
  const f = [['siteFull', '공사명'], ['site', '현장 약칭 (카톡 보고 제목)'], ['company', '시공사'], ['addr', '현장 주소'], ['agent', '현장대리인 · 안전보건관리책임자'], ['agentT', '└ 직급'], ['sup', '관리감독자 ① (공사팀장)'], ['supT', '└ 직급'], ['sub', '관리감독자 ② · 서류 작성자 (토공협력업체 소장)'], ['subT', '└ 직급'], ['rep', '근로자 대표 (신호수)'],
    ['tbmPlace', 'TBM 장소 기본값'], ['tbmTime', 'TBM 시간 기본값'], ['tbmLeader', 'TBM 진행자 기본값']];
  return `<h2>현장 설정</h2><p class="muted" style="margin-top:-8px">한 번 넣어 두면 새 서류에 자동으로 채워져요.</p>
  <div class="form" id="cfgf">${f.map(([k, l]) => `<label class="fld"><span>${esc(l)}</span><input data-c="${k}" value="${esc(cfg[k])}"></label>`).join('')}
  <label class="fld"><span>TBM 투입인원 기본값 (한 줄에 하나)</span><textarea data-c="people" rows="4">${esc(cfg.people)}</textarea></label>
  <label class="fld"><span>TBM 투입장비 기본값 (한 줄에 하나)</span><textarea data-c="equip" rows="4">${esc(cfg.equip)}</textarea></label>
  <label class="fld wide"><span>참석자 순서 (한 줄에 한 명 · 서류의 참석자 서명란이 이 순서로 채워져요)</span><textarea data-c="attOrder" rows="8">${esc(cfg.attOrder || '')}</textarea></label></div>
  <div class="row" style="margin-top:14px"><button class="btn pri" data-x="cfg">저장</button></div>
  ${signsHTML()}
  <h3 class="sec">저장 위치</h3><p>${S.mode === 'gas' ? '구글 드라이브에 저장돼요. 서류 내용은 "안전서류 데이터" 시트에, 사진·서명은 "안전서류 사진" 폴더에 쌓여요. 인터넷이 끊겨도 이 기기에 보관했다가 연결되면 올려요.</p><div class="row"><button class="btn" data-x="logout">이 기기에서 비밀번호 지우기</button></div><p>' : S.mode === 'db' ? '공유 저장소에 저장돼요. 같은 링크를 휴대폰과 PC에서 열면 같은 자료가 보여요.' : '지금은 이 기기의 브라우저에만 저장돼요. claude.ai에 로그인한 상태로 이 링크를 열면 공유 저장소를 써요.'}</p>
  <h3 class="sec">자료 옮기기</h3>${S.mode === 'gas' ? '<p>Claude 버전에서 내보낸 자료 파일(.json)을 가져와요. 사진과 서명도 구글 드라이브로 옮겨져요.</p><div class="row"><button class="btn pri" data-x="import">자료 가져오기</button></div>' : '<p>모든 서류와 사진·서명을 파일 하나로 내보내요. 구글 버전 앱의 [현장 설정 → 자료 가져오기]에서 이 파일을 넣으면 옮겨져요.</p><div class="row"><button class="btn pri" data-x="export">자료 내보내기</button></div>'}`;
}

/* ───────── 편집 화면 ───────── */
let cur = null, pvOpen = false;
function labelWrap(f, inner, cls = '') { return `<div class="fld${f.wide ? ' wide' : ''}${cls}"><span>${esc(f.l)}</span>${inner}</div>`; }
function photoHTML(path, ref, label) {
  const u = refURL(ref);
  return `<div class="photo"><div class="ph">${u ? `<img src="${esc(u)}" alt="${esc(label || '사진')}">` : `<div class="lbl">사진 없음</div>`}</div>
  <div class="row"><button type="button" class="btn sm" data-act="photo" data-p="${esc(path)}">${u ? '사진 바꾸기' : '사진 넣기'}</button>${u ? `<button type="button" class="btn sm del" data-act="clear" data-p="${esc(path)}">지우기</button>` : ''}</div></div>`;
}
function signHTML(path, ref, who, name) {
  const u = refURL(ref), has = signNames().length;
  return `<div class="sign"><div class="sg">${u ? `<img src="${esc(u)}" alt="서명">` : '서명 없음'}</div><button type="button" class="btn sm" data-act="sign" data-p="${esc(path)}" data-who="${esc(who || '')}" data-nm="${esc(name || '')}">${u ? '다시 서명' : '서명하기'}</button>${has ? `<button type="button" class="btn sm" data-act="signreg" data-p="${esc(path)}" data-nm="${esc(name || '')}">등록된 서명</button>` : ''}${u ? `<button type="button" class="btn sm del" data-act="clear" data-p="${esc(path)}">지우기</button>` : ''}</div>`;
}
/* 서명 칸(sX)에 맞는 이름 칸(nX) 찾기 */
function signName(k) {
  const d = cur?.data || {}; if (k === 's1' && cur?.type === 'edu') return d.name || '';
  const n = 'n' + k.slice(1); return typeof d[n] === 'string' ? d[n] : '';
}
function cellHTML(f, c, row, i) {
  const p = `${f.k}.${i}.${c.k}`, v = row[c.k];
  const w = c.w === 2 ? ' w2' : '';
  let inner;
  switch (c.t) {
    case 'sign': inner = signHTML(p, v, row.name ? `${row.name} 서명` : '서명', row.name); break;
    case 'photo': inner = photoHTML(p, v); break;
    case 'check': inner = `<button type="button" class="chip${v ? ' on' : ''}" data-act="tog" data-p="${p}">${v ? '확인' : '미확인'}</button>`; break;
    case 'radio': inner = `<div class="chips">${c.o.map(o => `<button type="button" class="chip${v === o ? ' on' : ''}" data-act="pick" data-p="${p}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`; break;
    case 'sel': inner = `<select data-p="${p}" data-num="1">${['', ...c.o].map(o => `<option${String(v ?? '') === String(o) ? ' selected' : ''}>${o}</option>`).join('')}</select>`; break;
    case 'calc': { const x = c.f(row); inner = `<div class="calc${x >= 8 ? ' hi' : ''}" data-calc="${p}">${x || '-'}${x >= 15 ? ' 매우높음' : x >= 8 ? ' 높음' : x ? ' 보통' : ''}</div>`; break; }
    case 'date': inner = `<input type="date" data-p="${p}" value="${esc(v)}">`; break;
    default: inner = c.ro ? `<div class="calc" style="font-weight:500">${esc(v)}</div>` : `<input data-p="${p}" value="${esc(v)}"${c.lib ? ' list="libList"' : ''}>`;
  }
  return `<div class="fld${w}"><span>${esc(c.l)}</span>${inner}</div>`;
}
const flatSchema = type => T[type].schema().flatMap(f => f.t === 'fold' ? f.fields : [f]);
const foldOpen = new Set();
const rosterKey = (kind, x) => kind === 'worker' ? (x.name || '').trim() : (x.reg || x.nm || '').trim();
function rosterBar(f, arr) {
  const kind = f.roster, signCol = f.cols.find(c => c.t === 'sign');
  const left = signCol ? arr.filter(x => (x.name || '').trim() && !x[signCol.k]).length : 0;
  const known = new Set(docsOf(kind).map(r => rosterKey(kind, r.data)));
  const unknown = arr.filter(x => rosterKey(kind, x) && !known.has(rosterKey(kind, x))).length;
  return `<div class="rbar"><button type="button" class="btn sm dark" data-act="roster" data-k="${f.k}">${kind === 'worker' ? '명부에서 고르기' : '장비 명부에서 고르기'}</button>
    ${signCol ? `<button type="button" class="btn sm${left ? ' pri' : ''}" data-act="signall" data-k="${f.k}"${left ? '' : ' disabled'}>${left ? `연속 서명 (${left}명 남음)` : '모두 서명함'}</button>` : ''}
    ${unknown ? `<button type="button" class="btn sm" data-act="toroster" data-k="${f.k}">명부에 없는 ${unknown}${kind === 'worker' ? '명' : '대'} 등록</button>` : ''}</div>`;
}
function foldHTML(f, d) {
  const open = foldOpen.has(f.k);
  return `<div class="fold${open ? ' open' : ''}"><button type="button" class="fh" data-act="fold" data-k="${f.k}" aria-expanded="${open}"><b>${esc(f.l)}</b><span>${esc(f.sum(d))}</span><i>${open ? '접기' : '고치기'}</i></button>
    ${open ? `<div class="fb">${f.fields.map(x => fieldHTML(x, d)).join('')}</div>` : ''}</div>`;
}
function quickHTML(d) {
  const has = d.p1 || d.p2, filled = (d.risks || []).some(x => x.r), signed = (d.att || []).filter(x => x.sign).length, total = (d.att || []).filter(x => x.name).length;
  const st = (on, n, t) => `<li class="${on ? 'ok' : ''}"><b>${on ? '✓' : n}</b>${t}</li>`;
  return `<div class="quick"><ol>${st(has, 1, '사진')}${st(filled, 2, '내용 확인')}${st(total, 3, '참석자')}${st(total && signed === total, 4, '서명')}</ol>
    <div class="row"><button type="button" class="btn pri" data-act="quick">${S.ai ? (has ? '사진으로 다시 채우기' : '사진 골라서 한 번에 작성') : (has ? '사진 다시 고르기' : '사진 2장 고르기')}</button>
    ${total && signed < total ? `<button type="button" class="btn" data-act="signall" data-k="att">연속 서명 (${total - signed}명 남음)</button>` : ''}</div>
    <p class="muted">${S.ai ? '사진 2장을 고르면 작업내용·장비·위험요인·대책을 AI가 채워요. 확인만 하고 고치면 돼요.' : '어제 내용이 미리 채워져 있어요. 바뀐 것만 고치고 사진과 서명을 넣으면 끝이에요.'}</p></div>`;
}
function tableHTML(f, arr) {
  const n = f.cols.reduce((a, c) => a + (c.w || 1), 0);
  return `${f.roster ? rosterBar(f, arr) : ''}<div class="tbl${f.roster === 'worker' ? ' compact' : ''}" data-tbl="${f.k}">${arr.map((row, i) => `<div class="trow"><b class="no">${i + 1}</b><div class="cells" style="--n:${n}">${f.cols.map(c => cellHTML(f, c, row, i)).join('')}</div>${f.fixed ? '<span></span>' : `<button type="button" class="x" data-act="del" data-k="${f.k}" data-i="${i}" aria-label="${i + 1}번 삭제">✕</button>`}</div>`).join('')}
  ${!f.fixed && arr.length < (f.max || 99) ? `<div><button type="button" class="btn sm" data-act="add" data-k="${f.k}">+ ${esc(f.add || '추가')}</button></div>` : ''}${!arr.length && f.fixed ? '<div class="empty">항목 없음</div>' : ''}</div>`;
}
function fieldHTML(f, d) {
  const v = d[f.k];
  switch (f.t) {
    case 'quick': return quickHTML(d);
    case 'fold': return foldHTML(f, d);
    case 'h': if (f.ppeAll) return `<div class="row"><button type="button" class="btn sm" data-act="ppeall">모든 품목 1개씩 · 오늘 지급</button></div>`;
      return `<h3 class="sec">${esc(f.l)}<span class="sp"></span>${f.one ? `<button type="button" class="btn sm dark" data-act="one" data-k="${f.one}">명부에서 불러오기</button>` : ''}${f.toRoster ? `<button type="button" class="btn sm" data-act="saveone">명부에 등록</button>` : ''}${f.lib ? `<button type="button" class="btn sm" data-act="lib" data-k="${f.lib}">위험요인 목록에서 추가</button>` : ''}${f.ai && S.ai ? `<button type="button" class="btn sm dark" data-act="ai" data-ai="${f.ai}">${esc(f.aiL || 'AI로 작성')}</button>` : ''}</h3>`;
    case 'textarea': case 'lines': return labelWrap(f, `<textarea data-p="${f.k}" rows="${f.rows || (f.t === 'lines' ? 4 : 3)}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>`);
    case 'select': return labelWrap(f, `<select data-p="${f.k}">${f.o.map(o => `<option${v === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`);
    case 'radio': return labelWrap(f, `<div class="chips">${f.o.map(o => `<button type="button" class="chip${v === o ? ' on' : ''}" data-act="pick" data-p="${f.k}" data-v="${esc(o)}" data-reset="${f.reset || ''}">${esc(o)}</button>`).join('')}</div>`);
    case 'checks': return labelWrap({ ...f, l: f.l || '' }, `<div class="chips">${f.o.map(o => `<button type="button" class="chip${(v || []).includes(o) ? ' on' : ''}" data-act="multi" data-p="${f.k}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`, ' chk');
    case 'photo': return labelWrap(f, photoHTML(f.k, v, f.l));
    case 'sign': return labelWrap(f, signHTML(f.k, v, f.l, signName(f.k)));
    case 'table': return tableHTML(f, v || []);
    default: return labelWrap(f, `<input type="${f.t || 'text'}" data-p="${f.k}" value="${esc(v)}" placeholder="${esc(f.ph || '')}"${f.t === 'number' ? ' inputmode="numeric"' : ''}>`);
  }
}
function viewEdit() {
  const t = T[cur.type], sch = t.schema();
  return `<div class="bar"><a class="btn sm" href="#t-${cur.type}" aria-label="목록으로">←</a><span class="t">${esc(t.title(cur))}</span>
    ${cur.type === 'tbm' ? '<button class="btn sm" data-x="kakao">카톡 보고 복사</button>' : ''}
    ${t.roster ? '' : `<button class="btn sm" data-x="pv">${pvOpen ? '미리보기 닫기' : '미리보기'}</button>
    <button class="btn sm pri" data-x="xlsx">엑셀</button><button class="btn sm pri" data-x="pdf">PDF</button>
    <button class="btn sm" data-x="dup">복제</button>`}<button class="btn sm del" data-x="rm">삭제</button></div>
  <div class="preview" id="pv" ${pvOpen ? '' : 'hidden'}></div>
  <form class="form" id="f" onsubmit="return false">${sch.map(f => fieldHTML(f, cur.data)).join('')}</form>
  <datalist id="libList">${LIB.map(x => `<option value="${esc(libLabel(x))}">`).join('')}</datalist>`;
}
function getP(path) { const ks = path.split('.'); let o = cur.data; for (const k of ks.slice(0, -1)) o = o[k]; return [o, ks.at(-1)]; }
function setP(path, val) { const [o, k] = getP(path); o[k] = val; touch(); }
function rerenderForm() { const y = scrollY; $('#f').innerHTML = T[cur.type].schema().map(f => fieldHTML(f, cur.data)).join(''); scrollTo(0, y); $('.bar .t').textContent = T[cur.type].title(cur); }

function newDoc(type, copy) {
  const last = docsOf(type)[0];
  const r = { id: uid(), type, createdAt: Date.now(), updatedAt: Date.now(), data: T[type].blank(cfg, copy || type === 'tbm' ? last?.data : (type === 'permit' ? last?.data : null)) };
  if (copy && last && type !== 'tbm' && type !== 'permit') { r.data = { ...clone(last.data), ...pickFresh(type, last.data) }; }
  recs.set(r.id, r); cur = r; pending.add(r.id); flush();
  location.hash = 'doc-' + r.id;
}
/* 이어서 작성: 날짜·서명은 새로 */
function pickFresh(type, d) {
  const o = { date: today() }; const strip = a => (a || []).map(x => ({ ...x, sign: null }));
  if (d.att) o.att = strip(d.att); if (d.ack) o.ack = strip(d.ack);
  for (const k of Object.keys(d)) if (/^s[A-Z0-9]/.test(k) && d[k] && typeof d[k] === 'object') o[k] = null;
  if (type === 'risk') { o.shDate = today(); o.kind = '수시'; }
  if (type === 'plan') { o.d1 = o.d2 = o.wDate = o.ackDate = today(); }
  if (type === 'edu') { Object.assign(o, { name: '', birth: '', job: '', phone: '010-', face: null, pEdu: null, pCert: null, basicNo: '' }); }
  if (type === 'meeting') { o.p1 = o.p2 = null; o.agenda = ''; o.dec = ''; o.acts = []; }
  if (type === 'report') { Object.assign(o, { before: null, after: null, status: '접수', action: '', actDate: '', content: '' }); }
  if (type === 'photo') { o.items = [{ p: null, loc: '', desc: '' }, { p: null, loc: '', desc: '' }]; }
  return o;
}

/* 미리보기 */
let pvTimer = null, pvRO = null;
function schedulePreview() { if (!pvOpen) return; clearTimeout(pvTimer); pvTimer = setTimeout(renderPreview, 500); }
const CW = w => Math.round(w * 7 + 5), RH = h => Math.round(h * 4 / 3);
const BD = { thin: '1px solid #000', medium: '2px solid #000', thick: '3px solid #000', hair: '1px solid #777', dotted: '1px dotted #000', dashed: '1px dashed #000', double: '3px double #000', mediumDashed: '2px dashed #000' };
function sheetHTML(o, urlOf) {
  const s = o.spec, cw = s.cols.map(CW), rh = s.rows.map(RH), W = cw.reduce((a, b) => a + b, 0);
  const top = {}, cov = new Set(), imgAt = {};
  for (const m of s.merges) { const q = pR(m); top[colL(q.c1) + q.r1] = q; for (let r = q.r1; r <= q.r2; r++) for (let c = q.c1; c <= q.c2; c++) if (r !== q.r1 || c !== q.c1) cov.add(colL(c) + r); }
  for (const im of o.imgs) { const q = pR(im.rg); imgAt[colL(q.c1) + q.r1] = { q, u: urlOf(im.ref) }; }
  const sty = a => s.styles[s.cells[a]?.s] || {};
  let h = `<div class="sheet" style="width:${W}px"><table class="xl" style="width:${W}px"><colgroup>${cw.map(w => `<col style="width:${w}px">`).join('')}</colgroup>`;
  for (let r = 1; r <= s.maxR; r++) {
    h += `<tr style="height:${rh[r - 1]}px">`;
    for (let c = 1; c <= s.maxC; c++) {
      const a = colL(c) + r; if (cov.has(a)) continue;
      const q = top[a] || { c1: c, r1: r, c2: c, r2: r }, st = sty(a);
      const bl = st.bd?.l, bt = st.bd?.t, br = sty(colL(q.c2) + q.r1).bd?.r, bb = sty(colL(q.c1) + q.r2).bd?.b;
      let css = `font-size:${((st.sz || 10) * 4 / 3).toFixed(1)}px;`;
      if (st.b) css += 'font-weight:700;';
      if (st.fc) css += `color:#${st.fc.slice(2)};`;
      if (st.bg) css += `background:#${st.bg.slice(2)};`;
      css += `text-align:${{ center: 'center', centerContinuous: 'center', right: 'right', distributed: 'justify' }[st.h] || 'left'};`;
      css += `vertical-align:${{ center: 'middle', top: 'top' }[st.v] || 'bottom'};`;
      css += st.w ? 'white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;' : 'white-space:pre;overflow:visible;';
      if (bl) css += `border-left:${BD[bl] || BD.thin};`; if (bt) css += `border-top:${BD[bt] || BD.thin};`;
      if (br) css += `border-right:${BD[br] || BD.thin};`; if (bb) css += `border-bottom:${BD[bb] || BD.thin};`;
      let val = a in o.set ? o.set[a] : (s.cells[a]?.v ?? '');
      let inner = esc(val);
      const im = imgAt[a];
      if (im && im.u) {
        let hh = 0; for (let rr = q.r1; rr <= q.r2; rr++) hh += rh[rr - 1];
        const txt = /사진 부착|사진 넣기|사진 없음/.test(String(val)) ? '' : val;
        const sg = SIGN_RE.test(String(txt)), al = st.h === 'right' ? 'right' : st.h === 'left' ? 'left' : 'center';
        inner = `<div class="pic" style="height:${hh - 3}px">${txt ? `<span${sg ? ` style="justify-content:${{ right: 'flex-end', left: 'flex-start', center: 'center' }[al]};padding:0 4px"` : ''}>${esc(txt)}</span>` : ''}<img src="${esc(im.u)}" alt=""${sg ? ` data-sig="${(st.sz || 10) * 4 / 3}|${st.b ? 1 : 0}|${al}"` : ''}></div>`;
      }
      const rs = q.r2 - q.r1 + 1, cs = q.c2 - q.c1 + 1;
      h += `<td${rs > 1 ? ` rowspan="${rs}"` : ''}${cs > 1 ? ` colspan="${cs}"` : ''} style="${css}">${inner}</td>`;
    }
    h += '</tr>';
  }
  return h + '</table></div>';
}
/* '홍길동     (서명)' 처럼 (서명)으로 끝나는 칸: 서명 그림을 (서명) 글자 위에, 이름은 가리지 않고 칸 안에만 → [왼쪽 px, 폭 px] */
const SIGN_RE = /\(서명\)\s*$/;
let _mctx; const txtW = (t, px, b) => { const g = (_mctx ||= document.createElement('canvas').getContext('2d')); g.font = `${b ? 700 : 400} ${px}px "Malgun Gothic","맑은 고딕",sans-serif`; return g.measureText(t).width; };
function signSlot(text, px, bold, align, bw) {
  const t = String(text).replace(/\s+$/, ''), tw = txtW(t, px, bold), mw = txtW('(서명)', px, bold);
  const nm = t.replace(/\s*\(서명\)$/, ''), nw = nm.trim() ? txtW(nm, px, bold) : 0;
  const x0 = align === 'right' ? bw - tw - 4 : align === 'left' ? 4 : (bw - tw) / 2;
  const cx = x0 + tw - mw / 2, left = nm.trim() ? x0 + nw + 4 : 2, right = bw - 2;
  const a = Math.max(2, Math.min(cx - mw / 2, Math.max(left, cx - mw * 1.8))), z = Math.min(right, cx + mw * 1.8);
  return [a, Math.max(mw, z - a), cx];
}
function placeSigns(root) {
  for (const i of $$('img[data-sig]', root)) {
    const [px, b, al] = i.dataset.sig.split('|'), bw = i.parentElement.clientWidth; if (!bw) continue; const [sx, sw, scx] = signSlot(i.parentElement.querySelector('span')?.textContent || '', +px, b === '1', al, bw);
    i.dataset.sx = sx; i.dataset.sw = sw; i.dataset.cx = scx; Object.assign(i.style, { left: sx + 'px', width: sw + 'px', right: 'auto' });
  }
}
function renderPreview() {
  const el = $('#pv'); if (!el || !cur) return;
  let outs; try { outs = T[cur.type].out(cur, cfg); } catch (e) { el.innerHTML = `<div class="empty">미리보기를 만들지 못했어요: ${esc(e.message)}</div>`; return; }
  el.innerHTML = `<div class="pv"><div class="pvi">${outs.map(o => sheetHTML(o, refURL)).join('')}</div></div>`;
  const fit = () => { const pv = $('.pv', el), inner = $('.pvi', el); if (!pv || !inner) return; const W = Math.max(...$$('.sheet', inner).map(s => s.offsetWidth)); const k = Math.min(1, (pv.clientWidth - 24) / W); inner.style.transform = `scale(${k})`; inner.style.width = W + 'px'; pv.style.height = (inner.scrollHeight * k + 24) + 'px'; };
  placeSigns(el); fit(); pvRO?.disconnect(); pvRO = new ResizeObserver(fit); pvRO.observe(el);
  $$('img', el).forEach(i => i.addEventListener('load', fit, { once: true }));
}

/* ───────── 내보내기 ───────── */
const LIBS = { exceljs: 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js', h2c: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js' };
const libP = {};
const lib = k => libP[k] || (libP[k] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIBS[k]; s.onload = ok; s.onerror = () => { delete libP[k]; no(new Error('내보내기 도구를 불러오지 못했어요')); }; document.head.append(s); }));
async function dataURLs(outs) {
  const m = new Map();
  try { await waitRefs(outs.flatMap(o => o.imgs.map(i => i.ref))); } catch { }
  for (const o of outs) for (const im of o.imgs) {
    const u = refURL(im.ref); if (!u || m.has(u)) continue;
    if (u.startsWith('data:')) { m.set(u, u); continue; }
    try { const b = await (await fetch(u)).blob(); m.set(u, await blobURL(b)); } catch { m.set(u, ''); }
  }
  return ref => m.get(refURL(ref)) || '';
}
/* ───────── A4 쪽 맞춤 ─────────
   1) 글이 칸에 다 들어가도록 줄 높이를 늘림
   2) 한 쪽에 들어가면: 가로 폭에 맞춰 확대/축소 후 남는 세로 공간을 줄 높이에 나눠 한 쪽을 꽉 채움
      (조금 넘치면 살짝 줄여서 한 쪽에 넣음)
   3) 여러 쪽이면: 제목(■, 1. 2. …) 단위로 통째로 다음 쪽으로 넘기고, 각 쪽도 꽉 차게 늘림 */
const A4 = { w: 595.3, h: 841.9 };
const XPX = w => w * 7.5 + 5; /* 한글 엑셀(기본 글꼴 맑은 고딕)에서 실제 열 너비(px) */
const PRINT_TITLES = { risk: '8:8' }; /* 여러 쪽일 때 쪽마다 반복할 표 머리글 */
function textNeed(txt, wpx, sz) {
  const f = sz * 4 / 3; let n = 0;
  for (const ln of String(txt).split('\n')) { let w = 0; for (const ch of ln) w += ch.charCodeAt(0) > 0x10ff ? f : f * 0.56; n += Math.max(1, Math.ceil(w / Math.max(20, wpx - 8))); }
  return n * sz * 1.32 + 5;
}
function pageLayout(o) {
  const sp = clone(o.spec), rows = sp.rows, cpx = sp.cols.map(XPX), R = sp.maxR;
  const cov = new Set(), top = {};
  for (const m of sp.merges) { const q = pR(m); top[colL(q.c1) + q.r1] = q; for (let r = q.r1; r <= q.r2; r++) for (let c = q.c1; c <= q.c2; c++) if (r !== q.r1 || c !== q.c1) cov.add(colL(c) + r); }
  const picAt = new Set(o.imgs.map(i => i.rg.split(':')[0]));
  const val = a => a in o.set ? o.set[a] : sp.cells[a]?.v;
  /* 1) 글 높이 */
  for (const [a, c] of Object.entries(sp.cells)) {
    if (cov.has(a) || picAt.has(a)) continue;
    const v = val(a); if (v == null || v === '') continue;
    const st = sp.styles[c.s] || {}; if (!st.w) continue;
    const q = top[a] || { ...pA(a), c1: pA(a).c, c2: pA(a).c, r1: pA(a).r, r2: pA(a).r };
    let wpx = 0; for (let k = q.c1; k <= q.c2; k++) wpx += cpx[k - 1];
    let h = 0; for (let r = q.r1; r <= q.r2; r++) h += rows[r - 1];
    const need = textNeed(v, wpx, st.sz || 10); if (need > h + 1) rows[q.r2 - 1] += need - h;
  }
  /* 2) 쪽 크기 */
  const land = sp.print?.orient === 'landscape', mg = sp.print?.margins || [0.4, 0.4, 0.5, 0.5];
  const pw = (land ? A4.h : A4.w) - (mg[0] + mg[1]) * 72, ph = (land ? A4.w : A4.h) - (mg[2] + mg[3]) * 72 - 4;
  const W = cpx.reduce((a, b) => a + b, 0) * 0.75, H = () => rows.reduce((a, b) => a + b, 0);
  const wsc = Math.min(1.5, pw / W);
  const fill = (r1, r2, room, cap) => { /* r1..r2 줄을 room(pt)만큼 늘림 */
    let base = 0; for (let r = r1; r <= r2; r++) if (rows[r - 1] >= 12) base += rows[r - 1];
    if (base <= 0 || room <= 0) return; const k = Math.min(cap, 1 + room / base);
    for (let r = r1; r <= r2; r++) if (rows[r - 1] >= 12) rows[r - 1] = Math.round(rows[r - 1] * k * 4) / 4;
  };
  /* 사진·도면 칸(줄)은 쪽에 맞추려고 조금 줄일 수 있음 */
  const flex = new Set();
  const flexRg = rg => { const q = pR(rg); for (let r = q.r1; r <= q.r2; r++) flex.add(r); };
  o.imgs.forEach(i => flexRg(i.rg));
  for (const [a, c] of Object.entries(sp.cells)) if (/사진 부착|사진 넣기|도면 캡처/.test(String(c.v ?? '')) && top[a] && top[a].r2 - top[a].r1 >= 3) flexRg(`${a}:${colL(top[a].c2)}${top[a].r2}`);
  let scale, breaks = [];
  if (H() * wsc <= ph * 1.4 && ph / H() >= 0.7) {
    scale = Math.floor(Math.min(wsc, ph / H()) * 100) / 100;
    fill(1, R, ph / scale - H() - 2, 1.6);
  } else {
    scale = Math.floor(Math.min(1, wsc) * 100) / 100;
    const cap = ph / scale - 2;
    const head = r => { const a = 'A' + r; if (cov.has(a)) return false; const v = val(a); return typeof v === 'string' && /^\s*(■|\d+\.\s)/.test(v); };
    const blank = r => rows[r - 1] <= 10;
    const starts = [1]; for (let r = 2; r <= R; r++) if (head(r) || (blank(r - 1) && !blank(r))) starts.push(r);
    const blocks = starts.map((r, i) => [r, (starts[i + 1] || R + 1) - 1]);
    const bh = ([a, b]) => { let h = 0; for (let r = a; r <= b; r++) h += rows[r - 1]; return h; };
    let used = 0, pageStart = 1; const pages = [];
    const newPage = r => { pages.push([pageStart, r - 1]); breaks.push(r - 1); pageStart = r; used = 0; };
    for (const bl of blocks) {
      let h = bh(bl);
      if (used && used + h > cap) {
        /* 넘치는 양이 사진 칸 높이의 40% 이내면 사진 칸을 줄여서 이 쪽에 넣음 */
        let fh = 0; for (let r = bl[0]; r <= bl[1]; r++) if (flex.has(r)) fh += rows[r - 1];
        const over = used + h - cap;
        if (fh && over <= fh * 0.4) { const k = 1 - over / fh; for (let r = bl[0]; r <= bl[1]; r++) if (flex.has(r)) rows[r - 1] *= k; h = bh(bl); }
        else newPage(bl[0]);
      }
      if (h > cap) { for (let r = bl[0]; r <= bl[1]; r++) { if (used && used + rows[r - 1] > cap) newPage(r); used += rows[r - 1]; } }
      else used += h;
    }
    pages.push([pageStart, R]);
    for (const [a, b] of pages) { /* 쪽마다 꽉 채우기 (마지막 쪽은 너무 늘리지 않음) */
      const last = b === R, room = cap - bh([a, b]); fill(a, b, room, last ? 1.25 : 1.6);
    }
  }
  return { o: { ...o, spec: sp }, scale, breaks };
}
const imgSize = u => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok([4, 3]); i.src = u; });
async function toXLSX(outs) {
  await lib('exceljs');
  const urlOf = await dataURLs(outs);
  const wb = new ExcelJS.Workbook(); wb.creator = cfg.site + ' 안전서류'; const used = new Set();
  for (const o0 of outs) {
    const L = pageLayout(o0), o = L.o;
    const s = o.spec; let nm = String(s.sheet).replace(/[\[\]:*?\/\\]/g, '').slice(0, 31) || 'Sheet'; let i = 2; while (used.has(nm)) nm = nm.slice(0, 28) + '_' + i++; used.add(nm);
    const mg = s.print.margins || [0.4, 0.4, 0.5, 0.5];
    const ws = wb.addWorksheet(nm, { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: s.print.orient === 'landscape' ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: L.breaks.length ? 0 : 1, horizontalCentered: true, margins: { left: mg[0], right: mg[1], top: mg[2], bottom: mg[3], header: 0.2, footer: 0.2 } } });
    ws.columns = s.cols.map(w => ({ width: w }));
    s.rows.forEach((h, r) => { ws.getRow(r + 1).height = h; });
    for (const r of L.breaks) ws.getRow(r).addPageBreak();
    if (L.breaks.length && PRINT_TITLES[s.key]) ws.pageSetup.printTitlesRow = PRINT_TITLES[s.key];
    for (const [a, c] of Object.entries(s.cells)) {
      const st = s.styles[c.s] || {}, cell = ws.getCell(a);
      cell.font = { name: st.fn || '맑은 고딕', size: st.sz || 10, bold: !!st.b, ...(st.fc ? { color: { argb: st.fc } } : {}) };
      cell.alignment = { horizontal: st.h, vertical: st.v === 'center' ? 'middle' : st.v, wrapText: !!st.w };
      if (st.bg) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.bg } };
      if (st.bd) { const b = {}; for (const [k, n] of [['l', 'left'], ['r', 'right'], ['t', 'top'], ['b', 'bottom']]) if (st.bd[k]) b[n] = { style: st.bd[k] }; cell.border = b; }
    }
    /* 칸마다 서식을 먼저 넣고, 병합은 서식을 건드리지 않는 방식으로 (병합하면 서식이 한 칸으로 합쳐짐) */
    for (const m of s.merges) { try { ws.mergeCellsWithoutStyle ? ws.mergeCellsWithoutStyle(m) : ws.mergeCells(m); } catch { } }
    const isTop = a => !s.merges.some(m => { const q = pR(m), p = pA(a); return p.r >= q.r1 && p.r <= q.r2 && p.c >= q.c1 && p.c <= q.c2 && (p.r !== q.r1 || p.c !== q.c1); });
    for (const [a, c] of Object.entries(s.cells)) if (c.v !== undefined && !(a in o.set) && isTop(a)) ws.getCell(a).value = c.v;
    for (const [a, v] of Object.entries(o.set)) if (isTop(a)) ws.getCell(a).value = (v === '' || v == null) ? null : v;
    const cpx = s.cols.map(XPX), rpx = s.rows.map(h => h * 4 / 3);
    for (const im of o.imgs) {
      const u = urlOf(im.ref); if (!u) continue;
      const q = pR(im.rg), [nw, nh] = await imgSize(u);
      let bw = 0, bh = 0; for (let c = q.c1; c <= q.c2; c++) bw += cpx[c - 1]; for (let r = q.r1; r <= q.r2; r++) bh += rpx[r - 1];
      const tl = im.rg.split(':')[0], tv = tl in o.set ? o.set[tl] : s.cells[tl]?.v, tst = s.styles[s.cells[tl]?.s] || {};
      const [sx, sw, scx] = SIGN_RE.test(String(tv ?? '')) ? signSlot(tv, (tst.sz || 10) * 4 / 3, !!tst.b, tst.h === 'right' ? 'right' : tst.h === 'left' ? 'left' : 'center', bw) : [0, bw];
      const padp = sx ? 3 : 6, k = Math.min((sw - (sx ? 0 : padp * 2)) / nw, (bh - padp * 2) / nh), iw = nw * k, ih = nh * k;
      /* 칸 안의 위치를 '몇 번째 칸 + 칸의 몇 %'로 지정 → 엑셀 화면 배율·DPI가 달라도 칸 밖으로 안 나감 */
      /* exceljs의 소수 칸 지정은 칸 폭 단위를 잘못 계산해 그림이 찌그러짐 → 칸 번호 + EMU 오프셋을 직접 지정 (1px = 9525 EMU) */
      const at = (px, sizes, i0) => { let i = i0; while (i < sizes.length && px > sizes[i - 1]) { px -= sizes[i - 1]; i++; } return [i - 1, Math.round(Math.min(px, sizes[i - 1] - 1) * 9525)]; };
      const ox = scx ? Math.min(sx + sw - iw, Math.max(sx, scx - iw / 2)) : sx + (sw - iw) / 2, oy = (bh - ih) / 2;
      const [c1, c1o] = at(ox, cpx, q.c1), [r1, r1o] = at(oy, rpx, q.r1), [c2, c2o] = at(ox + iw, cpx, q.c1), [r2, r2o] = at(oy + ih, rpx, q.r1);
      const id = wb.addImage({ base64: u, extension: u.startsWith('data:image/png') ? 'png' : 'jpeg' });
      ws.addImage(id, { tl: { nativeCol: c1, nativeColOff: c1o, nativeRow: r1, nativeRowOff: r1o }, br: { nativeCol: c2, nativeColOff: c2o, nativeRow: r2, nativeRowOff: r2o }, editAs: 'twoCell' });
    }
  }
  return await wb.xlsx.writeBuffer();
}
async function toPDF(outs) {
  await Promise.all([lib('h2c'), lib('jspdf')]);
  const urlOf = await dataURLs(outs);
  const { jsPDF } = window.jspdf; let pdf = null;
  const host = document.createElement('div'); host.className = 'off'; document.body.append(host);
  try {
    for (const o0 of outs) {
      const L = pageLayout(o0), o = L.o;
      host.innerHTML = sheetHTML(o, urlOf);
      await Promise.all($$('img', host).map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; })));
      if (document.fonts?.ready) await document.fonts.ready;
      /* PDF 변환기는 object-fit을 모르므로 사진 크기를 직접 맞춤 (비율 유지, 가운데) */
      placeSigns(host);
      for (const i of $$('.pic img', host)) {
        const b = i.parentElement, sg = i.dataset.sx != null, x0 = sg ? +i.dataset.sx : 2, bw = sg ? +i.dataset.sw : b.clientWidth - 4, bh = b.clientHeight - 4, k = Math.min(bw / (i.naturalWidth || 1), bh / (i.naturalHeight || 1));
        const w = i.naturalWidth * k, h = i.naturalHeight * k;
        Object.assign(i.style, { inset: 'auto', width: w + 'px', height: h + 'px', left: (sg ? Math.min(x0 + bw - w, Math.max(x0, +i.dataset.cx - w / 2)) : x0 + (bw - w) / 2) + 'px', top: (2 + (bh - h) / 2) + 'px', objectFit: 'fill' });
      }
      const el = host.firstElementChild, land = o.spec.print.orient === 'landscape';
      const SC = 2, cv = await html2canvas(el, { scale: SC, backgroundColor: '#ffffff', logging: false, scrollX: 0, scrollY: 0, windowWidth: el.scrollWidth + 40 });
      const pw = land ? 297 : 210, ph = land ? 210 : 297, mg = 10, iw = pw - mg * 2, ihMax = ph - mg * 2;
      const base = el.getBoundingClientRect().top, tops = $$('tr', el).map(tr => (tr.getBoundingClientRect().top - base) * SC);
      const pxmm = cv.width / iw, maxH = ihMax * pxmm;
      const addPage = () => { if (pdf) pdf.addPage('a4', land ? 'l' : 'p'); else pdf = new jsPDF({ orientation: land ? 'l' : 'p', unit: 'mm', format: 'a4' }); };
      if (!L.breaks.length) {
        addPage(); const k = Math.min(1, maxH / cv.height), w = iw * k, h = cv.height / pxmm * k;
        pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', mg + (iw - w) / 2, mg, w, h);
      } else {
        let st = 0;
        while (st < cv.height - 2) {
          const nb = L.breaks.map(r => tops[r]).find(t => t > st + 10);
          let en = nb ?? cv.height;
          if (en - st > maxH * 1.05) { en = Math.min(cv.height, st + maxH); const c2 = tops.filter(t => t > st + 10 && t <= en); if (c2.length) en = c2.at(-1); }
          const part = document.createElement('canvas'); part.width = cv.width; part.height = Math.ceil(en - st);
          const g = part.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, part.width, part.height); g.drawImage(cv, 0, st, cv.width, en - st, 0, 0, cv.width, en - st);
          addPage(); { const k = Math.min(1, maxH / (en - st)); pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', mg + iw * (1 - k) / 2, mg, iw * k, (en - st) / pxmm * k); }
          st = en;
        }
      }
    }
  } finally { host.remove(); }
  return pdf.output('arraybuffer');
}
async function saveFile(name, data) {
  const dl = await use('downloads');
  if (!dl) { if (window.claude) { toast('이 화면에서는 파일 저장을 쓸 수 없어요. claude.ai에서 열어 주세요.'); return; } return plainSave(name, data); }
  try { await dl.save({ filename: name, data: new Blob([data]) }); toast('파일을 저장했어요'); }
  catch (e) {
    const c = e?.code;
    if (c === 'declined') return;
    if (c === 'host_unavailable') toast('이 앱에서는 파일을 저장할 수 없어요. 브라우저나 PC에서 열어 주세요.');
    else if (c === 'rate_limited') toast('잠시 후 다시 눌러 주세요');
    else toast('파일을 저장하지 못했어요: ' + (e?.message || c || ''));
  }
}
/* Claude 밖: 휴대폰은 공유창(카톡·드라이브로 바로 보내기), PC는 다운로드 */
const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' };
async function plainSave(name, data) {
  const blob = new Blob([data], { type: MIME[name.split('.').pop()] || 'application/octet-stream' });
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    const go = await new Promise(ok => { const ov = modal(`<h4>${esc(name)}</h4><p class="muted" style="margin:0">파일이 준비됐어요.</p><div class="row" style="justify-content:flex-end"><button class="btn" data-x="dl">휴대폰에 저장</button><button class="btn pri" data-x="sh">카톡 등으로 보내기</button></div>`); ov.addEventListener('click', e => { const x = e.target.dataset.x; if (x) { ov.remove(); ok(x); } }); });
    if (go === 'sh') { try { await navigator.share({ files: [file], title: name }); } catch { } return; }
  }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000); toast('파일을 저장했어요 (다운로드 폴더)');
}
const fileBase = r => `${cfg.site}_${T[r.type].title(r)}`.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
let busy = false;
async function exportDoc(kind) {
  if (busy) return; busy = true; toast(kind === 'pdf' ? 'PDF를 만드는 중…' : '엑셀을 만드는 중…');
  try {
    await flush();
    const outs = T[cur.type].out(cur, cfg);
    const data = kind === 'pdf' ? await toPDF(outs) : await toXLSX(outs);
    await saveFile(`${fileBase(cur)}.${kind}`, data);
  } catch (e) { toast('만들지 못했어요: ' + (e?.message || e)); }
  busy = false;
}
async function exportLedger() {
  const list = docsOf('permit').slice().reverse(), extra = Math.max(0, list.length - 30);
  const b = new Bld('permit_ledger', extra ? [33, extra] : null);
  list.forEach((r, i) => {
    const d = r.data, R = 4 + i;
    [d.no, dots(d.date), d.kind, d.place, d.content, d.mgr, d.nPer, d.doneTime ? `완료 ${d.doneTime}` : '', ''].forEach((v, j) => b.vr(colL(j + 1) + R, v || ''));
  });
  try { toast('엑셀을 만드는 중…'); const data = await toXLSX([b.done()]); await saveFile(`${cfg.site}_작업허가 대장.xlsx`, data); } catch (e) { toast('만들지 못했어요: ' + (e?.message || e)); }
}
function kakaoText(d) {
  const p = P(d.date), L = (h, a) => `■ ${h}\n${a.map(x => '-' + x).join('\n')}`;
  const rs = (d.risks || []).filter(x => x.r || x.m);
  return [`${p.y}년 ${p.m}월 ${p.d}일-${cfg.site}`, L('금일 작업내용', lines(d.works)), L('투입인원', lines(d.people)), L('투입장비', lines(d.equip)),
    L('주요 위험요인', rs.map(x => (x.r || '').replace(/^\[[^\]]*\]\s*/, ''))), L('안전대책', rs.map(x => x.m || ''))].join('\n\n');
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('카톡 보고문을 복사했어요. 카톡에 붙여넣기 하세요.'); }
  catch { const ov = modal(`<h4>카톡 보고문</h4><p class="muted" style="margin:0">아래 글을 길게 눌러 전체 선택 후 복사하세요.</p><textarea rows="16" readonly>${esc(t)}</textarea><div class="row" style="justify-content:flex-end"><button class="btn" data-x="c">닫기</button></div>`); $('textarea', ov).select(); ov.addEventListener('click', e => { if (e.target.dataset.x) ov.remove(); }); }
}

/* ───────── AI 작성 ───────── */
const RULES = `규칙: 카톡 보고용이므로 간략하게. 위험요인 3~5개, 위험도 높은 순서, "어떤 작업/장비 + 어떤 사고"가 보이게 25자 안팎 명사형. 안전대책은 위험요인과 같은 순서로 1:1 대응, 바로 실행할 수 있는 조치, 25자 안팎 명사형. 문장형(~한다) 금지. 그날 작업·장비와 관계없는 내용 금지. 11~2월이면 결빙·한랭 위험 고려, 비·강풍이면 반영. 신호수가 있으면 신호수 유도·배치 활용, 인원이 적으면 단독작업 금지.`;
const refTable = () => REF.map(x => `${x[0]}: ${x[1]} → ${x[2]}`).join('\n');
function parseJSON(t) { const m = String(t).match(/[\[{][\s\S]*[\]}]/); if (!m) throw new Error('답을 읽지 못했어요'); return JSON.parse(m[0]); }
async function photoBlobs(refs) {
  const out = []; for (const r of refs) { const u = refURL(r); if (!u) continue; try { out.push(await (await fetch(u)).blob()); } catch { } } return out;
}
async function runAI(kind, btn) {
  const sample = await use('sample');
  if (!sample) return toast('이 화면에서는 AI 작성을 쓸 수 없어요');
  const d = cur.data; const old = btn.textContent; btn.disabled = true; btn.textContent = '작성 중…';
  try {
    let images = [];
    if (kind !== 'risk') { try { if ((await sample.limits?.())?.images) images = await photoBlobs([d.p1, d.p2]); } catch { } }
    if (kind === 'works') {
      if (!images.length) throw new Error('먼저 TBM 사진을 넣어 주세요');
      const res = await sample(`너는 토양오염 정화공사 현장의 안전관리 담당자다. 첨부한 오늘 작업사진을 보고 TBM 일지의 금일 작업내용과 투입장비를 쓴다.
작업내용은 현장 용어로 한 줄씩 짧게 (예: 오염토 굴착 및 집토, 오염토 상차 및 반출, 가설도로 조성, 표토제거, 다짐, 배수로 정비, 살수). 어제와 같은 작업이면 어제 문구를 그대로 쓴다.
투입장비는 사진에 보이는 장비 종류. 어제 대수보다 적게 보이면 어제 대수를 유지하고, 새 장비 종류가 보이면 추가한다.
어제 작업내용:\n${d.works || '(없음)'}\n어제 투입장비:\n${d.equip || '(없음)'}
JSON만 답한다: {"works":["..."],"equip":["굴삭기 2대"],"guess":"사진만으로 짐작한 부분 한 줄"}`, { ...(images.length ? { images } : {}), modelTier: 'default' });
      const j = parseJSON(res.text);
      if (j.works?.length) d.works = j.works.join('\n'); if (j.equip?.length) d.equip = j.equip.join('\n');
      touch(); rerenderForm(); toast(j.guess ? '확인해 주세요: ' + j.guess : '작업내용과 장비를 채웠어요');
    } else if (kind === 'tbm') {
      const res = await sample(`너는 토양오염(중금속) 정화공사 현장의 안전관리 담당자다. TBM 일지의 주요 위험요인과 안전대책을 쓴다.
${RULES}
참고표(문구는 그날 상황에 맞게 고쳐 쓴다):\n${refTable()}
날짜: ${d.date}\n날씨: ${d.weather}\n금일 작업:\n${d.works}\n투입인원:\n${d.people}\n투입장비:\n${d.equip}
${images.length ? '첨부한 현장 사진 속 상황(경사면, 성토 가장자리, 웅덩이, 장비 근접, 적재 상태)도 반영한다.' : ''}
JSON 배열만 답한다: [{"r":"[작업명] 위험요인","m":"안전대책"}]`, { ...(images.length ? { images } : {}), modelTier: 'default' });
      const arr = parseJSON(res.text);
      d.risks = arr.slice(0, 5).map(x => ({ r: String(x.r || ''), m: String(x.m || '') }));
      touch(); rerenderForm(); toast('위험요인과 대책을 채웠어요. 내용을 확인해 주세요.');
    } else if (kind === 'risk') {
      const work = await new Promise(ok => {
        const ov = modal(`<h4>어떤 작업을 평가할까요?</h4><textarea id="aw" rows="3" placeholder="예: 중금속 오염토 25톤 덤프 반출, 세륜기 설치"></textarea><div class="row" style="justify-content:flex-end"><button class="btn" data-x="0">취소</button><button class="btn pri" data-x="1">추천 받기</button></div>`);
        ov.addEventListener('click', e => { const x = e.target.dataset.x; if (x) { const v = $('#aw', ov).value.trim(); ov.remove(); ok(x === '1' ? v : ''); } });
      });
      if (!work) { btn.disabled = false; btn.textContent = old; return; }
      const have = (d.rows || []).map(x => `${x.w}: ${x.h}`).join('\n');
      const res = await sample(`너는 건설현장 위험성평가 전문가다. 토양오염(중금속) 정화공사 현장에서 아래 작업의 유해·위험요인을 찾고 감소대책을 쓴다. 평가 방법: 위험성 = 가능성(1~5) × 중대성(1~4), 8 이상은 감소대책 필수.
작업: ${work}
이미 평가표에 있는 항목(중복 금지):\n${have}
3~6개. 각 항목은 짧은 명사형. 담당은 "관리감독자" 또는 "현장대리인".
JSON 배열만 답한다: [{"w":"작업","h":"유해·위험요인","cur":"현재 안전조치","l":3,"s":4,"m":"감소대책","l2":4,"who":"관리감독자"}]`, { modelTier: 'default' });
      const arr = parseJSON(res.text);
      d.rows = (d.rows || []).concat(arr.map(x => ({ w: x.w || work, h: x.h || '', cur: x.cur || '', l: +x.l || 3, s: +x.s || 3, m: x.m || '', l2: +x.l2 || 3, who: x.who || '관리감독자' })));
      touch(); rerenderForm(); toast(`${arr.length}개 항목을 추가했어요. 숫자와 문구를 확인해 주세요.`);
    }
  } catch (e) {
    if (e?.code === 'not_granted') toast('AI 사용이 허용되지 않았어요');
    else if (e?.code === 'rate_limited') toast('잠시 후 다시 시도해 주세요');
    else toast('AI 작성 실패: ' + (e?.message || e));
  }
  btn.disabled = false; btn.textContent = old;
}
function openLib(k) {
  const groups = {}; LIB.forEach((x, i) => (groups[x.w] = groups[x.w] || []).push(i));
  const ov = modal(`<h4>위험요인 목록</h4><input id="lq" placeholder="작업·위험요인 검색"><div class="lib" id="ll">${Object.entries(groups).map(([w, is]) => is.map(i => `<label data-s="${esc(w + ' ' + LIB[i].h)}"><input type="checkbox" value="${i}"><span><b>${esc(w)}</b>${esc(LIB[i].h)}</span></label>`).join('')).join('')}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-x="0">취소</button><button class="btn pri" data-x="1">선택 항목 추가</button></div>`);
  $('#lq', ov).oninput = e => $$('#ll label', ov).forEach(l => { l.hidden = !l.dataset.s.includes(e.target.value.trim()); });
  ov.addEventListener('click', e => {
    const x = e.target.dataset.x; if (!x) return;
    if (x === '1') {
      const sel = $$('#ll input:checked', ov).map(i => LIB[+i.value]);
      cur.data[k] = (cur.data[k] || []).concat(sel.map(s => ({ w: s.w, h: s.h, cur: s.cur, l: s.l, s: s.s, m: s.m, l2: s.l2, who: s.who })));
      touch(); rerenderForm(); toast(`${sel.length}개 항목을 추가했어요`);
    }
    ov.remove();
  });
}

/* ───────── 라우팅 · 이벤트 ───────── */
function route() {
  const h = location.hash.slice(1) || 'home', m = $('#main');
  pvRO?.disconnect();
  if (h.startsWith('doc-')) {
    const r = recs.get(h.slice(4));
    if (!r) { m.innerHTML = S.ready ? '<div class="empty">서류를 찾을 수 없어요. 삭제되었을 수 있어요.</div>' : '<p class="muted">불러오는 중…</p>'; cur = null; renderNav(); return; }
    if (cur?.id !== r.id) { pvOpen = false; orderAtt(r); }
    cur = r; m.innerHTML = viewEdit(); if (pvOpen) renderPreview();
  } else {
    if (cur) { flush(); cur = null; }
    m.innerHTML = h === 'settings' ? viewSettings() : h === 'docs' ? viewDocs() : h.startsWith('t-') && T[h.slice(2)] ? viewList(h.slice(2)) : viewHome();
  }
  renderNav();
}
function refresh() { if (!cur) { const f = document.activeElement; if (f && f.id === 'q') { const v = f.value, p = f.selectionStart; route(); const q = $('#q'); if (q) { q.focus(); q.value = v; q.setSelectionRange(p, p); } } else route(); } else { status(); } }
addEventListener('hashchange', () => { query = ''; route(); scrollTo(0, 0); });

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { query = t.value; const p = t.selectionStart; route(); const q = $('#q'); q.focus(); q.setSelectionRange(p, p); return; }
  if (!cur || !t.dataset.p) return;
  let v = t.value; if (t.dataset.num) v = v === '' ? '' : +v;
  setP(t.dataset.p, v);
  if (t.list && t.list.id === 'libList') {
    const x = LIB.find(l => libLabel(l) === v);
    if (x) { const [o] = getP(t.dataset.p); if ('m' in o) { o.m = x.m; touch(); rerenderForm(); } }
  }
  const calc = t.closest('.cells')?.querySelector('[data-calc]');
  if (calc) { const f = flatSchema(cur.type).find(f => f.k === t.dataset.p.split('.')[0]); const c = f?.cols?.find(c => c.t === 'calc'); if (c) { const [o] = getP(t.dataset.p); const x = c.f(o); calc.textContent = `${x || '-'}${x >= 15 ? ' 매우높음' : x >= 8 ? ' 높음' : x ? ' 보통' : ''}`; calc.className = 'calc' + (x >= 8 ? ' hi' : ''); } }
  if (t.dataset.p === 'kind' || /^(date|no|work|name|place|cat|part)$/.test(t.dataset.p)) $('.bar .t').textContent = T[cur.type].title(cur);
});
document.addEventListener('click', async e => {
  const nb = e.target.closest('[data-new]'); if (nb) { if (!S.ready) return toast('불러오는 중이에요. 잠시 후 다시 눌러 주세요.'); newDoc(nb.dataset.new, nb.dataset.copy); return; }
  const xb = e.target.closest('[data-x]');
  if (xb && !xb.closest('.ov')) {
    const x = xb.dataset.x;
    if (x === 'cfg') { const n = {}; $$('#cfgf [data-c]').forEach(i => n[i.dataset.c] = i.value); saveCfg(n); }
    if (x === 'ledger') exportLedger();
    if (x === 'export') exportAll();
    if (x === 'import') importAll();
    if (x === 'logout') { if (await ask('이 기기에서 비밀번호를 지울까요? 다음에 열 때 다시 넣어야 해요.', '지우기', 1)) { localStorage.removeItem(LPIN); location.reload(); } }
    if (x === 'boot-worker' || x === 'boot-machine') bootRoster(x.slice(5));
    if (x === 'sgdraw' || x === 'sgphoto') { await registerSign(xb.dataset.n || $('#sgname')?.value, x === 'sgdraw' ? 'draw' : 'photo'); return; }
    if (x === 'sgdel') { const n = xb.dataset.n; if (await ask(`${n} 님의 등록 서명을 지울까요? 이미 넣은 서류의 서명은 그대로예요.`, '지우기', 1)) { const s = { ...signs() }; delete s[n]; await saveCfg({ signs: s }); route(); } return; }
    if (!cur) return;
    if (x === 'pv') { pvOpen = !pvOpen; $('#pv').hidden = !pvOpen; xb.textContent = pvOpen ? '미리보기 닫기' : '미리보기'; if (pvOpen) renderPreview(); }
    if (x === 'xlsx') exportDoc('xlsx');
    if (x === 'pdf') exportDoc('pdf');
    if (x === 'kakao') copyText(kakaoText(cur.data));
    if (x === 'dup') { const r = { ...clone(cur), id: uid(), createdAt: Date.now(), updatedAt: Date.now() }; r.data = { ...r.data, ...pickFresh(r.type, r.data) }; if (r.type === 'permit') r.data.no = T.permit.blank(cfg).no; recs.set(r.id, r); pending.add(r.id); await flush(); location.hash = 'doc-' + r.id; toast('복제했어요. 날짜와 서명은 새로 넣어 주세요.'); }
    if (x === 'rm') { if (await ask(`"${T[cur.type].title(cur)}"을(를) 삭제할까요? 되돌릴 수 없어요.`, '삭제', 1)) { const t = cur.type; const id = cur.id; cur = null; await removeRec(id); location.hash = 't-' + t; toast('삭제했어요'); } }
    return;
  }
  const b = e.target.closest('[data-act]'); if (!b || !cur) return;
  const a = b.dataset.act, p = b.dataset.p;
  if (a === 'pick') { const [o, k] = getP(p); o[k] = b.dataset.v; if (b.dataset.reset === 'items' && cur.type === 'permit') cur.data.items = permitItems(b.dataset.v); touch(); rerenderForm(); }
  if (a === 'multi') { const [o, k] = getP(p); const s = new Set(o[k] || []); s.has(b.dataset.v) ? s.delete(b.dataset.v) : s.add(b.dataset.v); o[k] = [...s]; b.classList.toggle('on'); touch(); }
  if (a === 'tog') { const [o, k] = getP(p); o[k] = !o[k]; touch(); rerenderForm(); }
  if (a === 'add') { const f = flatSchema(cur.type).find(f => f.k === b.dataset.k); const row = {}; f.cols.forEach(c => row[c.k] = c.t === 'sign' || c.t === 'photo' ? null : c.t === 'check' ? false : ''); (cur.data[f.k] = cur.data[f.k] || []).push(row); touch(); rerenderForm(); }
  if (a === 'del') { const arr = cur.data[b.dataset.k]; const row = arr[+b.dataset.i]; const filled = Object.values(row).some(v => v && v !== ''); if (filled && !(await ask(`${+b.dataset.i + 1}번 줄을 지울까요?`, '지우기', 1))) return; arr.splice(+b.dataset.i, 1); touch(); rerenderForm(); }
  if (a === 'photo') { const ref = await pickPhoto(); if (ref) { setP(p, ref); rerenderForm(); toast('사진을 넣었어요'); } }
  if (a === 'sign') { const ref = await signPad(b.dataset.who, null, { name: b.dataset.nm }); if (ref) { setP(p, ref); rerenderForm(); } }
  if (a === 'signreg') { const ref = await useRegistered(b.dataset.nm); if (ref) { setP(p, ref); rerenderForm(); toast('등록된 서명을 넣었어요'); } }
  if (a === 'clear') { if (await ask('지울까요?', '지우기', 1)) { setP(p, null); rerenderForm(); } }
  if (a === 'fold') { foldOpen.has(b.dataset.k) ? foldOpen.delete(b.dataset.k) : foldOpen.add(b.dataset.k); rerenderForm(); }
  if (a === 'quick') {
    const refs = await pickPhotos(2); if (!refs.length) return;
    cur.data.p1 = refs[0]; if (refs[1]) cur.data.p2 = refs[1]; touch(); rerenderForm();
    if (!S.ai) { toast('사진을 넣었어요'); return; }
    const qb = $('[data-act=quick]'); await runAI('works', qb); await runAI('tbm', $('[data-act=quick]'));
  }
  if (a === 'roster') {
    const f = flatSchema(cur.type).find(f => f.k === b.dataset.k), kind = f.roster, arr = (cur.data[f.k] = cur.data[f.k] || []);
    const sel = await pickRoster(kind, true, new Set(arr.map(x => rosterKey(kind, x)).filter(Boolean)));
    if (!sel.length) return;
    const empty = arr.filter(x => !Object.entries(x).some(([k, v]) => v && v !== '' && k !== 'doc'));
    for (const d of sel) { const row = rosterRow(f, d, kind); const e = empty.shift(); if (e) Object.assign(e, row); else if (arr.length < (f.max || 99)) arr.push(row); }
    if (kind === 'worker') cur.data[f.k] = sortAtt(arr);
    touch(); rerenderForm(); toast(`${sel.length}${kind === 'worker' ? '명' : '대'}을 넣었어요`);
  }
  if (a === 'signall') {
    const f = flatSchema(cur.type).find(f => f.k === b.dataset.k), sc = f.cols.find(c => c.t === 'sign').k;
    const todo = (cur.data[f.k] || []).filter(x => (x.name || '').trim() && !x[sc]);
    let n = 0;
    for (const row of todo) {
      n++; const ref = await signPad(`${row.name}${row.job ? ' (' + row.job + ')' : ''} 서명`, { n, total: todo.length }, { name: row.name });
      if (ref === undefined) break; if (ref === 'skip' || !ref) continue;
      row[sc] = ref; touch();
    }
    rerenderForm(); const left = (cur.data[f.k] || []).filter(x => (x.name || '').trim() && !x[sc]).length;
    toast(left ? `${left}명이 아직 서명하지 않았어요` : '모두 서명했어요');
  }
  if (a === 'toroster') {
    const f = flatSchema(cur.type).find(f => f.k === b.dataset.k), kind = f.roster;
    const known = new Set(docsOf(kind).map(r => rosterKey(kind, r.data)));
    const add = []; for (const x of cur.data[f.k] || []) { const key = rosterKey(kind, x); if (key && !known.has(key)) { known.add(key); add.push(x); } }
    for (const x of add) addRoster(kind, x);
    rerenderForm(); toast(`${add.length}${kind === 'worker' ? '명' : '대'}을 명부에 등록했어요`);
  }
  if (a === 'one') {
    const [d] = await pickRoster('worker', false); if (!d) return;
    Object.assign(cur.data, { company: d.org || cur.data.company, name: d.name, birth: d.birth || '', job: d.job || '', phone: d.phone || '010-', basicNo: d.basicNo || cur.data.basicNo || '' });
    if (d.basicNo) cur.data.basic = '이수증 확인';
    touch(); rerenderForm(); toast(`${d.name} 정보를 불러왔어요`);
  }
  if (a === 'saveone') {
    const d = cur.data; if (!(d.name || '').trim()) return toast('성명을 먼저 입력해 주세요');
    const ex = docsOf('worker').find(r => r.data.name === d.name.trim());
    const v = { name: d.name.trim(), job: d.job, org: d.company, phone: d.phone, birth: d.birth, basicNo: d.basicNo };
    if (ex) { Object.assign(ex.data, v); touchR(ex); toast('명부 정보를 고쳤어요'); } else { addRoster('worker', v); toast('명부에 등록했어요'); }
  }
  if (a === 'ppeall') { const td = dots(today()); (cur.data.ppe || []).forEach(x => { if (/기\s*타/.test(x.it)) return; if (!x.q) x.q = '1'; if (!x.d) x.d = td; }); touch(); rerenderForm(); }
  if (a === 'lib') openLib(b.dataset.k);
  if (a === 'ai') runAI(b.dataset.ai, b);
});
addEventListener('pagehide', () => { if (pending.size) flush(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pending.size) flush(); });

/* 로컬 시험용 (배포 화면에서는 쓰지 않음) */
if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') window.__t = { T, recs, toXLSX, toPDF, get cur() { return cur; }, cfg: () => cfg, sheetHTML, exportData, importData, cleanSign, storeBlob, saveCfg, signFor };

/* ───────── 시작 ───────── */
fetch('specs.json').then(r => r.json()).then(j => {
  SPECS = j; renameSpecs(); buildLib(); route(); initStore();
  use('sample').then(s => { S.ai = !!s; if (cur && $('#f')) rerenderForm(); });
}).catch(() => { $('#main').innerHTML = '<div class="empty">양식 파일을 불러오지 못했어요. 새로고침해 주세요.</div>'; });
renderNav();
}
