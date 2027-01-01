'use strict';
const URL_ = 'https://zemoadrxejjvhnxnxnup.supabase.co', KEY = 'sb_publishable_0msFBR0rvaDsHyCaHxBAhA_nIA-g-rR';
const sb = supabase.createClient(URL_, KEY, { auth: { storage: window.sessionStorage, detectSessionInUrl: false } });
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const won = n => Number(n || 0).toLocaleString('ko-KR') + '원';
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
const thisYear = Number(today().slice(0, 4));
const app = $('#app'), dlg = $('#dlg');
const CATS = ['정회원', '준회원', '특별회원'], STATES = ['신청', '활동', '탈퇴'], METHODS = ['계좌이체', '현장 결제', '카드', '기타'];
const DUES = 90000;
const S = { tab: 'members', user: '', members: [], dues: [], events: [], regs: [], mails: [], admins: [], q: '', cat: '', st: '활동', year: thisYear, due: '', ev: null, mail: { to: '활동 회원 전체', subject: '', body: '' } };

let tt; function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = '', bad ? 6000 : 2600); }
const opts = (a, v, all) => (all ? `<option value="">${all}</option>` : '') + a.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');
async function run(q, done) { const { data, error } = await q; if (error) { console.error(error.code, error.message); toast(error.code === '42501' ? '관리자 권한이 확인되지 않았습니다. 다시 로그인해 주세요.' : '저장하지 못했습니다. 잠시 뒤 다시 해 주세요.', true); return null; } if (done) toast(done); return data ?? true; }
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg); } catch { toast('복사하지 못했습니다. 브라우저에서 복사를 허용해 주세요.', true); } }

/* ---------- 로그인 ---------- */
function login(mode = 'in', msg = '') {
  dlg.open && dlg.close();
  const setup = mode === 'setup';
  app.innerHTML = `<section class="login"><h1>대한예술의학회 관리</h1><p class="sub">${setup ? '설정 코드를 입력하고 사용할 비밀번호를 정해 주세요.' : '학회 관리자만 이용할 수 있습니다.'}</p>
  <form><label>이메일<input name="email" type="email" autocomplete="username" required></label>
  ${setup ? '<label>설정 코드<input name="code" autocomplete="one-time-code" required></label>' : ''}
  <label>${setup ? '새 비밀번호 (10자 이상)' : '비밀번호'}<input name="pw" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" ${setup ? 'minlength="10" maxlength="72"' : ''} required></label>
  ${setup ? '<label>비밀번호 확인<input name="pw2" type="password" autocomplete="new-password" required></label>' : ''}
  <p class="err" role="alert">${esc(msg)}</p><button class="btn">${setup ? '비밀번호 정하기' : '로그인'}</button></form>
  <button class="link" data-sw>${setup ? '로그인으로 돌아가기' : '처음이거나 비밀번호를 잊으셨나요?'}</button></section>`;
  $('[data-sw]').onclick = () => login(setup ? 'in' : 'setup');
  $('form').onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = $('.btn', f), er = $('.err', f); er.textContent = '';
    if (setup && f.pw.value !== f.pw2.value) { er.textContent = '비밀번호가 서로 다릅니다.'; return; }
    b.disabled = true;
    try {
      if (setup) {
        const r = await fetch(URL_ + '/functions/v1/admin-setup', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify({ email: f.email.value, code: f.code.value, password: f.pw.value }) });
        if (!r.ok) { const j = await r.json().catch(() => ({})); er.textContent = { code: '이메일이나 설정 코드가 맞지 않거나, 코드의 기한이 지났습니다.', password: '비밀번호는 10자 이상 72자 이하로 정해 주세요.' }[j.error] || '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.'; return; }
      }
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pw.value });
      if (error) { er.textContent = error.status === 400 ? '이메일이나 비밀번호가 맞지 않습니다.' : '로그인하지 못했습니다. 잠시 뒤 다시 해 주세요.'; return; }
      await start();
    } catch { er.textContent = '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'; }
    finally { b.disabled = false; }
  };
}

