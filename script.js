/* script.js — global Firebase (compat) */

/* ---------- Firebase config (replace with your config if different) ---------- */
const firebaseConfig = {
  apiKey: "AIzaSyBGvHV-ppRkHhgudAWM4YjWkLLUhVgaJsA",
  authDomain: "finance-tracker-ban.firebaseapp.com",
  projectId: "finance-tracker-ban",
  storageBucket: "finance-tracker-ban.firebasestorage.app",
  messagingSenderId: "435180960781",
  appId: "1:435180960781:web:5d41865cff86983882e944",
  measurementId: "G-HB53V11L9V"
};

/* Initialize firebase (compat/global namespace) */
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

/* ---------- DOM refs ---------- */
const screenLogin = document.getElementById('screen-login');
const appMain = document.getElementById('appMain');
const screens = {
  dashboard: document.getElementById('screen-dashboard'),
  transactions: document.getElementById('screen-transactions'),
  budgets: document.getElementById('screen-budgets'),
  yearly: document.getElementById('screen-yearly')
};

const btnLogin = document.getElementById('btnLogin');
const btnRegister = document.getElementById('btnRegister');
const btnLogout = document.getElementById('btnLogout');
const authEmail = document.getElementById('authEmail');
const authPassword = document.getElementById('authPassword');
const authAlert = document.getElementById('authAlert');
const userEmailSpan = document.getElementById('userEmail');

const salaryAmount = document.getElementById('salaryAmount');
const commitmentAmount = document.getElementById('commitmentAmount');
const remainingAmount = document.getElementById('remainingAmount');

const doughnutCanvas = document.getElementById('doughnutChart');
const areaCanvas = document.getElementById('areaChart');
const spentLabel = document.getElementById('spentLabel');

const emojiCards = document.getElementById('emojiCards');
const txTableBody = document.getElementById('txTableBody');
const yearlyGrid = document.getElementById('yearlyGrid');

const addTransactionBtn = document.getElementById('addTransactionBtn');
const transactionModalEl = document.getElementById('transactionModal');
const txModal = new bootstrap.Modal(transactionModalEl);
const saveTransactionBtn = document.getElementById('saveTransactionBtn');

const budgetMonth = document.getElementById('budgetMonth');
const budgetSalary = document.getElementById('budgetSalary');
const budgetCommitment = document.getElementById('budgetCommitment');
const budgetsInputs = document.getElementById('budgetsInputs');
const saveMonthlyBudget = document.getElementById('saveMonthlyBudget');

const navTransactions = document.getElementById('navTransactions');
const navBudgets = document.getElementById('navBudgets');
const navYearly = document.getElementById('navYearly');
const backToDashboardFromTx = document.getElementById('backToDashboardFromTx');
const backToDashboardFromBud = document.getElementById('backToDashboardFromBud');
const backToDashboardFromYearly = document.getElementById('backToDashboardFromYearly');

const prevYearBtn = document.getElementById('prevYear');
const nextYearBtn = document.getElementById('nextYear');
const yearLabel = document.getElementById('yearLabel');

const monthLabel = document.getElementById('monthLabel');
const prevMonthBtn = document.getElementById('prevMonth');
const nextMonthBtn = document.getElementById('nextMonth');

const toastContainer = document.getElementById('toastContainer');

/* categories */
const CATEGORIES = [
  { key: "Food 🍔", positive:false },
  { key: "Transport 🚗", positive:false },
  { key: "Shopping 🛍️", positive:false },
  { key: "Entertainment 🎮", positive:false },
  { key: "Savings 💰", positive:true },
  { key: "Investment 💹", positive:true },
  { key: "Others 🧾", positive:false }
];

/* charts */
let doughnutChart = null;
let areaChart = null;

/* user + month state */
let currentUser = null;
let currentYear = new Date().getFullYear();
let currentMonth = new Date().getMonth()+1;
let currentYearView = new Date().getFullYear();

