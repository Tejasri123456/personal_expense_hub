/**
 * Personal Expense Tracker - Core Script Logic
 * Using Clean, Modular Vanilla JS & jQuery
 * Senior Developer Standard
 */

$(document).ready(function () {
  // ==========================================
  // 1. STATE & GLOBAL CONFIG
  // ==========================================
  let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
  let editId = null;
  let deleteId = null;
  let charts = {
    category: null,
    monthly: null
  };

  // Emojis for categories
  const categoryIcons = {
    'Food': '🍔',
    'Transport': '🚗',
    'Rent': '🏠',
    'Shopping': '🛍',
    'Medical': '💊',
    'Entertainment': '🎬',
    'Education': '📚',
    'Business': '💼',
    'Gifts': '🎁',
    'Others': '📦'
  };

  // HTML templates for payment method badges
  const paymentBadges = {
    'Cash': '<span class="payment-badge pay-cash"><i class="bi bi-cash-coin me-1"></i>Cash</span>',
    'UPI': '<span class="payment-badge pay-upi"><i class="bi bi-phone me-1"></i>UPI</span>',
    'Card': '<span class="payment-badge pay-card"><i class="bi bi-credit-card me-1"></i>Card</span>',
    'Bank Transfer': '<span class="payment-badge pay-bank"><i class="bi bi-bank me-1"></i>Bank Transfer</span>'
  };

  // Initialize UI controls
  initClock();
  initTheme();
  restrictDatePicker();
  
  // Initial Dashboard Render
  setTimeout(() => {
    updateDashboard();
    $('#loading-spinner').css({ opacity: 0, visibility: 'hidden' });
  }, 800);

  // ==========================================
  // 2. HELPER UTILITIES
  // ==========================================

  // Generate Unique ID
  function generateID() {
    return 'TXN-' + Math.random().toString(36).substr(2, 9).toUpperCase();
  }

  // Format Currency
  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  // Format Date for Table display
  function formatDateString(dateStr) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    const dateObj = new Date(dateStr);
    // Correct timezone offsets to avoid day shifting
    const localDateObj = new Date(dateObj.getTime() + dateObj.getTimezoneOffset() * 60000);
    return localDateObj.toLocaleDateString('en-US', options);
  }

  // Digital Clock Widget
  function initClock() {
    const updateTime = () => {
      const now = new Date();
      $('#currentTime').text(now.toLocaleTimeString('en-US', { hour12: true }));
      $('#currentDate').text(now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }));
    };
    updateTime();
    setInterval(updateTime, 1000);
  }

  // Set max date limit in form picker to today
  function restrictDatePicker() {
    const today = new Date().toISOString().split('T')[0];
    $('#expenseDate').attr('max', today);
    $('#filterDateTo').attr('max', today);
  }

  // Animated Numbers Counter
  function animateCounter(elementId, targetValue, isCurrency = false) {
    const $el = $(elementId);
    const startVal = parseFloat($el.text().replace(/[^0-9.-]+/g, "")) || 0;
    const duration = 1000; // ms
    const startTime = performance.now();

    function updateNumber(currentTime) {
      const elapsedTime = currentTime - startTime;
      if (elapsedTime >= duration) {
        $el.text(isCurrency ? formatCurrency(targetValue) : Math.round(targetValue));
        return;
      }
      const progress = elapsedTime / duration;
      // Ease out cubic
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const currentVal = startVal + (targetValue - startVal) * easeProgress;
      $el.text(isCurrency ? formatCurrency(currentVal) : Math.round(currentVal));
      requestAnimationFrame(updateNumber);
    }
    requestAnimationFrame(updateNumber);
  }

  // Toast Notification System
  function showToast(message, type = 'success') {
    const icons = {
      success: 'bi-check-circle-fill text-success',
      info: 'bi-info-circle-fill text-info',
      warning: 'bi-exclamation-triangle-fill text-warning',
      danger: 'bi-slash-circle-fill text-danger'
    };

    const toastHTML = `
      <div class="custom-toast p-3 d-flex align-items-center gap-3" role="alert">
        <div class="fs-4 d-flex"><i class="bi ${icons[type] || icons.success}"></i></div>
        <div class="flex-grow-1 text-start">
          <p class="mb-0 text-white fw-semibold small">${message}</p>
        </div>
        <button type="button" class="btn-close btn-close-white ms-auto small" style="box-shadow:none;"></button>
      </div>
    `;

    const $toast = $(toastHTML);
    $('#toastContainer').append($toast);

    // Trigger Slide-in
    setTimeout(() => $toast.addClass('show'), 50);

    // Auto dismiss after 3 seconds
    const dismissTimer = setTimeout(() => {
      dismissToast($toast);
    }, 3500);

    $toast.find('.btn-close').on('click', function () {
      clearTimeout(dismissTimer);
      dismissToast($toast);
    });
  }

  function dismissToast($toast) {
    $toast.removeClass('show');
    setTimeout(() => $toast.remove(), 400);
  }

  // ==========================================
  // 3. THEME MANAGEMENT
  // ==========================================
  function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    $('html').attr('data-theme', savedTheme);
    $('#themeToggle').prop('checked', savedTheme === 'light');
    
    // Switch listener
    $('#themeToggle').on('change', function () {
      const newTheme = this.checked ? 'light' : 'dark';
      $('html').attr('data-theme', newTheme);
      localStorage.setItem('theme', newTheme);
      updateDashboardCharts(getFilteredExpenses());
    });
  }

  // ==========================================
  // 4. PIPELINE: FILTER, SEARCH & SORT
  // ==========================================
  function getFilteredExpenses() {
    const searchText = $('#filterSearch').val().toLowerCase().trim();
    const catVal = $('#filterCategory').val();
    const payVal = $('#filterPayment').val();
    const fromDate = $('#filterDateFrom').val();
    const toDate = $('#filterDateTo').val();
    const sortVal = $('#filterSort').val();

    let filtered = expenses.filter(item => {
      // Search Title or Category
      const matchesSearch = item.title.toLowerCase().includes(searchText) || 
                            item.category.toLowerCase().includes(searchText);
      
      // Category filter
      const matchesCategory = (catVal === 'All') || (item.category === catVal);
      
      // Payment Filter
      const matchesPayment = (payVal === 'All') || (item.payment === payVal);
      
      // Date filters
      let matchesFromDate = true;
      if (fromDate) {
        matchesFromDate = new Date(item.date) >= new Date(fromDate);
      }
      let matchesToDate = true;
      if (toDate) {
        matchesToDate = new Date(item.date) <= new Date(toDate);
      }

      return matchesSearch && matchesCategory && matchesPayment && matchesFromDate && matchesToDate;
    });

    // Sorting
    filtered.sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      
      if (sortVal === 'newest') return dateB - dateA;
      if (sortVal === 'oldest') return dateA - dateB;
      if (sortVal === 'highest') return b.amount - a.amount;
      if (sortVal === 'lowest') return a.amount - b.amount;
      return 0;
    });

    return filtered;
  }

  // ==========================================
  // 5. VIEW RENDERING (TABLE & COMPONENT UPDATES)
  // ==========================================
  function updateDashboard() {
    const filtered = getFilteredExpenses();
    renderSummaryCards();
    renderTable(filtered);
    updateDashboardCharts(filtered);
    renderMonthlySnapshots();
  }

  // Render main summary metrics
  function renderSummaryCards() {
    const todayStr = new Date().toISOString().split('T')[0];
    const thisMonthPrefix = new Date().toISOString().substring(0, 7); // "YYYY-MM"

    let total = 0;
    let todayTotal = 0;
    let monthTotal = 0;

    expenses.forEach(item => {
      total += item.amount;
      if (item.date === todayStr) {
        todayTotal += item.amount;
      }
      if (item.date.startsWith(thisMonthPrefix)) {
        monthTotal += item.amount;
      }
    });

    // Animate Number updates
    animateCounter('#cardTotalExpenses', total, true);
    animateCounter('#cardTodayExpenses', todayTotal, true);
    animateCounter('#cardMonthExpenses', monthTotal, true);
    animateCounter('#cardTransactionCount', expenses.length, false);

    // Decorative static contexts comparison
    const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    let yesterdayTotal = expenses.reduce((sum, item) => item.date === yesterdayStr ? sum + item.amount : sum, 0);
    
    if (yesterdayTotal > 0) {
      const diff = ((todayTotal - yesterdayTotal) / yesterdayTotal) * 100;
      if (diff > 0) {
        $('#statTodaySubtext').html(`<span class="text-danger"><i class="bi bi-arrow-up-right me-1"></i>+${diff.toFixed(0)}%</span> vs. yesterday`);
      } else if (diff < 0) {
        $('#statTodaySubtext').html(`<span class="text-success"><i class="bi bi-arrow-down-left me-1"></i>${diff.toFixed(0)}%</span> vs. yesterday`);
      } else {
        $('#statTodaySubtext').html(`Equal to yesterday`);
      }
    } else {
      $('#statTodaySubtext').text(`Today vs. yesterday`);
    }
  }

  // Render tabular list
  function renderTable(dataList) {
    const $body = $('#expenseListBody');
    $body.empty();
    
    $('#badgeFilteredCount').text(`${dataList.length} items`);

    if (dataList.length === 0) {
      $('#tableEmptyState').removeClass('d-none');
      return;
    } else {
      $('#tableEmptyState').addClass('d-none');
    }

    dataList.forEach((item, index) => {
      const categoryIcon = categoryIcons[item.category] || '';
      const categoryClass = 'cat-' + item.category.toLowerCase();
      
      const row = `
        <tr class="table-row-item align-middle">
          <td class="font-monospace text-muted" style="font-size:0.75rem;">${item.id}</td>
          <td>${formatDateString(item.date)}</td>
          <td>
            <div class="fw-semibold text-white-hover text-truncate" style="max-width: 180px;" title="${item.title}">
              ${item.title}
            </div>
          </td>
          <td>
            <span class="category-badge ${categoryClass}">
              <span>${categoryIcon}</span>${item.category}
            </span>
          </td>
          <td class="fw-bold text-white font-heading">${formatCurrency(item.amount)}</td>
          <td>${paymentBadges[item.payment] || item.payment}</td>
          <td>
            <div class="text-muted text-truncate small" style="max-width: 120px;" title="${item.notes || 'None'}">
              ${item.notes || '<span class="opacity-25">-</span>'}
            </div>
          </td>
          <td class="text-end">
            <div class="d-inline-flex gap-1">
              <button class="btn btn-action btn-action-edit" data-id="${item.id}" title="Edit Expense">
                <i class="bi bi-pencil-square"></i>
              </button>
              <button class="btn btn-action btn-action-delete" data-id="${item.id}" title="Delete Expense">
                <i class="bi bi-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
      $body.append(row);
    });

    // Wire actions
    $('.btn-action-edit').on('click', function () {
      handleEditTrigger($(this).data('id'));
    });

    $('.btn-action-delete').on('click', function () {
      handleDeleteTrigger($(this).data('id'));
    });
  }

  // Render sidebar monthly list snapshot
  function renderMonthlySnapshots() {
    const $container = $('#statsSnapshotsContainer');
    $container.empty();

    if (expenses.length === 0) {
      $container.html('<div class="col-12 text-center text-muted py-3 small">No data recorded yet</div>');
      return;
    }

    // Group categories sum
    const categoriesMap = {};
    expenses.forEach(item => {
      categoriesMap[item.category] = (categoriesMap[item.category] || 0) + item.amount;
    });

    // Sort categories by expenditure size
    const topCategories = Object.keys(categoriesMap).map(cat => ({
      name: cat,
      amount: categoriesMap[cat]
    })).sort((a,b) => b.amount - a.amount).slice(0, 3);

    topCategories.forEach(item => {
      const emoji = categoryIcons[item.name] || '';
      const totalCost = expenses.reduce((s, x) => s + x.amount, 0);
      const percentage = totalCost > 0 ? ((item.amount / totalCost) * 100).toFixed(0) : 0;
      
      const snippet = `
        <div class="col-12 col-sm-4 col-lg-12">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="small text-secondary fw-semibold">${emoji} ${item.name}</span>
            <span class="small text-white font-heading">${formatCurrency(item.amount)} (${percentage}%)</span>
          </div>
          <div class="progress bg-secondary bg-opacity-10" style="height: 6px; border-radius:10px;">
            <div class="progress-bar" role="progressbar" style="width: ${percentage}%; background-color: var(--color-primary); border-radius:10px;" aria-valuenow="${percentage}" aria-valuemin="0" aria-valuemax="100"></div>
          </div>
        </div>
      `;
      $container.append(snippet);
    });
  }

  // ==========================================
  // 6. CHARTS INITIALIZATION & UPDATES
  // ==========================================
  function updateDashboardCharts(filteredList) {
    const activeTheme = $('html').attr('data-theme') || 'dark';
    const textThemeColor = activeTheme === 'dark' ? '#b6adcf' : '#475569';
    const gridBorderColor = activeTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';

    // A. Categories Pie Chart
    const categoriesLabels = [];
    const categoriesTotals = [];
    const categoriesBackgrounds = {
      'Food': '#f97316',
      'Transport': '#3b82f6',
      'Rent': '#10b981',
      'Shopping': '#ec4899',
      'Medical': '#06b6d4',
      'Entertainment': '#a855f7',
      'Education': '#6366f1',
      'Business': '#14b8a6',
      'Gifts': '#f43f5e',
      'Others': '#9ca3af'
    };
    const categoriesColors = [];

    const categorySummary = {};
    filteredList.forEach(item => {
      categorySummary[item.category] = (categorySummary[item.category] || 0) + item.amount;
    });

    Object.keys(categorySummary).forEach(cat => {
      categoriesLabels.push(cat);
      categoriesTotals.push(categorySummary[cat]);
      categoriesColors.push(categoriesBackgrounds[cat] || '#8b5cf6');
    });

    if (charts.category) {
      charts.category.destroy();
    }

    const pieCtx = document.getElementById('categoryChart').getContext('2d');
    if (categoriesTotals.length === 0) {
      // Render Empty state in chart container
      const emptyPie = new Chart(pieCtx, {
        type: 'pie',
        data: {
          labels: ['No Data'],
          datasets: [{
            data: [1],
            backgroundColor: [activeTheme === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: true, position: 'bottom', labels: { color: textThemeColor } },
            tooltip: { enabled: false }
          }
        }
      });
      charts.category = emptyPie;
    } else {
      charts.category = new Chart(pieCtx, {
        type: 'pie',
        data: {
          labels: categoriesLabels,
          datasets: [{
            data: categoriesTotals,
            backgroundColor: categoriesColors,
            borderColor: activeTheme === 'dark' ? 'rgba(26, 21, 48, 0.8)' : '#ffffff',
            borderWidth: 2,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'bottom',
              labels: {
                color: textThemeColor,
                font: { family: 'Inter', size: 11 },
                boxWidth: 12
              }
            },
            tooltip: {
              callbacks: {
                label: function (context) {
                  const val = context.raw;
                  return ` ${context.label}: ${formatCurrency(val)}`;
                }
              }
            }
          }
        }
      });
    }

    // B. Monthly Trend Bar Chart
    // Group by month-year
    const monthlySummary = {};
    expenses.forEach(item => {
      const monthStr = item.date.substring(0, 7); // "YYYY-MM"
      monthlySummary[monthStr] = (monthlySummary[monthStr] || 0) + item.amount;
    });

    // Sort months chronologically
    const sortedMonths = Object.keys(monthlySummary).sort();
    const latestMonths = sortedMonths.slice(-6); // Last 6 recorded months
    const monthlyLabels = latestMonths.map(m => {
      const d = new Date(m + "-02"); // Add offset to avoid shifting
      return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    });
    const monthlyData = latestMonths.map(m => monthlySummary[m]);

    if (charts.monthly) {
      charts.monthly.destroy();
    }

    const barCtx = document.getElementById('monthlyChart').getContext('2d');
    charts.monthly = new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: monthlyLabels.length > 0 ? monthlyLabels : ['No Data'],
        datasets: [{
          label: 'Total Expenses',
          data: monthlyData.length > 0 ? monthlyData : [0],
          backgroundColor: 'rgba(139, 92, 246, 0.75)',
          hoverBackgroundColor: 'rgba(139, 92, 246, 0.95)',
          borderRadius: 6,
          borderWidth: 0,
          barThickness: 24
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (context) {
                return ` Total: ${formatCurrency(context.raw)}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textThemeColor, font: { family: 'Inter', size: 10 } }
          },
          y: {
            grid: { color: gridBorderColor },
            border: { dash: [4, 4] },
            ticks: {
              color: textThemeColor,
              font: { family: 'Inter', size: 10 },
              callback: function (value) {
                return '$' + value;
              }
            }
          }
        }
      }
    });
  }

  // ==========================================
  // 7. FORM SUBMISSION (CREATE & UPDATE)
  // ==========================================
  $('#expenseForm').on('submit', function (e) {
    e.preventDefault();

    const form = this;
    const titleVal = $('#expenseTitle').val().trim();
    const categoryVal = $('#expenseCategory').val();
    const amountVal = parseFloat($('#expenseAmount').val());
    const dateVal = $('#expenseDate').val();
    const paymentVal = $('#expensePayment').val();
    const notesVal = $('#expenseNotes').val().trim();

    // Reset validation triggers
    $(form).removeClass('was-validated');

    // Validation checks
    let isValid = true;
    
    if (!titleVal) isValid = false;
    if (!categoryVal) isValid = false;
    if (isNaN(amountVal) || amountVal <= 0) isValid = false;
    if (!dateVal) {
      isValid = false;
    } else {
      const today = new Date().toISOString().split('T')[0];
      if (dateVal > today) {
        isValid = false;
        showToast("Error: Date cannot be in the future.", "warning");
      }
    }
    if (!paymentVal) isValid = false;

    if (!isValid) {
      $(form).addClass('was-validated');
      return;
    }

    const payload = {
      title: titleVal,
      category: categoryVal,
      amount: amountVal,
      date: dateVal,
      payment: paymentVal,
      notes: notesVal
    };

    if (editId) {
      // Update action
      const idx = expenses.findIndex(item => item.id === editId);
      if (idx !== -1) {
        // Keep ID
        payload.id = editId;
        expenses[idx] = payload;
        showToast("Expense updated successfully!", "success");
      }
      
      // Reset Edit Mode states
      editId = null;
      $('#formHeaderTitle').html('<i class="bi bi-plus-circle text-primary fs-5"></i>Add Expense');
      $('#btnSubmitForm').html('<i class="bi bi-plus-lg me-1"></i> Add Expense');
    } else {
      // Create action
      payload.id = generateID();
      expenses.push(payload);
      showToast("Expense added successfully!", "success");
    }

    // Sync Storage & Refresh views
    localStorage.setItem('expenses', JSON.stringify(expenses));
    form.reset();
    $(form).removeClass('was-validated');
    
    updateDashboard();
  });

  // Clear Form Event
  $('#btnClearForm').on('click', function () {
    const form = $('#expenseForm')[0];
    form.reset();
    $('#expenseForm').removeClass('was-validated');
    
    if (editId) {
      editId = null;
      $('#formHeaderTitle').html('<i class="bi bi-plus-circle text-primary fs-5"></i>Add Expense');
      $('#btnSubmitForm').html('<i class="bi bi-plus-lg me-1"></i> Add Expense');
    }
  });

  // Edit Trigger Click
  function handleEditTrigger(id) {
    const item = expenses.find(x => x.id === id);
    if (!item) return;

    editId = id;
    $('#expenseTitle').val(item.title);
    $('#expenseCategory').val(item.category);
    $('#expenseAmount').val(item.amount);
    $('#expenseDate').val(item.date);
    $('#expensePayment').val(item.payment);
    $('#expenseNotes').val(item.notes);

    // Update form header visual titles
    $('#formHeaderTitle').html('<i class="bi bi-pencil-square text-success fs-5"></i>Edit Expense');
    $('#btnSubmitForm').html('<i class="bi bi-check-lg me-1"></i> Save Changes');

    // Smooth scroll page focus back to form inputs
    $('html, body').animate({
      scrollTop: $("#expenseForm").offset().top - 120
    }, 400);
  }

  // ==========================================
  // 8. DELETION HANDLERS
  // ==========================================
  function handleDeleteTrigger(id) {
    deleteId = id;
    const myModal = new bootstrap.Modal(document.getElementById('deleteConfirmModal'));
    myModal.show();
  }

  // Modal Confirm Delete Click
  $('#btnConfirmDelete').on('click', function () {
    if (!deleteId) return;

    expenses = expenses.filter(item => item.id !== deleteId);
    localStorage.setItem('expenses', JSON.stringify(expenses));
    
    // Dismiss active modal
    const modalElement = document.getElementById('deleteConfirmModal');
    const modalInstance = bootstrap.Modal.getInstance(modalElement);
    modalInstance.hide();
    
    showToast("Expense deleted successfully!", "danger");
    updateDashboard();
    
    // Clear state
    deleteId = null;
  });

  // ==========================================
  // 9. SEARCH & FILTER TRIGGERS
  // ==========================================
  $('#filterSearch').on('input', updateDashboard);
  $('#filterCategory').on('change', updateDashboard);
  $('#filterPayment').on('change', updateDashboard);
  $('#filterDateFrom').on('change', updateDashboard);
  $('#filterDateTo').on('change', updateDashboard);
  $('#filterSort').on('change', updateDashboard);

  // Reset filter values back to initial states
  $('#btnResetFilters').on('click', function () {
    $('#filterSearch').val('');
    $('#filterCategory').val('All');
    $('#filterPayment').val('All');
    $('#filterDateFrom').val('');
    $('#filterDateTo').val('');
    $('#filterSort').val('newest');
    updateDashboard();
    showToast("Filters reset successfully", "info");
  });

  // ==========================================
  // 10. EXPORT DATABASE (CSV DOWNLOAD)
  // ==========================================
  $('#btnExportCSV').on('click', function () {
    const list = getFilteredExpenses();
    if (list.length === 0) {
      showToast("Cannot export: No records match your current filters.", "warning");
      return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    
    // Headers list
    csvContent += "Transaction ID,Date,Title,Category,Amount ($),Payment Method,Notes\r\n";
    
    // Lines list
    list.forEach(item => {
      // Escape columns containing commas/quotes
      const cleanTitle = `"${item.title.replace(/"/g, '""')}"`;
      const cleanNotes = `"${(item.notes || '').replace(/"/g, '""')}"`;
      const line = `${item.id},${item.date},${cleanTitle},${item.category},${item.amount.toFixed(2)},${item.payment},${cleanNotes}`;
      csvContent += line + "\r\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `expenses_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link); // Required for FF
    link.click();
    document.body.removeChild(link);

    showToast("CSV exported successfully!", "success");
  });

  // ==========================================
  // 11. SCROLL ACTIONS
  // ==========================================
  $(window).scroll(function () {
    if ($(this).scrollTop() > 300) {
      $('#back-to-top').addClass('show');
    } else {
      $('#back-to-top').removeClass('show');
    }
  });

  $('#back-to-top').click(function () {
    $('html, body').animate({ scrollTop: 0 }, 600);
    return false;
  });
});