/* ---------- 자료 ---------- */
async function load() {
  const r = await Promise.all([
    sb.from('members').select('*').order('no', { nullsFirst: false }).order('created_at'),
    sb.from('dues').select('*'), sb.from('events').select('*').order('held_on', { ascending: false }),
    sb.from('registrations').select('*').order('created_at'), sb.from('mails').select('*').order('created_at', { ascending: false }).limit(50),
    sb.from('admins').select('*').order('email')]);
  const bad = r.find(x => x.error); if (bad) throw bad.error;
  [S.members, S.dues, S.events, S.regs, S.mails, S.admins] = r.map(x => x.data);
}
async function start() {
  const { data: { session } } = await sb.auth.getSession(); if (!session) return login();
  S.user = session.user.email;
  try { await load(); } catch (e) { console.error(e.code, e.message); app.innerHTML = '<p class="boot">회원 자료를 불러오지 못했습니다.<br><button class="btn" id="re">다시 불러오기</button></p>'; $('#re').onclick = start; return; }
  if (!S.admins.some(a => a.user_id === session.user.id)) { await sb.auth.signOut(); return login('in', '관리자로 등록된 계정이 아닙니다.'); }
  draw();
}
const refresh = async () => { try { await load(); draw(); } catch { toast('새 자료를 불러오지 못했습니다.', true); } };
const by = id => S.members.find(m => m.id === id);
const due = (m, y = S.year) => S.dues.find(d => d.member_id === m.id && d.year === y);

/* ---------- 틀 ---------- */
const TABS = { members: ['회원', members], dues: ['연회비', dues], events: ['학술대회', events], mail: ['단체 메일', mail], setting: ['설정', setting] };
function draw() {
  app.innerHTML = `<header><strong>KAMA 관리</strong><nav aria-label="관리 메뉴">${Object.entries(TABS).map(([k, v]) => `<button data-t="${k}"${k === S.tab ? ' aria-current="page"' : ''}>${v[0]}</button>`).join('')}</nav><button class="link" id="out">로그아웃</button></header><main></main>`;
  $$('[data-t]').forEach(b => b.onclick = () => { S.tab = b.dataset.t; draw(); });
  $('#out').onclick = async () => { await sb.auth.signOut(); login(); };
  TABS[S.tab][1]($('main'));
}
function open_(html, submit) {
  dlg.innerHTML = html; dlg.showModal();
  $$('[data-x]', dlg).forEach(b => b.onclick = () => dlg.close());
  const f = $('form', dlg); if (f) f.onsubmit = async e => { e.preventDefault(); const b = $('button.btn:not([type=button])', f); b.disabled = true; try { if (await submit(f)) { dlg.close(); await refresh(); } } finally { b.disabled = false; } };
}
const val = (f, n) => f.elements[n].value.trim() || null;