const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];

/* ---------- helpers ---------- */
function showToast(message, type='dark'){
  const div = document.createElement('div');
  div.className = `toast text-bg-${type} show mb-2`;
  div.innerHTML = `<div class="toast-body">${message}</div>`;
  toastContainer.appendChild(div);
  setTimeout(()=>div.remove(),4000);
}

function showScreen(name){
  screenLogin.classList.add('d-none');
  appMain.classList.remove('d-none');
  Object.values(screens).forEach(s => s.classList.add('d-none'));
  if(name && screens[name]) screens[name].classList.remove('d-none');
}

function updateMonthLabel(){
  monthLabel.textContent = `${monthNames[currentMonth-1]} ${currentYear}`;
}

/* ---------- auth ---------- */
btnRegister.addEventListener('click', async ()=> {
  const email = authEmail.value.trim();
  const pass = authPassword.value.trim();
  if(!email || !pass) { authAlert.classList.remove('d-none'); authAlert.textContent='Email & password required'; return; }
  try {
    await auth.createUserWithEmailAndPassword(email, pass);
    authAlert.classList.add('d-none');
  } catch(e){
    authAlert.classList.remove('d-none'); authAlert.textContent = e.message;
  }
});

btnLogin.addEventListener('click', async ()=> {
  const email = authEmail.value.trim();
  const pass = authPassword.value.trim();
  if(!email || !pass) { authAlert.classList.remove('d-none'); authAlert.textContent='Email & password required'; return; }
  try {
    await auth.signInWithEmailAndPassword(email, pass);
    authAlert.classList.add('d-none');
  } catch(e){
    authAlert.classList.remove('d-none'); authAlert.textContent = e.message;
  }
});

btnLogout.addEventListener('click', async ()=> {
  await auth.signOut();
});

/* auth state */
auth.onAuthStateChanged(async user => {
  currentUser = user;
  if(user){
    userEmailSpan.textContent = user.email;
    btnLogout.classList.remove('d-none');
    showScreen('dashboard');
    renderDashboard();
  } else {
    screenLogin.classList.remove('d-none');
    appMain.classList.add('d-none');
    btnLogout.classList.add('d-none');
    userEmailSpan.textContent = '';
  }
});

/* ---------- firestore helpers ---------- */
function userTxRef(uid){ return db.collection('users').doc(uid).collection('transactions'); }
function userBudRef(uid){ return db.collection('users').doc(uid).collection('budgets'); }

/* ---------- dashboard ---------- */
async function renderDashboard(){
  if(!currentUser) return;
  updateMonthLabel();
  showScreen('dashboard');

  const monthKey = `${currentYear}-${String(currentMonth).padStart(2,'0')}`;
  const budDocSnap = await userBudRef(currentUser.uid).doc(monthKey).get();

  if(!budDocSnap.exists){
    salaryAmount.textContent = `RM 0.00`;
    commitmentAmount.textContent = `RM 0.00`;
    remainingAmount.textContent = `RM 0.00`;
    drawDoughnut([],[],[]);
    drawLine([]);
    emojiCards.innerHTML = '';
    showToast('Please set budget for this month','warning');
    return;
  }

  const budget = budDocSnap.data();
  const salary = budget.salary || 0;
  const commitment = budget.commitment || 0;
  const limits = budget.limits || {};

  salaryAmount.textContent = `RM ${Number(salary).toFixed(2)}`;
  commitmentAmount.textContent = `RM ${Number(commitment).toFixed(2)}`;

  const snap = await userTxRef(currentUser.uid).orderBy('date').get();
  const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));

  const monthTx = all.filter(t=>{
    const d = new Date(t.date);
    return d.getFullYear() === currentYear && (d.getMonth()+1) === currentMonth;
  });

  const totalSpent = monthTx.reduce((s,t)=> s + (Number(t.amount)||0), 0);
  remainingAmount.textContent = `RM ${(salary - commitment - totalSpent).toFixed(2)}`;
  spentLabel.textContent = `Spent: RM ${totalSpent.toFixed(2)}`;

  const catTotals = {};
  CATEGORIES.forEach(c=>catTotals[c.key]=0);
  monthTx.forEach(t=> catTotals[t.category] = (catTotals[t.category] || 0) + Number(t.amount || 0));

  const labels = Object.keys(catTotals).filter(k=>catTotals[k]>0);
  const values = labels.map(l=>catTotals[l]);
  const colors = labels.map((_,i)=> ['#27c8a6','#00e6ff','#ff7b00','#ff3366','#8e44ad','#f1c40f'][i%6]);

  drawDoughnut(labels, values, colors);
  drawLine(monthTx);
  renderEmojiCards(catTotals, limits);
  triggerAlerts(catTotals, limits);
}

