import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, setDoc, doc, getDocs, deleteDoc, updateDoc, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, SERVICE_KEY } from "./firebase-config.js";

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const BASE = "https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/";
const pad = (n) => String(n).padStart(2, "0");
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const midnight = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

let user = null, notes = [], cur = new Date(), pending = null, editing = null, mode = "login", filterKw = "";
const cache = {};

/* ---------- 특일 API ---------- */
async function callApi(op, year) {
  const res = await fetch(`${BASE}${op}?serviceKey=${encodeURIComponent(SERVICE_KEY)}&solYear=${year}&numOfRows=100&_type=json`);
  if (!res.ok) throw new Error(`API 응답 오류 (${res.status})`);
  const it = (await res.json())?.response?.body?.items?.item;
  return !it ? [] : Array.isArray(it) ? it : [it];
}
async function loadYear(y) {
  if (cache[y]) return cache[y];
  const [a, b] = await Promise.all([callApi("getRestDeInfo", y), callApi("getAnniversaryInfo", y)]);
  const seen = new Set();
  return (cache[y] = [...a, ...b].map((i) => {
    const s = String(i.locdate);
    return { date: `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`, name: i.dateName, holiday: i.isHoliday === "Y" };
  }).filter((i) => !seen.has(i.date + i.name) && seen.add(i.date + i.name)).sort((a, b) => a.date.localeCompare(b.date)));
}
const specialsOn = (s) => (cache[s.slice(0, 4)] || []).filter((i) => i.date === s);

/* ---------- D-day ---------- */
function ddayOf(n) {
  const t = midnight(new Date()); let target = midnight(n.date);
  if (n.repeat) { target.setFullYear(t.getFullYear()); if (target < t) target.setFullYear(t.getFullYear() + 1); }
  return Math.round((target - t) / 86400000);
}
const ddLabel = (d) => (d === 0 ? "D-DAY" : d > 0 ? `D-${d}` : `D+${-d}`);

/* ---------- 달력 ---------- */
async function renderCal() {
  const y = cur.getFullYear(), m = cur.getMonth() + 1;
  $("calTitle").textContent = `${y}년 ${m}월`;
  try { await loadYear(y); $("calMsg").textContent = ""; } catch (e) { $("calMsg").textContent = "공공데이터 API 오류: " + e.message; }
  const first = new Date(y, m - 1, 1).getDay(), last = new Date(y, m, 0).getDate(), today = ymd(...[new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate()]);
  let html = "<div class='cell empty'></div>".repeat(first);
  for (let d = 1; d <= last; d++) {
    const s = ymd(y, m, d), sp = specialsOn(s), ns = notesOn(s), hol = sp.some((i) => i.holiday) || new Date(y, m - 1, d).getDay() === 0;
    html += `<div class="cell ${hol ? "hol" : ""} ${s === today ? "today" : ""}" data-d="${s}"><b>${d}</b>` +
      sp.slice(0, 2).map((i) => `<span class="tag ${i.holiday ? "h" : ""}">${esc(i.name)}</span>`).join("") +
      ns.slice(0, 2).map((n) => `<span class="tag n">📝 ${esc(n.keyword)}</span>`).join("") + "</div>";
  }
  $("calGrid").innerHTML = html;
  renderStrip();
}
const notesOn = (s) => notes.filter((n) => n.date === s || (n.repeat && n.date.slice(5) === s.slice(5)));
$("calGrid").onclick = (e) => { const c = e.target.closest(".cell[data-d]"); if (c) openDay(c.dataset.d); };
$("prev").onclick = () => { cur = new Date(cur.getFullYear(), cur.getMonth() - 1, 1); renderCal(); };
$("next").onclick = () => { cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1); renderCal(); };
$("todayBtn").onclick = () => { cur = new Date(); renderCal(); };