/* ---------- 회원 ---------- */
function rows() { const q = S.q.toLowerCase(); return S.members.filter(m => (!S.cat || m.category === S.cat) && (!S.st || m.status === S.st) && (!q || [m.name, m.affiliation, m.specialty, m.email, m.phone].some(v => (v || '').toLowerCase().includes(q)))); }
function members(el) {
  const act = S.members.filter(m => m.status === '활동'), wait = S.members.filter(m => m.status === '신청').length;
  el.innerHTML = `<div class="head"><div><h1>회원</h1><p class="sum">활동 회원 ${act.length}명 (${CATS.map(c => `${c} ${act.filter(m => m.category === c).length}`).join(', ')})${wait ? ` · 승인 대기 ${wait}명` : ''}</p></div><div class="acts"><button class="btn light" id="csv">엑셀용 파일 받기</button><button class="btn" id="add">회원 등록</button></div></div>
  <div class="tools"><input id="q" type="search" placeholder="이름, 소속, 이메일 찾기" aria-label="회원 찾기" value="${esc(S.q)}"><select id="c" aria-label="회원 구분">${opts(CATS, S.cat, '모든 구분')}</select><select id="s" aria-label="상태">${opts(STATES, S.st, '모든 상태')}</select></div><div class="scroll" id="list"></div>`;
  const list = () => {
    const r = rows();
    $('#list').innerHTML = r.length ? `<table><thead><tr><th class="n">번호</th><th>이름</th><th>구분</th><th>소속</th><th>전공</th><th>연락처</th><th>이메일</th><th>${thisYear}년 연회비</th><th>상태</th><th></th></tr></thead><tbody>${r.map(m => `<tr><td class="n">${esc(m.no)}</td><td class="nb">${esc(m.name)}</td><td class="nb">${esc(m.category)}</td><td>${esc(m.affiliation)}</td><td>${esc(m.specialty)}</td><td class="nb">${esc(m.phone)}</td><td class="brk">${esc(m.email)}</td><td>${dueText(m, thisYear)}</td><td><span class="st ${m.status === '신청' ? 'bad' : m.status === '탈퇴' ? 'mid' : 'ok'}">${esc(m.status)}</span></td><td><button class="btn light small" data-e="${m.id}">${m.status === '신청' ? '확인' : '수정'}</button></td></tr>`).join('')}</tbody></table>` : '<p class="empty">조건에 맞는 회원이 없습니다.</p>';
    $$('[data-e]').forEach(b => b.onclick = () => editMember(by(b.dataset.e)));
  };
  $('#q').oninput = e => { S.q = e.target.value; list(); }; $('#c').onchange = e => { S.cat = e.target.value; list(); }; $('#s').onchange = e => { S.st = e.target.value; list(); };
  $('#add').onclick = () => editMember(); $('#csv').onclick = () => csv('회원명부', ['번호', '이름', '구분', '소속', '전공', '연락처', '이메일', '재활의학회 정회원', '상태', '가입일', '탈퇴일', '메모'], rows().map(m => [m.no, m.name, m.category, m.affiliation, m.specialty, m.phone, m.email, m.karm, m.status, m.joined_on, m.left_on, m.note]));
  list();
}
function dueText(m, y) { if (m.category !== '정회원' || m.status !== '활동') return '<span class="st mid">해당 없음</span>'; const d = due(m, y); return d ? `<span class="st ${d.status === '납부' ? 'ok' : 'mid'}">${d.status}</span>` : '<span class="st bad">미납</span>'; }
function editMember(m) {
  const n = !m; m = m || { status: '활동', category: '정회원', mail_ok: true, joined_on: today(), no: Math.max(0, ...S.members.map(x => x.no || 0)) + 1 };
  open_(`<h2>${n ? '회원 등록' : esc(m.name)}</h2><form><div class="two"><label>이름<input name="name" value="${esc(m.name)}" required maxlength="100"></label><label>번호<input name="no" type="number" min="1" value="${esc(m.no)}"></label>
  <label>구분<select name="category">${opts(CATS, m.category)}</select></label><label>상태<select name="status">${opts(STATES, m.status)}</select></label>
  <label>소속<input name="affiliation" value="${esc(m.affiliation)}"></label><label>전공<input name="specialty" value="${esc(m.specialty)}"></label>
  <label>연락처<input name="phone" type="tel" value="${esc(m.phone)}"></label><label>이메일<input name="email" type="email" value="${esc(m.email)}"></label>
  <label>가입일<input name="joined_on" type="date" value="${esc(m.joined_on)}"></label><label>탈퇴일<input name="left_on" type="date" value="${esc(m.left_on)}"></label></div>
  <label>메모<textarea name="note">${esc(m.note)}</textarea></label><label class="check"><input type="checkbox" name="mail_ok"${m.mail_ok ? ' checked' : ''}>학회 메일을 받음</label>
  <p class="err" role="alert"></p><div class="foot">${!n && m.status !== '탈퇴' ? '<button type="button" class="btn bad left" id="leave">탈퇴 처리</button>' : ''}${!n && m.status === '탈퇴' ? '<button type="button" class="btn bad left" id="erase">개인정보 지우기</button>' : ''}<button type="button" class="btn light" data-x>취소</button><button class="btn">저장</button></div></form>`, async f => {
    const email = (val(f, 'email') || '').toLowerCase() || null;
    const row = { name: val(f, 'name'), no: f.no.value ? Number(f.no.value) : null, category: f.category.value, status: f.status.value, affiliation: val(f, 'affiliation'), specialty: val(f, 'specialty'), phone: val(f, 'phone'), email, joined_on: f.joined_on.value || null, left_on: f.status.value === '탈퇴' ? (f.left_on.value || today()) : null, note: val(f, 'note'), mail_ok: f.mail_ok.checked };
    const same = email && S.members.find(x => x.id !== m.id && x.email === email && x.status !== '탈퇴');
    if (same && !f.dataset.ok) { f.dataset.ok = 1; $('.err', f).textContent = `${same.name} 회원과 이메일이 같습니다. 그대로 저장하려면 저장을 한 번 더 눌러 주세요.`; return false; }
    return run(n ? sb.from('members').insert(row) : sb.from('members').update(row).eq('id', m.id), n ? '회원을 등록했습니다.' : '저장했습니다.');
  });
  $('#leave') && ($('#leave').onclick = () => open_(`<h2>${esc(m.name)} 회원을 탈퇴 처리할까요?</h2><form><p>단체 메일과 연회비 대상에서 빠집니다. 지난 납부 기록은 남고, 나중에 상태를 ‘활동’으로 되돌릴 수 있습니다.</p><p class="note">교육자료 PDF의 열람 권한은 구글 드라이브 공유 설정에서 따로 빼 주세요.</p><div class="foot"><button type="button" class="btn light" data-x>취소</button><button class="btn bad">탈퇴 처리</button></div></form>`, () => run(sb.from('members').update({ status: '탈퇴', left_on: today(), mail_ok: false }).eq('id', m.id), '탈퇴 처리했습니다.')));
  $('#erase') && ($('#erase').onclick = () => open_(`<h2>${esc(m.name)} 회원의 개인정보를 지울까요?</h2><form><p>이름, 소속, 연락처, 이메일과 변경 기록을 지웁니다. 납부 금액은 회계 기록으로 남습니다. 되돌릴 수 없습니다.</p><div class="foot"><button type="button" class="btn light" data-x>취소</button><button class="btn bad">개인정보 지우기</button></div></form>`, () => run(sb.rpc('erase_member', { p_id: m.id }), '개인정보를 지웠습니다.')));
}

