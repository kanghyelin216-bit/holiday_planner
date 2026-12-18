import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, setDoc, doc, getDocs, deleteDoc, updateDoc, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, SERVICE_KEY } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const BASE = "https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/";
const pad = (n) => String(n).padStart(2, "0");
const fmt = (d) => `${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6)}`;
const todayStr = () => { const t = new Date(); return `${t.getFullYear()}${pad(t.getMonth()+1)}${pad(t.getDate())}`; };

let mode = "login", user = null, notes = [];
const yearCache = {};

/* ---------- 인증 ---------- */
const setMode = (m) => {
  mode = m;
  $("tabLogin").classList.toggle("on", m === "login");
  $("tabSignup").classList.toggle("on", m === "signup");
  $("name").hidden = m === "login"; $("name").required = m === "signup";
  $("authSubmit").textContent = m === "login" ? "로그인" : "회원가입";
  $("authMsg").textContent = "";
};
$("tabLogin").onclick = () => setMode("login");
$("tabSignup").onclick = () => setMode("signup");

const errKo = (e) => ({
  "auth/email-already-in-use": "이미 가입된 이메일입니다.",
  "auth/invalid-credential": "이메일 또는 비밀번호가 올바르지 않습니다.",
  "auth/weak-password": "비밀번호는 6자 이상이어야 합니다.",
  "auth/invalid-email": "이메일 형식이 올바르지 않습니다.",
}[e.code] || e.message);

$("authForm").onsubmit = async (e) => {
  e.preventDefault();
  const email = $("email").value.trim(), pw = $("pw").value, name = $("name").value.trim();
  try {
    if (mode === "signup") {
      const cred = await createUserWithEmailAndPassword(auth, email, pw);
      await updateProfile(cred.user, { displayName: name });
      await setDoc(doc(db, "users", cred.user.uid), { email, name, createdAt: serverTimestamp() });
      $("userName").textContent = `${name} 님`;
    } else {
      await signInWithEmailAndPassword(auth, email, pw);
    }
  } catch (err) { $("authMsg").textContent = errKo(err); }
};
$("logoutBtn").onclick = () => signOut(auth);

onAuthStateChanged(auth, (u) => {
  user = u;
  $("authView").hidden = !!u; $("appView").hidden = !u; $("userBox").hidden = !u;
  if (u) { $("userName").textContent = `${u.displayName || u.email} 님`; init(); }
});

/* ---------- 특일 API ---------- */
async function callApi(op, year) {
  const url = `${BASE}${op}?serviceKey=${encodeURIComponent(SERVICE_KEY)}&solYear=${year}&numOfRows=100&_type=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API 응답 오류 (${res.status})`);
  const json = await res.json();
  const items = json?.response?.body?.items?.item;
  return !items ? [] : Array.isArray(items) ? items : [items];
}
async function loadYear(year) {
  if (yearCache[year]) return yearCache[year];
  const [rest, anni] = await Promise.all([callApi("getRestDeInfo", year), callApi("getAnniversaryInfo", year)]);
  const all = [...rest, ...anni].map((i) => ({ date: String(i.locdate), name: i.dateName, holiday: i.isHoliday === "Y", kind: i.dateKind }));
  const seen = new Set();
  return (yearCache[year] = all.filter((i) => !seen.has(i.date + i.name) && seen.add(i.date + i.name)).sort((a, b) => a.date.localeCompare(b.date)));
}

/* ---------- 화면 ---------- */
function init() {
  const now = new Date();
  if (!$("year").options.length) {
    for (let y = now.getFullYear() - 1; y <= now.getFullYear() + 2; y++) $("year").add(new Option(`${y}년`, y));
    for (let m = 1; m <= 12; m++) $("month").add(new Option(`${m}월`, m));
    $("year").value = now.getFullYear(); $("month").value = now.getMonth() + 1;
    $("noteDate").value = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
    $("todayDate").textContent = now.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" });
    $("year").onchange = $("month").onchange = renderMonth;
  }
  renderToday(); renderDday(); renderMonth(); loadNotes();
}

async function renderToday() {
  try {
    const t = todayStr(), list = (await loadYear(t.slice(0, 4))).filter((i) => i.date === t);
    $("todayInfo").textContent = list.length ? "🎉 " + list.map((i) => i.name).join(", ") : "오늘은 등록된 공식 특일이 없어요. 나만의 기념일을 남겨보세요!";
  } catch (e) { $("todayInfo").textContent = "특일 정보를 불러오지 못했습니다: " + e.message; }
}

async function renderDday() {
  const ul = $("ddayList"); ul.innerHTML = "";
  try {
    const y = new Date().getFullYear(), t = todayStr();
    const all = [...(await loadYear(y)), ...(await loadYear(y + 1))].filter((i) => i.holiday && i.date >= t).slice(0, 5);
    const base = new Date(); base.setHours(0, 0, 0, 0);
    all.forEach((i) => {
      const diff = Math.round((new Date(fmt(i.date)) - base) / 86400000);
      const li = document.createElement("li");
      li.innerHTML = `<div class="info"><span class="badge hol">휴일</span>${i.name}<small>${fmt(i.date)}</small></div><div class="dd">${diff === 0 ? "D-Day" : "D-" + diff}</div>`;
      ul.append(li);
    });
    if (!all.length) ul.innerHTML = "<li>예정된 휴일이 없습니다.</li>";
  } catch (e) { ul.innerHTML = `<li>불러오기 실패: ${e.message}</li>`; }
}

