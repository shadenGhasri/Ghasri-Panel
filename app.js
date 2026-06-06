// ===== MOCK DATA =====
const STATUSES = [
  { id: 'review',     label: 'بررسی اولیه',             icon: '🔍', cls: 's1', badge: 'badge-warning' },
  { id: 'docs',       label: 'تکمیل مستندات',           icon: '📄', cls: 's2', badge: 'badge-primary' },
  { id: 'committee',  label: 'طرح در کمیته تسهیلات',    icon: '🏛', cls: 's3', badge: 'badge-success' },
  { id: 'payment',    label: 'در انتظار پرداخت',        icon: '💰', cls: 's4', badge: 'badge-purple'  },
];

const TYPES = ['مسکن', 'ازدواج', 'درمان', 'تحصیلی', 'ضروری'];
const NAMES = [
  'علی محمدی','فاطمه رضایی','حسن کریمی','زهرا احمدی','محمد حسینی',
  'مریم صادقی','رضا جعفری','سارا موسوی','امیر علوی','نرگس باقری',
  'سید جواد طاهری','لیلا نجفی','مهدی اکبری','پریسا فرهادی','امین شریفی',
  'شیرین کمالی','وحید نوروزی','آزاده حیدری','یاسر قاسمی','روژین ملکی',
];

function randomDate() {
  const d = new Date(2025, Math.floor(Math.random()*12), Math.floor(Math.random()*28)+1);
  return d.toLocaleDateString('fa-IR');
}
function randomId() { return 'P-' + (10000 + Math.floor(Math.random()*90000)); }

const allRequests = Array.from({length: 80}, (_, i) => ({
  id: i + 1,
  code: randomId(),
  name: NAMES[i % NAMES.length],
  type: TYPES[i % TYPES.length],
  amount: Math.floor(Math.random() * 250 + 20),
  date: randomDate(),
  status: STATUSES[i % STATUSES.length].id,
  notes: '',
}));

// ===== STATE =====
const state = {
  activeTab: 'review',
  search: '',
  filterAmount: '',
  filterType: '',
  selected: new Set(),
  page: 1,
  perPage: 10,
};

// ===== DOM =====
const $ = id => document.getElementById(id);

// ===== INIT =====
function init() {
  renderStats();
  renderTabs();
  renderTable();
  bindEvents();
  addHamburger();
  addToastContainer();
}

// ===== STATS =====
function renderStats() {
  const counts = STATUSES.map(s => ({ ...s, count: allRequests.filter(r => r.status === s.id).length }));
  $('statsRow').innerHTML = counts.map(s => `
    <div class="stat-card ${s.cls}" onclick="switchTab('${s.id}')">
      <div>
        <div class="stat-label">${s.label}</div>
        <div class="stat-value">${s.count.toLocaleString('fa-IR')}</div>
      </div>
      <div class="stat-icon">${s.icon}</div>
    </div>
  `).join('');
}

// ===== TABS =====
function renderTabs() {
  $('tabs').innerHTML = STATUSES.map(s => {
    const count = allRequests.filter(r => r.status === s.id).length;
    return `
      <button class="tab-btn ${s.id === state.activeTab ? 'active' : ''}"
              onclick="switchTab('${s.id}')">
        ${s.icon} ${s.label}<span class="tab-badge">${count.toLocaleString('fa-IR')}</span>
      </button>
    `;
  }).join('');
}

function switchTab(id) {
  state.activeTab = id;
  state.page = 1;
  state.selected.clear();
  renderTabs();
  renderTable();updateBulkBar();
}

// ===== FILTER =====
function filtered() {
  const q = state.search.trim().toLowerCase();
  return allRequests.filter(r => {
    if (r.status !== state.activeTab) return false;
    if (q && !r.name.toLowerCase().includes(q) && !r.code.toLowerCase().includes(q)) return false;
    if (state.filterType && r.type !== state.filterType) return false;
    if (state.filterAmount) {
      if (state.filterAmount === 'low'  && r.amount >= 50)  return false;
      if (state.filterAmount === 'mid'  && (r.amount < 50 || r.amount > 150)) return false;
      if (state.filterAmount === 'high' && r.amount <= 150) return false;
    }
    return true;
  });
}