/* ---------- charts ---------- */
function drawDoughnut(labels, data, colors){
  if(doughnutChart) doughnutChart.destroy();
  const ctx = doughnutCanvas.getContext('2d');
  doughnutChart = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderColor:'#0b1112', borderWidth:2 }] },
    options: { maintainAspectRatio:false, cutout:'60%', plugins:{ legend:{ display:false } } }
  });
}

function drawLine(monthTx){
  if(areaChart) areaChart.destroy();
  const daily = {};
  monthTx.forEach(t=> daily[t.date] = (daily[t.date]||0) + Number(t.amount || 0));
  const dates = Object.keys(daily).sort();
  const values = dates.map(d=>daily[d]);
  const ctx = areaCanvas.getContext('2d');
  areaChart = new Chart(ctx, {
    type: 'line',
    data: { labels: dates.length?dates:['No data'], datasets:[{ data: values.length?values:[0], label:'Daily', borderColor:'#27c8a6', backgroundColor:'rgba(39,200,166,0.08)', fill:true }]},
    options: { maintainAspectRatio:false, scales:{ x:{ ticks:{ color:'#fff' } }, y:{ ticks:{ color:'#fff' } } }, plugins:{ legend:{ display:false } } }
  });
}

/* ---------- emoji cards ---------- */
function renderEmojiCards(catTotals, limits){
  emojiCards.innerHTML = '';
  CATEGORIES.forEach((c)=>{
    const spent = catTotals[c.key] || 0;
    const limit = (limits && limits[c.key]) || 0;
    const pct = limit? Math.round((spent/limit)*100): 0;
    const col = document.createElement('div');
    col.className = 'col-6 col-md-3';
    col.innerHTML = `<div class="card p-2 glass"><div class="fw-bold">${c.key}</div><div class="small text-muted">RM ${spent.toFixed(2)}${limit?` / ${limit.toFixed(2)} (${pct}%)`:""}</div></div>`;
    emojiCards.appendChild(col);
  });
}

/* ---------- alerts ---------- */
function triggerAlerts(catTotals, limits){
  if(!limits) return;
  CATEGORIES.forEach(c=>{
    const spent = catTotals[c.key] || 0;
    const limit = limits[c.key] || 0;
    if(!limit) return;
    const pct = (spent/limit)*100;
    if(pct >= 80 && !c.positive) showToast(`${c.key.split(' ')[0]} reached ${Math.round(pct)}% of limit`, 'warning');
    if(pct >= 80 && c.positive) showToast(`Great! ${c.key.split(' ')[0]} reached ${Math.round(pct)}%`, 'success');
  });
}

/* ---------- add transaction (modal) ---------- */
addTransactionBtn.addEventListener('click', ()=> txModal.show());

transactionModalEl.addEventListener('show.bs.modal', ()=>{
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('txDate').value = today;
});