/* ---------- 연회비 ---------- */
function dues(el) {
  const ys = []; for (let y = thisYear + 1; y >= 2023; y--) ys.push(String(y));
  const ms = S.members.filter(m => m.category === '정회원' && (m.status === '활동' || due(m))), paid = ms.filter(m => due(m)?.status === '납부'), un = ms.filter(m => !due(m));
  const list = S.due === '미납' ? un : S.due === '납부' ? paid : ms;
  el.innerHTML = `<div class="head"><div><h1>연회비</h1><p class="sum">${S.year}년 납부 ${paid.length}명, 미납 ${un.length}명 · 합계 ${won(paid.reduce((a, m) => a + due(m).amount, 0))}</p></div><div class="acts"><button class="btn light" id="csv">엑셀용 파일 받기</button></div></div>
  <div class="tools"><select id="y" aria-label="연도">${opts(ys, String(S.year))}</select><select id="f" aria-label="납부 여부">${opts(['납부', '미납'], S.due, '전체')}</select></div>
  <div class="scroll">${list.length ? `<table><thead><tr><th>이름</th><th>소속</th><th>상태</th><th class="n">금액</th><th>납부일</th><th>방법</th><th>메모</th><th></th></tr></thead><tbody>${list.map(m => { const d = due(m); return `<tr><td class="nb">${esc(m.name)}</td><td>${esc(m.affiliation)}</td><td><span class="st ${d ? d.status === '납부' ? 'ok' : 'mid' : 'bad'}">${d ? d.status : '미납'}</span></td><td class="n">${d ? won(d.amount) : ''}</td><td class="nb">${esc(d?.paid_on)}</td><td class="nb">${esc(d?.method)}</td><td>${esc(d?.note)}</td><td><button class="btn light small" data-e="${m.id}">${d ? '수정' : '납부 입력'}</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="empty">해당하는 회원이 없습니다.</p>'}</div>`;
  $('#y').onchange = e => { S.year = Number(e.target.value); draw(); }; $('#f').onchange = e => { S.due = e.target.value; draw(); };
  $('#csv').onclick = () => csv(`연회비_${S.year}`, ['이름', '소속', '상태', '금액', '납부일', '방법', '메모'], list.map(m => { const d = due(m) || {}; return [m.name, m.affiliation, d.status || '미납', d.amount, d.paid_on, d.method, d.note]; }));
  $$('[data-e]').forEach(b => b.onclick = () => {
    const m = by(b.dataset.e), d = due(m), v = d || { status: '납부', amount: DUES, paid_on: today(), method: '계좌이체' };
    open_(`<h2>${esc(m.name)} · ${S.year}년 연회비</h2>${payForm(v, ['납부', '면제'], !!d)}`, f => run(sb.from('dues').upsert({ member_id: m.id, year: S.year, ...payRow(f) }, { onConflict: 'member_id,year' }), '저장했습니다.'));
    $('#del') && ($('#del').onclick = async () => { if (await run(sb.from('dues').delete().eq('id', d.id), '미납으로 되돌렸습니다.')) { dlg.close(); refresh(); } });
  });
}
const payForm = (v, sts, del, extra = '') => `<form>${extra}<div class="two"><label>상태<select name="status">${opts(sts, v.status)}</select></label><label>금액(원)<input name="amount" type="number" min="0" step="1000" value="${esc(v.amount)}" required></label><label>납부일<input name="paid_on" type="date" value="${esc(v.paid_on)}"></label><label>방법<select name="method">${opts(METHODS, v.method, '선택 안 함')}</select></label></div><label>메모<input name="note" value="${esc(v.note)}"></label><div class="foot">${del ? '<button type="button" class="btn bad left" id="del">기록 지우기</button>' : ''}<button type="button" class="btn light" data-x>취소</button><button class="btn">저장</button></div></form>`;
const payRow = f => { const p = f.status.value === '납부'; return { status: f.status.value, amount: f.status.value === '면제' ? 0 : Number(f.amount.value), paid_on: p ? f.paid_on.value || null : null, method: p ? f.method.value || null : null, note: val(f, 'note') }; };

/* ---------- 학술대회 ---------- */
function events(el) {
  const ev = S.events.find(e => e.id === S.ev) || S.events[0]; S.ev = ev?.id;
  const rs = S.regs.filter(r => r.event_id === S.ev), paid = rs.filter(r => r.status === '납부');
  el.innerHTML = `<div class="head"><div><h1>학술대회</h1><p class="sum">행사별 참가자와 참가비를 관리합니다.</p></div><button class="btn" id="new">학술대회 등록</button></div><div class="cols"><div class="pick">${S.events.map(e => `<button data-v="${e.id}" aria-pressed="${e.id === S.ev}">${esc(e.title)}<small>${esc(e.held_on)}</small></button>`).join('')}</div>
  <section>${ev ? `<div class="head"><div><h2>${esc(ev.title)}</h2><p class="sum">${[ev.held_on, ev.place, '참가비 ' + won(ev.fee)].filter(Boolean).map(esc).join(' · ')}<br>참가 ${rs.length}명, 납부 ${paid.length}명 · 합계 ${won(paid.reduce((a, r) => a + r.fee, 0))}</p></div><div class="acts"><button class="btn light" id="ed">행사 수정</button><button class="btn light" id="csv">엑셀용 파일 받기</button><button class="btn" id="reg">참가자 추가</button></div></div>
  <div class="scroll">${rs.length ? `<table><thead><tr><th>이름</th><th>소속</th><th>회원</th><th>상태</th><th class="n">참가비</th><th>납부일</th><th></th></tr></thead><tbody>${rs.map(r => `<tr><td class="nb">${esc(r.name)}</td><td>${esc(r.affiliation)}</td><td class="nb">${esc(by(r.member_id)?.category || '비회원')}</td><td><span class="st ${r.status === '납부' ? 'ok' : r.status === '면제' ? 'mid' : 'bad'}">${esc(r.status)}</span></td><td class="n">${won(r.fee)}</td><td class="nb">${esc(r.paid_on)}</td><td><button class="btn light small" data-r="${r.id}">수정</button></td></tr>`).join('')}</tbody></table>` : '<p class="empty">아직 등록한 참가자가 없습니다.</p>'}</div>` : '<p class="empty">등록한 학술대회가 없습니다.</p>'}</section></div>`;
  $$('[data-v]').forEach(b => b.onclick = () => { S.ev = b.dataset.v; draw(); });
  const edit = e => open_(`<h2>${e ? '학술대회 수정' : '학술대회 등록'}</h2><form><label>이름<input name="title" required value="${esc(e?.title)}"></label><div class="two"><label>날짜<input name="held_on" type="date" value="${esc(e?.held_on)}"></label><label>참가비(원)<input name="fee" type="number" min="0" step="1000" value="${esc(e?.fee ?? 30000)}" required></label></div><label>장소<input name="place" value="${esc(e?.place)}"></label><div class="foot"><button type="button" class="btn light" data-x>취소</button><button class="btn">저장</button></div></form>`, f => { const row = { title: val(f, 'title'), held_on: f.held_on.value || null, fee: Number(f.fee.value), place: val(f, 'place') }; return run(e ? sb.from('events').update(row).eq('id', e.id) : sb.from('events').insert(row), '저장했습니다.'); });
  $('#new').onclick = () => edit(); if (!ev) return; $('#ed').onclick = () => edit(ev);
  $('#csv').onclick = () => csv(`참가자_${ev.title}`, ['이름', '소속', '이메일', '회원 구분', '상태', '참가비', '납부일', '방법', '메모'], rs.map(r => [r.name, r.affiliation, r.email, by(r.member_id)?.category || '비회원', r.status, r.fee, r.paid_on, r.method, r.note]));
  $('#reg').onclick = () => {
    const free = S.members.filter(m => m.status === '활동' && !rs.some(r => r.member_id === m.id));
    open_(`<h2>참가자 추가</h2>${payForm({ status: ev.fee ? '미납' : '면제', amount: ev.fee }, ['미납', '납부', '면제'], false, `<label>회원<select name="mid"><option value="">비회원 (직접 입력)</option>${free.map(m => `<option value="${m.id}">${esc(m.name)} · ${esc(m.affiliation)}</option>`).join('')}</select></label><div class="two"><label>이름<input name="name" required></label><label>소속<input name="aff"></label></div><label>이메일<input name="email" type="email"></label>`)}`, f => run(sb.from('registrations').insert({ event_id: ev.id, member_id: f.mid.value || null, name: val(f, 'name'), affiliation: val(f, 'aff'), email: val(f, 'email'), ...regRow(f) }), '참가자를 추가했습니다.'));
    const f = $('form', dlg); f.mid.onchange = () => { const m = by(f.mid.value); f.elements.name.value = m?.name || ''; f.aff.value = m?.affiliation || ''; f.email.value = m?.email || ''; const y = Number((ev.held_on || today()).slice(0, 4)); if (m && m.category === '정회원' && due(m, y)) f.status.value = '면제'; else f.status.value = ev.fee ? '미납' : '면제'; };
  };
  $$('[data-r]').forEach(b => b.onclick = () => { const r = S.regs.find(x => x.id === b.dataset.r); open_(`<h2>${esc(r.name)} · 참가비</h2>${payForm({ ...r, amount: r.fee }, ['미납', '납부', '면제'], true)}`, f => run(sb.from('registrations').update(regRow(f)).eq('id', r.id), '저장했습니다.')); $('#del').onclick = async () => { if (await run(sb.from('registrations').delete().eq('id', r.id), '참가 기록을 지웠습니다.')) { dlg.close(); refresh(); } }; });
}
const regRow = f => { const { amount, ...r } = payRow(f); return { ...r, fee: amount }; };

/* ---------- 단체 메일 ---------- */
function audience(to) {
  const a = S.members.filter(m => m.status === '활동'); let l = a;
  if (CATS.includes(to)) l = a.filter(m => m.category === to);
  else if (to === `${thisYear}년 연회비 미납`) l = a.filter(m => m.category === '정회원' && !due(m, thisYear));
  const seen = new Set(), out = []; let no = 0;
  l.forEach(m => { if (!m.email || !m.mail_ok) { no++; return; } if (!seen.has(m.email)) { seen.add(m.email); out.push(m.email); } });
  return { mails: out, no };
}
function mail(el) {
  const tos = ['활동 회원 전체', ...CATS, `${thisYear}년 연회비 미납`], a = audience(S.mail.to);
  el.innerHTML = `<div class="head"><div><h1>단체 메일</h1><p class="sum">받는 사람과 내용을 준비해 학회 Gmail에서 보냅니다.</p></div></div><div class="stack">
  <label>받는 사람<select id="to">${opts(tos, S.mail.to)}</select></label><p class="note">메일 주소 ${a.mails.length}개${a.no ? ` · 주소가 없거나 수신을 원하지 않는 회원 ${a.no}명 제외` : ''}</p>
  <label>제목<input id="sj" value="${esc(S.mail.subject)}"></label><label>본문<textarea id="bd" rows="12">${esc(S.mail.body)}</textarea></label>
  <div class="acts"><button class="btn" id="c1">받는 사람 주소 복사</button><button class="btn light" id="c2">제목 복사</button><button class="btn light" id="c3">본문 복사</button><a class="btn light" id="gm" href="https://mail.google.com/mail/?authuser=kama.artmed@gmail.com" target="_blank" rel="noopener noreferrer">학회 Gmail 열기</a></div>
  <p class="note">주소는 Gmail의 ‘숨은참조’ 칸에 붙여 넣어 주세요. ‘받는사람’ 칸에 넣으면 회원들의 주소가 서로에게 보입니다.</p><div><button class="btn light" id="log">보낸 기록 남기기</button></div></div>
  <div class="block" id="sent"><h2>보낸 기록</h2>${S.mails.length ? `<div class="scroll"><table><thead><tr><th>날짜</th><th>제목</th><th>받는 사람</th><th class="n">주소 수</th><th>기록한 사람</th></tr></thead><tbody>${S.mails.map(m => `<tr><td class="nb">${esc(new Date(m.created_at).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }))}</td><td>${esc(m.subject)}</td><td>${esc(m.audience)}</td><td class="n">${m.recipient_count}</td><td class="brk">${esc(m.created_by)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">아직 기록이 없습니다.</p>'}</div>`;
  $('#sj').oninput = e => S.mail.subject = e.target.value; $('#bd').oninput = e => S.mail.body = e.target.value; $('#to').onchange = e => { S.mail.to = e.target.value; draw(); };
  $('#c1').onclick = () => a.mails.length ? copy(a.mails.join(', '), `주소 ${a.mails.length}개를 복사했습니다.`) : toast('받을 회원이 없습니다.', true);
  $('#c2').onclick = () => copy(S.mail.subject, '제목을 복사했습니다.'); $('#c3').onclick = () => copy(S.mail.body, '본문을 복사했습니다.');
  $('#log').onclick = async () => { if (!S.mail.subject.trim()) return toast('제목을 먼저 적어 주세요.', true); if (await run(sb.from('mails').insert({ subject: S.mail.subject.trim(), body: S.mail.body, audience: S.mail.to, recipient_count: a.mails.length, created_by: S.user }), '기록했습니다.')) { S.mail.subject = S.mail.body = ''; refresh(); } };
}

/* ---------- 설정 ---------- */
function setting(el) {
  el.innerHTML = `<div class="head"><h1>설정</h1></div><section class="block"><h2>내 비밀번호 바꾸기</h2><p class="note">${esc(S.user)}</p><form class="stack" id="pw"><label>새 비밀번호 (10자 이상)<input name="a" type="password" minlength="10" maxlength="72" autocomplete="new-password" required></label><label>비밀번호 확인<input name="b" type="password" autocomplete="new-password" required></label><div><button class="btn">바꾸기</button></div></form></section>
  <section class="block"><h2>관리자</h2><p class="note">비밀번호를 잊은 관리자에게 설정 코드를 만들어 줄 수 있습니다. 코드는 24시간 동안 한 번만 쓸 수 있습니다.</p><div class="scroll"><table><tbody>${S.admins.map(a => `<tr><td>${esc(a.email)}</td><td><span class="st ${a.user_id ? 'ok' : 'bad'}">${a.user_id ? '사용 중' : '비밀번호 설정 전'}</span></td><td class="n"><button class="btn light small" data-c="${esc(a.email)}">설정 코드 만들기</button></td></tr>`).join('')}</tbody></table></div></section>`;
  $('#pw').onsubmit = async e => { e.preventDefault(); const f = e.target; if (f.a.value !== f.b.value) return toast('비밀번호가 서로 다릅니다.', true); const { error } = await sb.auth.updateUser({ password: f.a.value }); if (error) return toast('비밀번호를 바꾸지 못했습니다. 로그아웃한 뒤 다시 로그인해 해 보세요.', true); f.reset(); toast('비밀번호를 바꿨습니다.'); };
  $$('[data-c]').forEach(b => b.onclick = async () => { const c = await run(sb.rpc('issue_setup_code', { p_email: b.dataset.c })); if (c) open_(`<h2>설정 코드</h2><p class="code">${esc(c.match(/.{1,5}/g).join('-'))}</p><p>${esc(b.dataset.c)} 계정에서 로그인 화면의 ‘처음이거나 비밀번호를 잊으셨나요?’를 누르고 입력합니다. 이 창을 닫으면 다시 볼 수 없습니다.</p><div class="foot"><button class="btn" data-x>닫기</button></div>`); });
}

/* ---------- 내려받기 ---------- */
function csv(name, head, body) {
  const c = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [head, ...body].map(r => r.map(c).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `${today().replace(/-/g, '').slice(2)}_${name.replace(/[^\w가-힣 ._-]/g, '')}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
start();
