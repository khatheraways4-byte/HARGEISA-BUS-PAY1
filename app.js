const $ = (s) => document.querySelector(s);
const DATA_KEY = "hbp_v1_data";
const PIN_KEY = "hbp_v1_admin_pin";
let adminOpen = false;

function readData() {
  try {
    const value = JSON.parse(localStorage.getItem(DATA_KEY));
    if (value && Array.isArray(value.drivers)) return value;
  } catch (err) { console.warn("Xogta lama akhrin karin", err); }
  return { drivers: [] };
}
function saveData(data) {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    alert("Kaydinta xogtu way fashilantay. Hubi booska telefoonka.");
    return false;
  }
}
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}
function go(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
  if (id === "admin") showAdminGate();
  if (id === "passenger") renderBuses();
  if (id === "admin" && adminOpen) renderAdmin();
  window.scrollTo(0, 0);
}
document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));

$("#driverForm").addEventListener("submit", e => {
  e.preventDefault();
  const form = new FormData(e.target);
  const data = readData();
  const busNumber = String(form.get("busNumber")).trim();
  const duplicate = data.drivers.some(d => d.busNumber.toLowerCase() === busNumber.toLowerCase() && d.status !== "rejected");
  if (duplicate) {
    $("#driverResult").textContent = "Aqoonsigan baska hore ayaa loo diiwaangeliyey. La xiriir maamulka.";
    return;
  }
  const record = {
    id: "HBP-" + Date.now().toString(36).toUpperCase(),
    name: String(form.get("name")).trim(),
    phone: String(form.get("phone")).trim(),
    busType: String(form.get("busType")).trim(),
    busNumber,
    reference: String(form.get("reference")).trim(),
    annualFee: 15,
    currency: "USD",
    paymentStatus: "unverified",
    status: "pending",
    created: new Date().toISOString()
  };
  data.drivers.push(record);
  if (!saveData(data)) return;
  e.target.reset();
  $("#driverResult").innerHTML = `<div class="item"><strong>Codsiga waa la kaydiyey.</strong><p>Aqoonsiga codsiga: ${esc(record.id)}</p><p>Lacagta sannadlaha ah: $15 USD. ZAAD: 638211827.</p><p>Tixraaca lacag-bixinta wali lama xaqiijin; maamulka ayaa gacanta ku hubinaya.</p></div>`;
});

function showAdminGate() {
  adminOpen = false;
  $("#adminPanel").classList.add("hidden");
  $("#adminSetup").classList.add("hidden");
  $("#loginForm").classList.add("hidden");
  $("#loginError").textContent = "";
  if (!localStorage.getItem(PIN_KEY)) $("#adminSetup").classList.remove("hidden");
  else $("#loginForm").classList.remove("hidden");
}
$("#setupForm").addEventListener("submit", e => {
  e.preventDefault();
  const pin = String(new FormData(e.target).get("pin"));
  if (!/^[0-9]{6,}$/.test(pin)) {
    alert("PIN-ku waa inuu ahaadaa ugu yaraan 6 lambar.");
    return;
  }
  localStorage.setItem(PIN_KEY, pin);
  e.target.reset();
  $("#adminSetup").classList.add("hidden");
  $("#loginForm").classList.remove("hidden");
});
$("#loginForm").addEventListener("submit", e => {
  e.preventDefault();
  const pin = String(new FormData(e.target).get("pin"));
  if (pin === localStorage.getItem(PIN_KEY)) {
    adminOpen = true;
    $("#loginForm").classList.add("hidden");
    $("#adminPanel").classList.remove("hidden");
    renderAdmin();
  } else $("#loginError").textContent = "PIN-ku sax ma aha.";
});
$("#logout").addEventListener("click", () => { adminOpen = false; showAdminGate(); });

function renderAdmin() {
  if (!adminOpen) return;
  const data = readData();
  const pending = data.drivers.filter(d => d.status === "pending");
  const approved = data.drivers.filter(d => d.status === "approved");
  const verifiedIncome = approved.filter(d => d.paymentStatus === "verified").length * 15;
  $("#pendingCount").textContent = pending.length;
  $("#approvedCount").textContent = approved.length;
  $("#incomeCount").textContent = "$" + verifiedIncome;
  $("#requests").innerHTML = pending.length ? pending.map(d => `
    <article class="item">
      <strong>${esc(d.name)}</strong>
      <p>Telefoon: ${esc(d.phone)} · Bas: ${esc(d.busType)} · ${esc(d.busNumber)}</p>
      <p>Lacagta sannadlaha ah: $15 · Tixraac: ${esc(d.reference)}</p>
      <span class="tag">Sugaya xaqiijin</span>
      <div class="actions">
        <button class="approve" data-approve="${esc(d.id)}">Ansixi codsiga</button>
        <button class="reject" data-reject="${esc(d.id)}">Diid</button>
      </div>
    </article>`).join("") : '<div class="item">Ma jiraan codsiyo sugaya.</div>';
  $("#requests").querySelectorAll("[data-approve]").forEach(b => b.addEventListener("click", () => {
    const ok = confirm("Ma xaqiijisay lacagta $15 oo ma rabtaa inaad ansixiso darawalkan?");
    if (ok) changeStatus(b.dataset.approve, "approved");
  }));
  $("#requests").querySelectorAll("[data-reject]").forEach(b => b.addEventListener("click", () => {
    if (confirm("Ma hubtaa inaad diidayso codsigan?")) changeStatus(b.dataset.reject, "rejected");
  }));
}
function changeStatus(id, status) {
  const data = readData();
  const driver = data.drivers.find(d => d.id === id);
  if (!driver) return;
  driver.status = status;
  if (status === "approved") driver.paymentStatus = "verified";
  if (!saveData(data)) return;
  renderAdmin();
  renderBuses();
}
function renderBuses() {
  const approved = readData().drivers.filter(d => d.status === "approved");
  $("#busList").innerHTML = approved.length ? approved.map(d => `
    <div class="item"><strong>${esc(d.busType)} · ${esc(d.busNumber)}</strong>
    <p>Darawal: ${esc(d.name)}</p><span class="tag ok">La ansixiyey</span></div>
  `).join("") : '<div class="item">Weli ma jiraan basas la ansixiyey oo qalabkan ku jira.</div>';
}

$("#exportData").addEventListener("click", () => {
  if (!adminOpen) return;
  const blob = new Blob([JSON.stringify(readData(), null, 2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "HARGEISA-BUS-PAY-backup.json";
  a.click();
  URL.revokeObjectURL(url);
});
$("#importData").addEventListener("change", async e => {
  if (!adminOpen) return;
  const file = e.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || !Array.isArray(parsed.drivers)) throw new Error("Qaab xogeed khaldan");
    if (!confirm("Soo celintu waxay beddeli doontaa xogta hadda ku jirta qalabkan. Sii wad?")) return;
    if (saveData(parsed)) { renderAdmin(); renderBuses(); alert("Kaydka waa la soo celiyey."); }
  } catch (err) { alert("Faylka kaydku ma saxna."); }
  e.target.value = "";
});

function updateNetwork() {
  $("#network").textContent = navigator.onLine ? "Internet waa jiraa" : "Offline";
}
window.addEventListener("online", updateNetwork);
window.addEventListener("offline", updateNetwork);
updateNetwork();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(err => console.warn("Offline cache lama diiwaangelin", err));
  });
}