saveTransactionBtn.addEventListener('click', async ()=>{
  if(!currentUser){ showToast('Login to add transaction','warning'); txModal.hide(); return; }
  const amount = parseFloat(document.getElementById('txAmount').value);
  const category = document.getElementById('txCategory').value;
  const date = document.getElementById('txDate').value;
  const notes = document.getElementById('txNotes').value;
  if(!amount || !date){ showToast('Enter amount & date','danger'); return; }
  await userTxRef(currentUser.uid).add({ amount, category, date, notes });
  txModal.hide();
  showToast('Transaction added','success');
  renderDashboard();
});

/* ---------- transactions list ---------- */
async function renderTransactions(){
  if(!currentUser) return;
  showScreen('transactions');
  const snap = await userTxRef(currentUser.uid).orderBy('date','desc').get();
  txTableBody.innerHTML = '';
  if(snap.empty){ txTableBody.innerHTML = `<tr><td colspan="5" class="text-center text-white-50">No transactions yet</td></tr>`; return;}
  snap.forEach(docSnap=>{
    const t = docSnap.data();
    const id = docSnap.id;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${t.date}</td><td>${t.category}</td><td>RM ${Number(t.amount).toFixed(2)}</td><td>${t.notes||''}</td>
      <td><button class="btn btn-sm btn-danger" data-id="${id}">Delete</button></td>`;
    txTableBody.appendChild(tr);
  });
  txTableBody.querySelectorAll('button').forEach(btn=>{
    btn.addEventListener('click', async (e)=>{
      const id = e.currentTarget.dataset.id;
      await db.collection('users').doc(currentUser.uid).collection('transactions').doc(id).delete();
      showToast('Deleted','warning');
      renderTransactions();
      renderDashboard();
    });
  });
}

/* ---------- budgets ---------- */
navBudgets.addEventListener('click', async () => {
  showScreen('budgets');
  if (!currentUser) {
    showToast('Login first', 'warning');
    return;
  }

  const mm = String(currentMonth).padStart(2, '0');
  const currentKey = `${currentYear}-${mm}`;
  budgetMonth.value = currentKey;

  const budgetsRef = db.collection('users').doc(currentUser.uid).collection('budgets');
  const currentDoc = await budgetsRef.doc(currentKey).get();

  let budgetData = null;

  if (currentDoc.exists) {
    // ✅ Already has current month
    budgetData = currentDoc.data();
    showToast('Loaded current month budget', 'success');
  } else {
    // 🕵️‍♀️ Find previous month by parsing document IDs as dates
    const allDocs = await budgetsRef.get();
    if (!allDocs.empty) {
      const allKeys = allDocs.docs
        .map((d) => d.id)
        .filter((id) => /^\d{4}-\d{2}$/.test(id)) // ensure valid format like 2025-10
        .sort()
        .reverse();

      // Get the nearest month before currentKey
      const prevKey = allKeys.find((id) => id < currentKey);

      if (prevKey) {
        const prevDoc = await budgetsRef.doc(prevKey).get();
        if (prevDoc.exists) {
          budgetData = { ...prevDoc.data() };
          showToast(`Copied from ${prevKey}`, 'info');
        }
      }
    }

    if (!budgetData) {
      budgetData = { salary: '', commitment: '', limits: {} };
      showToast('No previous budget found', 'warning');
    }
  }

  // 🧾 Fill in the form with the loaded or copied data
  budgetSalary.value = budgetData.salary || '';
  budgetCommitment.value = budgetData.commitment || '';

  budgetsInputs.innerHTML = '';
  CATEGORIES.forEach((c) => {
    const limitVal = (budgetData.limits && budgetData.limits[c.key]) ? budgetData.limits[c.key] : '';
    const col = document.createElement('div');
    col.className = 'col-md-4';
    col.innerHTML = `
      <label class="form-label text-muted">${c.key}</label>
      <input class="form-control budget-limit" data-cat="${c.key}" placeholder="Limit (RM)" value="${limitVal}">
    `;
    budgetsInputs.appendChild(col);
  });
});

saveMonthlyBudget.addEventListener('click', async ()=>{
  if(!currentUser){ showToast('Login first','warning'); return; }
  const key = budgetMonth.value;
  const salary = parseFloat(budgetSalary.value) || 0;
  const commitment = parseFloat(budgetCommitment.value) || 0;
  const limits = {};
  document.querySelectorAll('.budget-limit').forEach(inp=>{
    const cat = inp.dataset.cat; const val = parseFloat(inp.value);
    if(!isNaN(val) && val>0) limits[cat] = val;
  });
  await db.collection('users').doc(currentUser.uid).collection('budgets').doc(key).set({ salary, commitment, limits });
  showToast('Budget saved','success');
  renderDashboard();
});

/* ---------- yearly ---------- */
prevYearBtn.addEventListener('click', ()=> { currentYearView--; renderYearly(); });
nextYearBtn.addEventListener('click', ()=> { currentYearView++; renderYearly(); });

async function renderYearly(){
  if(!currentUser) return;
  showScreen('yearly');
  yearLabel.textContent = currentYearView;
  yearlyGrid.innerHTML = '';

  const snap = await db.collection('users').doc(currentUser.uid).collection('transactions').get();
  const all = snap.docs.map(d=>d.data());
  const catTotals = {};

  for(let m=1;m<=12;m++){
    const monthData = all.filter(t=> {
      const d = new Date(t.date);
      return d.getFullYear() === currentYearView && (d.getMonth()+1) === m;
    });
    const total = monthData.reduce((s,t)=> s + (t.amount||0), 0);
    const col = document.createElement('div'); col.className='col-md-4';
    col.innerHTML = `<div class="card glass p-3"><h6>${new Date(currentYearView,m-1).toLocaleString('default',{month:'short'})}</h6><div class="fw-bold">RM ${total.toFixed(2)}</div></div>`;
    yearlyGrid.appendChild(col);

    // Sum category totals for yearly pie
    monthData.forEach(t=>{
      catTotals[t.category] = (catTotals[t.category] || 0) + Number(t.amount || 0);
    });
  }

  drawYearlyPie(catTotals);
}

/* ---------- Yearly Pie Chart ---------- */
function drawYearlyPie(catTotals){
  const ctx = document.getElementById('yearlyPie').getContext('2d');
  if(window.yearlyPieChart) window.yearlyPieChart.destroy();

  const labels = Object.keys(catTotals);
  const values = Object.values(catTotals);
  const colors = labels.map((_,i)=>['#27c8a6','#00e6ff','#ff7b00','#ff3366','#8e44ad','#f1c40f'][i%6]);

  window.yearlyPieChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colors,
        borderColor: '#0b1112',
        borderWidth: 2
      }]
    },
    options: {
      cutout: '60%',
      plugins: {
        legend: { 
          position: 'bottom',
          labels: { color: '#fff' }
        }
      }
    }
  });
}

/* ---------- Dashboard Month Navigation ---------- */
prevMonthBtn.addEventListener('click', ()=>{
  currentMonth--;
  if(currentMonth < 1){
    currentMonth = 12;
    currentYear--;
  }
  renderDashboard();
});
nextMonthBtn.addEventListener('click', ()=>{
  currentMonth++;
  if(currentMonth > 12){
    currentMonth = 1;
    currentYear++;
  }
  renderDashboard();
});

/* ---------- Navigation Buttons ---------- */
navTransactions.addEventListener('click', ()=> renderTransactions());
backToDashboardFromTx.addEventListener('click', ()=> showScreen('dashboard'));
backToDashboardFromBud.addEventListener('click', ()=> showScreen('dashboard'));
backToDashboardFromYearly.addEventListener('click', ()=> showScreen('dashboard'));
navYearly.addEventListener('click', ()=> renderYearly());

/* ---------- Initial ---------- */
showScreen('login');

/* ---------- Firestore Rules Reminder ----------
Use these rules in Firebase console:

rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/transactions/{docId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
------------------------------------------------- */

