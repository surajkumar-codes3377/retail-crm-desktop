/*
 * app.js — UI controller for Samsung Store CRM
 * --------------------------------------------
 * This file NEVER touches the customer array directly. All data access
 * goes through the four functions exposed on window.CustomerAPI:
 *     getAllCustomers, addCustomer, updateCustomer, deleteCustomer
 * When a real MySQL-backed REST API is wired into data.js, nothing here
 * needs to change.
 */
(function () {
    'use strict';

    var API = window.CustomerAPI;

    // --- Application state (view-only cache of what the API returned) ---
    var state = {
        customers: [],          // last snapshot from API (never mutated in place)
        search: '',
        interested: 'All',
        budgetMin: null,
        budgetMax: null,
        sortKey: 'name',
        sortDir: 'asc',         // 'asc' | 'desc'
        editingId: null,        // id being edited, or null when adding
        deletingId: null
    };

    // --- Cached DOM references ------------------------------------------
    var el = {};

    function cacheDom() {
        el.statTotal = document.getElementById('statTotal');
        el.statYes = document.getElementById('statYes');
        el.statMaybe = document.getElementById('statMaybe');
        el.statNo = document.getElementById('statNo');

        el.searchInput = document.getElementById('searchInput');
        el.filterInterested = document.getElementById('filterInterested');
        el.budgetMin = document.getElementById('budgetMin');
        el.budgetMax = document.getElementById('budgetMax');
        el.clearFiltersBtn = document.getElementById('clearFiltersBtn');
        el.exportCsvBtn = document.getElementById('exportCsvBtn');
        el.addCustomerBtn = document.getElementById('addCustomerBtn');

        el.tableBody = document.getElementById('customerTableBody');
        el.emptyState = document.getElementById('emptyState');
        el.tableHead = document.querySelector('.customer-table thead');

        el.modalOverlay = document.getElementById('modalOverlay');
        el.modalTitle = document.getElementById('modalTitle');
        el.modalCloseBtn = document.getElementById('modalCloseBtn');
        el.cancelBtn = document.getElementById('cancelBtn');
        el.form = document.getElementById('customerForm');
        el.customerId = document.getElementById('customerId');
        el.fldName = document.getElementById('fldName');
        el.fldWhatsapp = document.getElementById('fldWhatsapp');
        el.fldAddress = document.getElementById('fldAddress');
        el.fldBudget = document.getElementById('fldBudget');
        el.fldModel = document.getElementById('fldModel');
        el.fldInterested = document.getElementById('fldInterested');
        el.fldRemarks = document.getElementById('fldRemarks');
        el.errName = document.getElementById('errName');
        el.errWhatsapp = document.getElementById('errWhatsapp');

        el.deleteOverlay = document.getElementById('deleteOverlay');
        el.deleteName = document.getElementById('deleteName');
        el.deleteCancelBtn = document.getElementById('deleteCancelBtn');
        el.deleteConfirmBtn = document.getElementById('deleteConfirmBtn');
    }

    // --- Helpers --------------------------------------------------------
    function escapeHtml(value) {
        var div = document.createElement('div');
        div.textContent = value == null ? '' : String(value);
        return div.innerHTML;
    }

    function formatBudget(value) {
        if (value === null || value === undefined || value === '') {
            return '—';
        }
        var num = Number(value);
        if (isNaN(num)) { return '—'; }
        return '₹' + num.toLocaleString('en-IN');
    }

    function pillClass(interested) {
        if (interested === 'Yes') { return 'pill pill-yes'; }
        if (interested === 'No') { return 'pill pill-no'; }
        if (interested === 'Purchased') { return 'pill pill-purchased'; }
        return 'pill pill-maybe';
    }

    // --- Filtering + sorting (pure, derived from state.customers) -------
    function getVisibleCustomers() {
        var search = state.search.trim().toLowerCase();
        var result = state.customers.filter(function (c) {
            // Search across name + whatsapp_number
            if (search) {
                var haystack = (c.name + ' ' + c.whatsapp_number).toLowerCase();
                if (haystack.indexOf(search) === -1) { return false; }
            }
            // Interested filter
            if (state.interested !== 'All' && c.interested !== state.interested) {
                return false;
            }
            // Budget range (single budget field)
            var budget = c.budget === null || c.budget === undefined ? null : Number(c.budget);
            if (state.budgetMin !== null) {
                if (budget === null || budget < state.budgetMin) { return false; }
            }
            if (state.budgetMax !== null) {
                if (budget === null || budget > state.budgetMax) { return false; }
            }
            return true;
        });

        // Sorting
        var key = state.sortKey;
        var dir = state.sortDir === 'desc' ? -1 : 1;
        result.sort(function (a, b) {
            var av = a[key];
            var bv = b[key];
            if (key === 'budget') {
                av = av === null || av === undefined ? -Infinity : Number(av);
                bv = bv === null || bv === undefined ? -Infinity : Number(bv);
                return (av - bv) * dir;
            }
            av = (av == null ? '' : String(av)).toLowerCase();
            bv = (bv == null ? '' : String(bv)).toLowerCase();
            if (av < bv) { return -1 * dir; }
            if (av > bv) { return 1 * dir; }
            return 0;
        });
        return result;
    }

    // --- Rendering ------------------------------------------------------
    function renderDashboard() {
        var yes = 0, maybe = 0, no = 0;
        state.customers.forEach(function (c) {
            if (c.interested === 'Yes') { yes++; }
            else if (c.interested === 'No') { no++; }
            else { maybe++; }
        });
        el.statTotal.textContent = state.customers.length;
        el.statYes.textContent = yes;
        el.statMaybe.textContent = maybe;
        el.statNo.textContent = no;
    }

    function renderSortIndicators() {
        var ths = el.tableHead.querySelectorAll('th.sortable');
        ths.forEach(function (th) {
            var arrow = th.querySelector('.sort-arrow');
            if (th.getAttribute('data-sort') === state.sortKey) {
                arrow.textContent = state.sortDir === 'asc' ? '▲' : '▼';
            } else {
                arrow.textContent = '';
            }
        });
    }

    function renderTable() {
        var rows = getVisibleCustomers();
        el.tableBody.innerHTML = '';

        if (rows.length === 0) {
            el.emptyState.hidden = false;
            renderSortIndicators();
            return;
        }
        el.emptyState.hidden = true;

        var html = rows.map(function (c) {
            var remarks = c.remarks || '';
            return '<tr>' +
                '<td class="cell-name">' + escapeHtml(c.name) + '</td>' +
                '<td>' + escapeHtml(c.whatsapp_number) + '</td>' +
                '<td>' + (c.model_interested ? escapeHtml(c.model_interested) : '—') + '</td>' +
                '<td class="cell-budget">' + formatBudget(c.budget) + '</td>' +
                '<td><span class="' + pillClass(c.interested) + '">' + escapeHtml(c.interested) + '</span></td>' +
                '<td class="cell-remarks" title="' + escapeHtml(remarks) + '">' + (remarks ? escapeHtml(remarks) : '—') + '</td>' +
                '<td class="cell-actions">' +
                    '<button class="icon-btn icon-btn-edit" data-action="edit" data-id="' + c.id + '">Edit</button>' +
                    '<button class="icon-btn icon-btn-delete" data-action="delete" data-id="' + c.id + '">Delete</button>' +
                '</td>' +
            '</tr>';
        }).join('');

        el.tableBody.innerHTML = html;
        renderSortIndicators();
    }

    // Reload snapshot from the data layer, then re-render everything.
    async function refresh() {
        state.customers = await API.getAllCustomers();
        renderDashboard();
        renderTable();
    }

    // --- Add / Edit modal ----------------------------------------------
    function clearFormErrors() {
        el.errName.textContent = '';
        el.errWhatsapp.textContent = '';
        el.fldName.classList.remove('invalid');
        el.fldWhatsapp.classList.remove('invalid');
    }

    // Lock/restore page scroll while any modal overlay is open.
    // Only unlock once no overlay remains visible, so closing one modal
    // while another is open keeps the page locked.
    function lockBodyScroll() {
        document.body.classList.add('modal-open');
    }
    function unlockBodyScroll() {
        var anyOpen = !el.modalOverlay.hidden || !el.deleteOverlay.hidden;
        if (!anyOpen) {
            document.body.classList.remove('modal-open');
        }
    }

    function openModal(customer) {
        clearFormErrors();
        if (customer) {
            state.editingId = customer.id;
            el.modalTitle.textContent = 'Edit Customer';
            el.customerId.value = customer.id;
            el.fldName.value = customer.name || '';
            el.fldWhatsapp.value = customer.whatsapp_number || '';
            el.fldAddress.value = customer.address || '';
            el.fldBudget.value = customer.budget == null ? '' : customer.budget;
            el.fldModel.value = customer.model_interested || '';
            el.fldInterested.value = customer.interested || 'Maybe';
            el.fldRemarks.value = customer.remarks || '';
        } else {
            state.editingId = null;
            el.modalTitle.textContent = 'Add Customer';
            el.form.reset();
            el.customerId.value = '';
            el.fldInterested.value = 'Maybe';
        }
        el.modalOverlay.hidden = false;
        lockBodyScroll();
        el.fldName.focus();
    }

    function closeModal() {
        el.modalOverlay.hidden = true;
        state.editingId = null;
        unlockBodyScroll();
    }

    function validateForm() {
        clearFormErrors();
        var ok = true;
        var name = el.fldName.value.trim();
        var whatsapp = el.fldWhatsapp.value.trim();

        if (!name) {
            el.errName.textContent = 'Name is required.';
            el.fldName.classList.add('invalid');
            ok = false;
        }
        if (!whatsapp) {
            el.errWhatsapp.textContent = 'WhatsApp number is required.';
            el.fldWhatsapp.classList.add('invalid');
            ok = false;
        } else if (!/^[0-9+\-\s]{6,20}$/.test(whatsapp)) {
            el.errWhatsapp.textContent = 'Enter a valid numeric phone number.';
            el.fldWhatsapp.classList.add('invalid');
            ok = false;
        }
        return ok;
    }

    async function handleSave(e) {
        e.preventDefault();
        if (!validateForm()) { return; }

        var payload = {
            name: el.fldName.value.trim(),
            whatsapp_number: el.fldWhatsapp.value.trim(),
            address: el.fldAddress.value.trim(),
            budget: el.fldBudget.value === '' ? null : Number(el.fldBudget.value),
            model_interested: el.fldModel.value.trim(),
            remarks: el.fldRemarks.value.trim(),
            interested: el.fldInterested.value
        };

        if (state.editingId !== null) {
            await API.updateCustomer(state.editingId, payload);
        } else {
            await API.addCustomer(payload);
        }
        closeModal();
        await refresh();
    }

    // --- Delete confirmation -------------------------------------------
    function openDeleteDialog(customer) {
        state.deletingId = customer.id;
        el.deleteName.textContent = customer.name;
        el.deleteOverlay.hidden = false;
        lockBodyScroll();
    }

    function closeDeleteDialog() {
        el.deleteOverlay.hidden = true;
        state.deletingId = null;
        unlockBodyScroll();
    }

    async function handleDeleteConfirm() {
        if (state.deletingId === null) { return; }
        await API.deleteCustomer(state.deletingId);
        closeDeleteDialog();
        await refresh();
    }

    // --- CSV export (of currently filtered/visible rows) ----------------
    function csvCell(value) {
        var str = value == null ? '' : String(value);
        if (/[",\n]/.test(str)) {
            str = '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
    }

    function exportCsv() {
        var rows = getVisibleCustomers();
        var headers = ['id', 'name', 'whatsapp_number', 'address', 'budget', 'model_interested', 'remarks', 'interested'];
        var lines = [headers.join(',')];
        rows.forEach(function (c) {
            lines.push(headers.map(function (h) { return csvCell(c[h]); }).join(','));
        });
        var csv = lines.join('\r\n');
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'samsung-crm-customers.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }


    // --- Event wiring ---------------------------------------------------
    function findCustomer(id) {
        var numericId = Number(id);
        for (var i = 0; i < state.customers.length; i++) {
            if (state.customers[i].id === numericId) { return state.customers[i]; }
        }
        return null;
    }

    function bindEvents() {
        // Live filters
        el.searchInput.addEventListener('input', function () {
            state.search = el.searchInput.value;
            renderTable();
        });
        el.filterInterested.addEventListener('change', function () {
            state.interested = el.filterInterested.value;
            renderTable();
        });
        el.budgetMin.addEventListener('input', function () {
            var v = el.budgetMin.value;
            state.budgetMin = v === '' ? null : Number(v);
            renderTable();
        });
        el.budgetMax.addEventListener('input', function () {
            var v = el.budgetMax.value;
            state.budgetMax = v === '' ? null : Number(v);
            renderTable();
        });
        el.clearFiltersBtn.addEventListener('click', function () {
            state.search = '';
            state.interested = 'All';
            state.budgetMin = null;
            state.budgetMax = null;
            el.searchInput.value = '';
            el.filterInterested.value = 'All';
            el.budgetMin.value = '';
            el.budgetMax.value = '';
            renderTable();
        });

        // Sorting
        el.tableHead.addEventListener('click', function (e) {
            var th = e.target.closest('th.sortable');
            if (!th) { return; }
            var key = th.getAttribute('data-sort');
            if (state.sortKey === key) {
                state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
            } else {
                state.sortKey = key;
                state.sortDir = 'asc';
            }
            renderTable();
        });

        // Toolbar actions
        el.addCustomerBtn.addEventListener('click', function () { openModal(null); });
        el.exportCsvBtn.addEventListener('click', exportCsv);

        // Row actions (event delegation)
        el.tableBody.addEventListener('click', function (e) {
            var btn = e.target.closest('button[data-action]');
            if (!btn) { return; }
            var id = btn.getAttribute('data-id');
            var customer = findCustomer(id);
            if (!customer) { return; }
            if (btn.getAttribute('data-action') === 'edit') {
                openModal(customer);
            } else if (btn.getAttribute('data-action') === 'delete') {
                openDeleteDialog(customer);
            }
        });

        // Modal controls
        el.form.addEventListener('submit', handleSave);
        el.modalCloseBtn.addEventListener('click', closeModal);
        el.cancelBtn.addEventListener('click', closeModal);
        el.modalOverlay.addEventListener('click', function (e) {
            if (e.target === el.modalOverlay) { closeModal(); }
        });

        // Delete dialog controls
        el.deleteCancelBtn.addEventListener('click', closeDeleteDialog);
        el.deleteConfirmBtn.addEventListener('click', handleDeleteConfirm);
        el.deleteOverlay.addEventListener('click', function (e) {
            if (e.target === el.deleteOverlay) { closeDeleteDialog(); }
        });

        // Escape closes any open modal
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                if (!el.modalOverlay.hidden) { closeModal(); }
                if (!el.deleteOverlay.hidden) { closeDeleteDialog(); }
            }
        });
    }

    // --- Bootstrap ------------------------------------------------------
    async function init() {
        cacheDom();
        bindEvents();
        await refresh();
    }

    document.addEventListener('DOMContentLoaded', init);
})();


