/**
 * DESIGN ON OFF MENU - AUDIT LOG JAVASCRIPT
 * Displays chronological audit trails of all menu and modifier toggle actions,
 * filterable by staff, item type, outlet, and status transitions.
 */

document.addEventListener('DOMContentLoaded', () => {
  initAuditLogPage();
});

let auditSearchQuery = '';
let auditTypeFilter = 'all';
let auditActionFilter = 'all';

function initAuditLogPage() {
  renderAuditLogs();
  initAuditFilters();
  initExportSimulator();
}

function initAuditFilters() {
  const searchInput = document.getElementById('auditSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      auditSearchQuery = e.target.value.toLowerCase().trim();
      renderAuditLogs();
    });
  }

  const typeSelect = document.getElementById('auditTypeFilter');
  if (typeSelect) {
    typeSelect.addEventListener('change', (e) => {
      auditTypeFilter = e.target.value;
      renderAuditLogs();
    });
  }

  const actionSelect = document.getElementById('auditActionFilter');
  if (actionSelect) {
    actionSelect.addEventListener('change', (e) => {
      auditActionFilter = e.target.value;
      renderAuditLogs();
    });
  }
}

function renderAuditLogs() {
  const tbody = document.getElementById('auditLogTableBody');
  if (!tbody) return;

  let logs = window.mockStore.getAuditLogs();

  if (auditTypeFilter !== 'all') {
    logs = logs.filter(l => l.itemType.toLowerCase().includes(auditTypeFilter.toLowerCase()));
  }

  if (auditActionFilter !== 'all') {
    logs = logs.filter(l => l.action.toLowerCase().includes(auditActionFilter.toLowerCase()));
  }

  if (auditSearchQuery) {
    logs = logs.filter(l => 
      l.itemName.toLowerCase().includes(auditSearchQuery) ||
      l.user.toLowerCase().includes(auditSearchQuery) ||
      (l.reason && l.reason.toLowerCase().includes(auditSearchQuery))
    );
  }

  const logCountEl = document.getElementById('totalAuditLogCount');
  if (logCountEl) logCountEl.textContent = logs.length;

  if (logs.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center py-5 text-muted">
          <i class="bi bi-clock-history fs-2 d-block mb-2"></i>
          Tidak ada riwayat aktivitas yang sesuai kriteria pencarian.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = logs.map(log => {
    let actionBadge = '';
    if (log.action.includes('ON')) {
      actionBadge = `<span class="badge bg-success-subtle text-success border border-success-subtle rounded-pill px-2 py-1"><i class="bi bi-arrow-up-circle me-1"></i>${log.statusBefore} &rarr; ${log.statusAfter}</span>`;
    } else {
      actionBadge = `<span class="badge bg-danger-subtle text-danger border border-danger-subtle rounded-pill px-2 py-1"><i class="bi bi-arrow-down-circle me-1"></i>${log.statusBefore} &rarr; ${log.statusAfter}</span>`;
    }

    return `
      <tr>
        <td class="text-nowrap small text-muted font-monospace">
          ${log.timestamp}
        </td>
        <td>
          <div class="fw-semibold text-dark">${log.user}</div>
          <small class="text-muted">${log.role}</small>
        </td>
        <td>
          <span class="badge bg-light text-dark border">${log.itemType}</span>
        </td>
        <td>
          <div class="fw-bold text-dark">${log.itemName}</div>
          <small class="text-muted"><i class="bi bi-geo-alt me-1"></i>${log.outletName}</small>
        </td>
        <td>
          ${actionBadge}
          <div class="small text-muted mt-1"><i class="bi bi-layers me-1"></i>${log.scope}</div>
        </td>
        <td>
          <div class="small fw-medium text-dark">${log.reason || '-'}</div>
          ${log.duration && log.duration !== '-' ? `<small class="text-muted d-block"><i class="bi bi-alarm me-1"></i>${log.duration}</small>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}

function initExportSimulator() {
  const exportBtn = document.getElementById('btnExportAuditLog');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      window.showToast('Ekspor Berhasil', 'Riwayat audit log berhasil diunduh dalam format spreadsheet simulasi.', 'success');
    });
  }
}