async function renderStrip() {
  try {
    const y = new Date().getFullYear(), t = ymd(y, new Date().getMonth() + 1, new Date().getDate());
    const list = [...await loadYear(y), ...await loadYear(y + 1)].filter((i) => i.holiday && i.date >= t);
    const uniq = []; list.forEach((i) => !uniq.some((u) => u.name === i.name && u.date === i.date) && uniq.push(i));
    $("holidayStrip").innerHTML = uniq.slice(0, 3).map((i) => `<div class="big"><div><small>다음 휴일</small><b>${esc(i.name)}</b><small>${i.date}</small></div><div class="num">${ddLabel(ddayOf({ date: i.date }))}</div></div>`).join("");
  } catch { $("holidayStrip").innerHTML = ""; }
}

/* ---------- 날짜 패널 / 노트 작성 ---------- */
function openDay(s) {
  const [y, m, d] = s.split("-");
  $("dmTitle").textContent = `${y}년 ${+m}월 ${+d}일`;
  const sp = specialsOn(s);
  $("dmSpecial").innerHTML = sp.length ? sp.map((i) => `<span class="tag ${i.holiday ? "h" : ""}" style="font-size:.9rem;margin-right:4px">🎉 ${esc(i.name)}</span>`).join("") : "<small>등록된 공식 특일이 없어요.</small>";
  const ns = notesOn(s);
  $("dmNotes").innerHTML = ns.map((n) => `<div class="item"><span>📝 <b>${esc(n.keyword)}</b> ${esc(n.title)}</span><button data-edit="${n.id}">수정</button></div>`).join("");
  resetForm(s, sp[0]?.name);
  $("dayModal").hidden = false;
}
function resetForm(s, name) {
  editing = null; $("noteForm").reset(); $("nDate").value = s; $("nTitle").value = name || "";
  $("formTitle").textContent = "새 노트"; 
}
$("dmNotes").onclick = (e) => {
  const n = notes.find((x) => x.id === e.target.dataset.edit); if (!n) return;
  editing = n.id; $("formTitle").textContent = "노트 수정";
  $("nDate").value = n.date; $("nTitle").value = n.title; $("nKeyword").value = n.keyword; $("nRepeat").checked = !!n.repeat; $("nBody").value = n.body || "";
};
$("noteForm").onsubmit = (e) => {
  e.preventDefault();
  const data = { date: $("nDate").value, title: $("nTitle").value.trim(), keyword: $("nKeyword").value.trim(), repeat: $("nRepeat").checked, body: $("nBody").value.trim() };
  const id = editing;
  const run = async () => {
    try {
      if (id) await updateDoc(doc(db, "notes", id), data);
      else await addDoc(collection(db, "notes"), { ...data, uid: user.uid, createdAt: serverTimestamp() });
      await loadNotes(); $("dayModal").hidden = true; renderAll();
    } catch (err) { alert("저장 실패: " + err.message); }
  };
  if (!user) { pending = run; $("loginModal").hidden = false; } else run();
};
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => ($(b.dataset.close).hidden = true)));