// ===== TABLE =====
function renderTable() {
  const rows = filtered();
  const total = rows.length;
  const start = (state.page - 1) * state.perPage;
  const paged = rows.slice(start, start + state.perPage);

  const body = $('tableBody');
  const empty = $('emptyState');

  if (!paged.length) {
    body.innerHTML = '';
    empty.style.display = '';
  } else {
    empty.style.display = 'none';
    const curStatus = STATUSES.find(s => s.id === state.activeTab);
    body.innerHTML = paged.map(r => `
      <tr class="${state.selected.has(r.id) ? 'selected' : ''}">
        <td class="col-check">
          <input type="checkbox" ${state.selected.has(r.id) ? 'checked' : ''}
                 onchange="toggleSelect(${r.id}, this.checked)" />
        </td>
        <td>${r.code}</td>
        <td><strong>${r.name}</strong></td>
        <td><span class="badge ${curStatus.badge}">${r.type}</span></td>
        <td>${r.amount.toLocaleString('fa-IR')}</td>
        <td>${r.date}</td>
        <td>
          <div class="action-btns">
            <button class="btn btn-sm btn-ghost btn-icon" onclick="openDetail(${r.id})" title="جزئیات">👁</button>
            ${canGoNext() ? `<button class="btn btn-sm btn-success btn-icon" onclick="moveRequest(${r.id},'next');refreshAll()" title="ارسال به مرحله بعد">→</button>` : ''}
            ${canGoPrev() ? `<button class="btn btn-sm btn-warning btn-icon" onclick="moveRequest(${r.id},'prev');refreshAll()" title="بازگشت به مرحله قبل">↩</button>` : ''}<button class="btn btn-sm btn-ghost btn-icon" onclick="moveRequest(${r.id},'reject');refreshAll()" title="رد درخواست">✕</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  renderPagination(total);
  updateSelectAll();
}

function canGoNext() { return STATUSES.findIndex(s => s.id === state.activeTab) < STATUSES.length - 1; }
function canGoPrev() { return STATUSES.findIndex(s => s.id === state.activeTab) > 0; }

// ===== PAGINATION =====
function renderPagination(total) {
  const pages = Math.ceil(total / state.perPage);
  const pg = $('pagination');
  if (pages <= 1) { pg.innerHTML = ''; return; }

  let html = `<button class="page-btn page-btn-icon" onclick="goPage(${state.page-1})" ${state.page===1?'disabled':''}> ‹  </button>`;
  for (let i = 1; i <= pages; i++) {
    if (pages > 7 && i > 2 && i < pages - 1 && Math.abs(i - state.page) > 1) {
      if (i === 3 || i === pages - 2) html += `<span style="padding:0 4px;color:var(--text-muted)">…</span>`;
      continue;
    }
    html += `<button class="page-btn ${i===state.page?'active':''}" onclick="goPage(${i})">${i.toLocaleString('fa-IR')}</button>`;
  }
  html += `<button class="page-btn page-btn-icon" onclick="goPage(${state.page+1})" ${state.page===pages?'disabled':''}>    › </button>`;
  pg.innerHTML = html;
}

function goPage(p) {
  const pages = Math.ceil(filtered().length / state.perPage);
  if (p < 1 || p > pages) return;
  state.page = p;
  renderTable();
}

// ===== SELECT =====
function toggleSelect(id, checked) {
  checked ? state.selected.add(id) : state.selected.delete(id);
  updateBulkBar();
  updateSelectAll();
  renderTableRow(id);
}

function renderTableRow(id) {
  const tr = document.querySelector(`tr:has(input[onchange*="${id},"])`);
  if (tr) tr.className = state.selected.has(id) ? 'selected' : '';
}

function updateSelectAll() {
  const rows = filtered().slice((state.page-1)*state.perPage, state.page*state.perPage);
  const allChecked = rows.length && rows.every(r => state.selected.has(r.id));
  $('selectAll').checked = allChecked;
  $('selectAll').indeterminate = !allChecked && rows.some(r => state.selected.has(r.id));
}

function updateBulkBar() {
  const bar = $('bulkBar');
  const n = state.selected.size;
  bar.classList.toggle('visible', n > 1);
  $('selectedCount').textContent = `${n.toLocaleString('fa-IR')} مورد انتخاب شده`;
}

$('selectAll') && document.addEventListener('DOMContentLoaded', () => {
  $('selectAll').addEventListener('change', e => {
    const rows = filtered().slice((state.page-1)*state.perPage, state.page*state.perPage);
    rows.forEach(r => e.target.checked ? state.selected.add(r.id) : state.selected.delete(r.id));
    renderTable();
    updateBulkBar();
  });
});

// ===== ACTIONS =====
function moveRequest(id, dir, silent = false) {
  const idx = STATUSES.findIndex(s => s.id === state.activeTab);
  const req = allRequests.find(r => r.id === id);
  if (!req) return;
  if (dir === 'next' && idx < STATUSES.length - 1) {
    req.status = STATUSES[idx + 1].id;
    if (!silent) toast(`درخواست ${req.name} به «${STATUSES[idx+1].label}» منتقل شد`);
  } else if (dir === 'prev' && idx > 0) {
    req.status = STATUSES[idx - 1].id;
    if (!silent) toast(`درخواست ${req.name} به «${STATUSES[idx-1].label}» بازگشت`, 'warning');
  } else if (dir === 'reject') {
    req.status = '__rejected__';
    if (!silent) toast(`درخواست ${req.name} رد شد`, 'error');
  }
  state.selected.delete(id);
}

function bulkAction(dir) {
  const ids = [...state.selected];
  ids.forEach(id => moveRequest(id, dir, true));
  const n = ids.length;
  const msgs = { next: `${n} درخواست به مرحله بعد منتقل شد`, prev: `${n} درخواست بازگشت داده شد`, reject: `${n} درخواست رد شد` };
  toast(msgs[dir], dir === 'next' ? '' : dir === 'prev' ? 'warning' : 'error');state.selected.clear();
  renderStats();
  renderTabs();
  renderTable();
  updateBulkBar();
}

// ===== DETAIL MODAL =====
function openDetail(id) {
  const r = allRequests.find(x => x.id === id);
  const status = STATUSES.find(s => s.id === r.status);
  $('modalTitle').textContent = `جزئیات درخواست — ${r.name}`;
  $('modalBody').innerHTML = `
    <div class="detail-grid">
      <div class="detail-item"><label>کد پرسنلی</label><span>${r.code}</span></div>
      <div class="detail-item"><label>نام و نام‌خانوادگی</label><span>${r.name}</span></div>
      <div class="detail-item"><label>نوع تسهیلات</label><span>${r.type}</span></div>
      <div class="detail-item"><label>مبلغ (میلیون تومان)</label><span>${r.amount.toLocaleString('fa-IR')}</span></div>
      <div class="detail-item"><label>تاریخ درخواست</label><span>${r.date}</span></div>
      <div class="detail-item"><label>وضعیت فعلی</label><span><span class="badge ${status?.badge||''}">${status?.label||'—'}</span></span></div>
    </div>
  `;
  const idx = STATUSES.findIndex(s => s.id === r.status);
  $('modalFooter').innerHTML = `
    ${idx > 0 ? `<button class="btn btn-warning" onclick="moveRequest(${r.id},'prev');closeModal();refreshAll()">↩ بازگشت به قبل</button>` : ''}
    ${idx < STATUSES.length-1 ? `<button class="btn btn-success" onclick="moveRequest(${r.id},'next');closeModal();refreshAll()">→ ارسال به بعد</button>` : ''}
    <button class="btn btn-outline" onclick="closeModal()">بستن</button>
  `;$('modalOverlay').classList.add('open');
}

function closeModal() { $('modalOverlay').classList.remove('open'); }
function refreshAll() { renderStats(); renderTabs(); renderTable(); }

// ===== EVENTS =====
function bindEvents() {
  $('searchInput').addEventListener('input', e => {
    state.search = e.target.value;
    state.page = 1;
    renderTable();
  });
  $('filterAmount').addEventListener('change', e => {
    state.filterAmount = e.target.value;
    state.page = 1;
    renderTable();
  });
  $('filterType').addEventListener('change', e => {
    state.filterType = e.target.value;
    state.page = 1;
    renderTable();
  });
  $('themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('dark');
    document.body.classList.toggle('light');
    $('themeIcon').textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
  });
  $('selectAll').addEventListener('change', e => {
    const rows = filtered().slice((state.page-1)*state.perPage, state.page*state.perPage);
    rows.forEach(r => e.target.checked ? state.selected.add(r.id) : state.selected.delete(r.id));
    renderTable();
    updateBulkBar();
  });
  $('modalOverlay').addEventListener('click', e => { if (e.target === $('modalOverlay')) closeModal(); });
  $('exportBtn').addEventListener('click', () => toast('خروجی Excel آماده شد (نمونه)'));
}

// ===== HAMBURGER (mobile) =====
function addHamburger() {
  const btn = document.createElement('button');
  btn.className = 'hamburger';
  btn.innerHTML = '☰';
  btn.setAttribute('aria-label', 'منو');
  document.querySelector('.header-right').prepend(btn);

  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  document.body.appendChild(overlay);

  const sidebar = document.querySelector('.sidebar');
  btn.addEventListener('click', () => { sidebar.classList.toggle('open'); overlay.classList.toggle('open'); });
  overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('open'); });
}

// ===== TOAST =====
function addToastContainer() {
  const el = document.createElement('div');
  el.className = 'toast-container';
  el.id = 'toastContainer';
  document.body.appendChild(el);
}

function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  $('toastContainer').appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

// ===== START =====
document.addEventListener('DOMContentLoaded', init);