function drawDays(items) {
  const ul = $("dayList"); ul.innerHTML = "";
  if (!items.length) { $("listMsg").textContent = "결과가 없습니다."; return; }
  $("listMsg").textContent = "";
  items.forEach((i) => {
    const li = document.createElement("li");
    li.innerHTML = `<div class="info"><span class="badge ${i.holiday ? "hol" : ""}">${i.holiday ? "휴일" : i.kind || "기념일"}</span>${i.name}<small>${fmt(i.date)}</small></div>`;
    const b = document.createElement("button"); b.className = "sub"; b.textContent = "노트 쓰기";
    b.onclick = () => { $("noteDate").value = fmt(i.date); $("noteTitle").value = i.name; $("noteBody").focus(); $("noteForm").scrollIntoView({ behavior: "smooth" }); };
    li.append(b); ul.append(li);
  });
}

async function renderMonth() {
  $("listMsg").textContent = "불러오는 중…";
  try {
    const y = $("year").value, m = pad($("month").value);
    drawDays((await loadYear(y)).filter((i) => i.date.startsWith(y + m)));
  } catch (e) { $("dayList").innerHTML = ""; $("listMsg").textContent = "API 오류: " + e.message; }
}
$("searchBtn").onclick = async () => {
  const k = $("keyword").value.trim();
  if (!k) return renderMonth();
  try { drawDays((await loadYear($("year").value)).filter((i) => i.name.includes(k))); }
  catch (e) { $("listMsg").textContent = "API 오류: " + e.message; }
};
$("keyword").onkeydown = (e) => e.key === "Enter" && $("searchBtn").click();

/* ---------- 나의 기념일 노트 (Firestore) ---------- */
async function loadNotes() {
  const snap = await getDocs(query(collection(db, "notes"), where("uid", "==", user.uid)));
  notes = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.date.localeCompare(a.date));
  drawNotes();
}
function drawNotes() {
  const k = $("noteSearch").value.trim().toLowerCase(), ul = $("noteList"); ul.innerHTML = "";
  const list = notes.filter((n) => !k || (n.title + n.body).toLowerCase().includes(k));
  if (!list.length) { ul.innerHTML = "<li>저장된 노트가 없습니다.</li>"; return; }
  list.forEach((n) => {
    const li = document.createElement("li");
    const info = document.createElement("div"); info.className = "info";
    info.innerHTML = `<span class="badge">${n.date}</span>`; info.append(document.createTextNode(n.title));
    const sm = document.createElement("small"); sm.textContent = n.body; info.append(sm);
    const btns = document.createElement("div"); btns.className = "btns";
    const e = document.createElement("button"); e.className = "sub"; e.textContent = "수정";
    e.onclick = () => { $("noteId").value = n.id; $("noteDate").value = n.date; $("noteTitle").value = n.title; $("noteBody").value = n.body; $("noteSubmit").textContent = "수정 저장"; $("noteCancel").hidden = false; $("noteForm").scrollIntoView({ behavior: "smooth" }); };
    const d = document.createElement("button"); d.className = "del"; d.textContent = "삭제";
    d.onclick = async () => { if (confirm("삭제할까요?")) { await deleteDoc(doc(db, "notes", n.id)); loadNotes(); } };
    btns.append(e, d); li.append(info, btns); ul.append(li);
  });
}
const resetForm = () => { $("noteForm").reset(); $("noteId").value = ""; $("noteSubmit").textContent = "노트 저장"; $("noteCancel").hidden = true; };
$("noteCancel").onclick = resetForm;
$("noteSearch").oninput = drawNotes;
$("noteForm").onsubmit = async (e) => {
  e.preventDefault();
  const data = { date: $("noteDate").value, title: $("noteTitle").value.trim(), body: $("noteBody").value.trim() };
  try {
    if ($("noteId").value) await updateDoc(doc(db, "notes", $("noteId").value), data);
    else await addDoc(collection(db, "notes"), { ...data, uid: user.uid, createdAt: serverTimestamp() });
    resetForm(); loadNotes();
  } catch (err) { alert("저장 실패: " + err.message); }
};
// "오늘은 무슨 날~" 빠른 저장
$("quickForm").onsubmit = async (e) => {
  e.preventDefault();
  const t = todayStr(), text = $("quickText").value.trim();
  try {
    await addDoc(collection(db, "notes"), { uid: user.uid, date: fmt(t), title: text, body: "오늘은 " + text, createdAt: serverTimestamp() });
    $("quickText").value = ""; loadNotes();
  } catch (err) { alert("저장 실패: " + err.message); }
};