/* ---------- 내 기념일 노트 페이지 ---------- */
async function loadNotes() {
  if (!user) { notes = []; return; }
  const snap = await getDocs(query(collection(db, "notes"), where("uid", "==", user.uid)));
  notes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
function renderNotes() {
  const k = $("noteSearch").value.trim().toLowerCase();
  const withDd = notes.map((n) => ({ ...n, dd: ddayOf(n) }));
  const upcoming = withDd.filter((n) => n.dd >= 0).sort((a, b) => a.dd - b.dd)[0];
  $("hero").innerHTML = upcoming ? `<div class="big"><div><small>가장 가까운 기념일</small><b>${esc(upcoming.title)}</b><small>#${esc(upcoming.keyword)}</small></div><div class="num">${ddLabel(upcoming.dd)}</div></div>` : "";
  const kws = [...new Set(notes.map((n) => n.keyword))];
  $("chips").innerHTML = ["전체", ...kws].map((c) => `<button class="${(c === "전체" ? "" : c) === filterKw ? "on" : ""}" data-k="${c === "전체" ? "" : esc(c)}">${c === "전체" ? "전체" : "#" + esc(c)}</button>`).join("");
  const list = withDd.filter((n) => (!filterKw || n.keyword === filterKw) && (!k || (n.keyword + n.title + (n.body || "")).toLowerCase().includes(k)))
    .sort((a, b) => (a.dd < 0) - (b.dd < 0) || Math.abs(a.dd) - Math.abs(b.dd));
  $("noteGrid").innerHTML = list.length ? list.map((n) => `<div class="card ${n.dd >= 0 && n.dd <= 7 ? "hot" : ""} ${n.dd < 0 ? "past" : ""}">
    <span class="kw">#${esc(n.keyword)}</span><div class="dd">${ddLabel(n.dd)}</div><b>${esc(n.title)}</b><small>${n.date}${n.repeat ? " · 매년 반복" : ""}</small>
    ${n.body ? `<p>${esc(n.body)}</p>` : ""}<div class="acts"><button data-e="${n.id}">수정</button><button data-x="${n.id}" class="ghost">삭제</button></div></div>`).join("")
    : "<div class='empty'>조건에 맞는 노트가 없어요. 달력에서 날짜를 눌러 만들어 보세요!</div>";
}
$("noteSearch").oninput = renderNotes;
$("chips").onclick = (e) => { if (e.target.dataset.k !== undefined) { filterKw = e.target.dataset.k; renderNotes(); } };
$("noteGrid").onclick = async (e) => {
  if (e.target.dataset.e) { const n = notes.find((x) => x.id === e.target.dataset.e); openDay(n.date); $("dmNotes").querySelector(`[data-edit="${n.id}"]`)?.click(); }
  if (e.target.dataset.x && confirm("삭제할까요?")) { await deleteDoc(doc(db, "notes", e.target.dataset.x)); await loadNotes(); renderAll(); }
};

/* ---------- 페이지 전환 ---------- */
function show(v) {
  $("calView").hidden = v !== "cal"; $("notesView").hidden = v !== "notes";
  $("navCal").classList.toggle("on", v === "cal"); $("navNotes").classList.toggle("on", v === "notes");
  renderAll();
}
const renderAll = () => { renderCal(); renderNotes(); };
$("navCal").onclick = () => show("cal");
$("navNotes").onclick = () => { if (user) show("notes"); else { pending = async () => show("notes"); $("loginModal").hidden = false; } };

/* ---------- 인증 ---------- */
const setMode = (m) => {
  mode = m; $("tabLogin").classList.toggle("on", m === "login"); $("tabSignup").classList.toggle("on", m === "signup");
  $("name").hidden = m === "login"; $("name").required = m === "signup"; $("authSubmit").textContent = m === "login" ? "로그인" : "회원가입"; $("authMsg").textContent = "";
};
$("tabLogin").onclick = () => setMode("login"); $("tabSignup").onclick = () => setMode("signup");
const errKo = (e) => ({ "auth/email-already-in-use": "이미 가입된 이메일입니다.", "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.", "auth/weak-password": "비밀번호는 6자 이상이어야 합니다.", "auth/invalid-email": "이메일 형식이 올바르지 않습니다." }[e.code] || e.message);
$("authForm").onsubmit = async (e) => {
  e.preventDefault();
  const email = $("email").value.trim(), pw = $("pw").value, name = $("name").value.trim();
  try {
    if (mode === "signup") {
      const c = await createUserWithEmailAndPassword(auth, email, pw);
      await updateProfile(c.user, { displayName: name });
      await setDoc(doc(db, "users", c.user.uid), { email, name, createdAt: serverTimestamp() });
      $("userName").textContent = `${name} 님`;
    } else await signInWithEmailAndPassword(auth, email, pw);
  } catch (err) { $("authMsg").textContent = errKo(err); }
};
$("logoutBtn").onclick = async () => { await signOut(auth); show("cal"); };

onAuthStateChanged(auth, async (u) => {
  user = u; $("userBox").hidden = !u;
  if (u) {
    $("userName").textContent = `${u.displayName || u.email} 님`;
    await loadNotes(); $("loginModal").hidden = true; $("authForm").reset();
    if (pending) { const p = pending; pending = null; await p(); }
  } else notes = [];
  renderAll();
});

renderAll();
