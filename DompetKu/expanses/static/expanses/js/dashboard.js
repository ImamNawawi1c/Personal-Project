/* ==========================================================================
   DompetKu — Interactive Dashboard Controller
   ========================================================================== */

(function () {
    "use strict";

    // ---------- Helpers ----------
    function formatRupiah(num) {
        const val = Math.round(Number(num) || 0);
        const sign = val < 0 ? "-" : "";
        return sign + "Rp " + Math.abs(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }

    function formatDigitsOnly(str) {
        const clean = String(str || "").replace(/\D/g, "");
        if (!clean) return "";
        return parseInt(clean, 10).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }

    function parseFormattedNumber(str) {
        const clean = String(str || "").replace(/\D/g, "");
        return clean ? parseInt(clean, 10) : 0;
    }

    function isDarkTheme() {
        return document.documentElement.getAttribute("data-theme") === "dark";
    }

    // ---------- Parse Chart Data ----------
    const chartDataEl = document.getElementById("dompetku-chart-data");
    const chartData = chartDataEl ? JSON.parse(chartDataEl.textContent) : null;

    // ---------- Count-Up Animation on KPI Numbers ----------
    function animateCountUps() {
        const els = document.querySelectorAll("[data-countup]");
        els.forEach((el) => {
            const target = parseInt(el.dataset.countup, 10);
            if (!target || target === 0) return;

            const duration = 650;
            const start = performance.now();
            function tick(now) {
                const progress = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                el.textContent = formatRupiah(Math.round(target * eased));
                if (progress < 1) {
                    requestAnimationFrame(tick);
                } else {
                    el.textContent = formatRupiah(target);
                }
            }
            requestAnimationFrame(tick);
        });
    }

    // ---------- Animate Category & Wallet Progress Bars ----------
    function animateProgressBars() {
        requestAnimationFrame(() => {
            document.querySelectorAll(".cat-progress-fill, .wallet-progress-fill").forEach((bar) => {
                const pct = parseFloat(bar.dataset.width || "0");
                bar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
            });
        });
    }

    // ---------- Theme Switcher ----------
    let trendChart = null;
    let categoryChart = null;
    let currentTrendRange = "7d";
    let currentChartType = "bar";

    const themeToggle = document.getElementById("themeToggle");
    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            const next = isDarkTheme() ? "light" : "dark";
            document.documentElement.setAttribute("data-theme", next);
            localStorage.setItem("dompetku_theme", next);
            rebuildCharts();
        });
    }

    // ---------- Charts (Chart.js) ----------
    function getChartColors() {
        const dark = isDarkTheme();
        return {
            grid: dark ? "rgba(148, 163, 184, 0.14)" : "rgba(37, 99, 235, 0.09)",
            tick: dark ? "#94a3b8" : "#64748b",
            tooltipBg: dark ? "#0b1528" : "#0f172a",
            barStart: dark ? "#38bdf8" : "#2563eb",
            barEnd: dark ? "#2563eb" : "#0ea5e9",
            lineColor: dark ? "#38bdf8" : "#2563eb",
            donutEmpty: dark ? "#1e355e" : "#e2ecfc",
        };
    }

    function renderTrendChart() {
        const canvas = document.getElementById("trendChart");
        if (!canvas || !chartData || typeof Chart === "undefined") return;

        const ctx = canvas.getContext("2d");
        const colors = getChartColors();
        const dataset = currentTrendRange === "7d" ? chartData.trend7d : chartData.trendPeriod;

        const subtitleEl = document.getElementById("trendSubtitle");
        if (subtitleEl) {
            subtitleEl.textContent =
                currentTrendRange === "7d"
                    ? "Aktivitas pengeluaran 7 hari terakhir"
                    : `Ringkasan ${chartData.trendPeriod.title.toLowerCase()}`;
        }

        if (trendChart) {
            trendChart.destroy();
        }

        const gradient = ctx.createLinearGradient(0, 0, 0, 290);
        if (currentChartType === "line") {
            gradient.addColorStop(0, "rgba(37, 99, 235, 0.35)");
            gradient.addColorStop(1, "rgba(14, 165, 233, 0.01)");
        } else {
            gradient.addColorStop(0, colors.barStart);
            gradient.addColorStop(1, colors.barEnd);
        }

        trendChart = new Chart(ctx, {
            type: currentChartType,
            data: {
                labels: dataset.labels,
                datasets: [
                    {
                        label: "Pengeluaran",
                        data: dataset.values,
                        backgroundColor: gradient,
                        borderColor: colors.lineColor,
                        borderWidth: currentChartType === "line" ? 2.6 : 0,
                        borderRadius: currentChartType === "bar" ? 8 : 0,
                        borderSkipped: false,
                        fill: currentChartType === "line",
                        tension: 0.36,
                        pointRadius: currentChartType === "line" ? 4 : 0,
                        pointHoverRadius: 6,
                        pointBackgroundColor: colors.lineColor,
                        pointBorderColor: "#fff",
                        pointBorderWidth: 2,
                        maxBarThickness: 38,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: colors.tooltipBg,
                        titleFont: { family: "Plus Jakarta Sans", weight: "700", size: 12 },
                        bodyFont: { family: "Plus Jakarta Sans", weight: "600", size: 13 },
                        padding: 12,
                        cornerRadius: 10,
                        displayColors: false,
                        callbacks: {
                            label: (context) => formatRupiah(context.parsed.y),
                        },
                    },
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: colors.tick,
                            font: { family: "Plus Jakarta Sans", size: 11, weight: "600" },
                            maxRotation: 0,
                            autoSkip: true,
                            maxTicksLimit: 8,
                        },
                    },
                    y: {
                        beginAtZero: true,
                        border: { display: false },
                        grid: { color: colors.grid },
                        ticks: {
                            color: colors.tick,
                            font: { family: "Plus Jakarta Sans", size: 11, weight: "600" },
                            callback: (val) => {
                                if (val >= 1000000) return "Rp " + (val / 1000000).toFixed(1) + "jt";
                                if (val >= 1000) return "Rp " + Math.round(val / 1000) + "rb";
                                return "Rp " + val;
                            },
                        },
                    },
                },
            },
        });
    }

    function renderCategoryChart() {
        const canvas = document.getElementById("categoryChart");
        if (!canvas || !chartData || typeof Chart === "undefined") return;

        const colors = getChartColors();
        const nonZero = chartData.categories.filter((c) => c.total > 0);
        const hasData = nonZero.length > 0;

        if (categoryChart) {
            categoryChart.destroy();
        }

        categoryChart = new Chart(canvas.getContext("2d"), {
            type: "doughnut",
            data: {
                labels: hasData ? nonZero.map((c) => c.label) : ["Belum ada data"],
                datasets: [
                    {
                        data: hasData ? nonZero.map((c) => c.total) : [1],
                        backgroundColor: hasData ? nonZero.map((c) => c.color) : [colors.donutEmpty],
                        borderWidth: 0,
                        hoverOffset: hasData ? 8 : 0,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "72%",
                onClick: (_evt, elements) => {
                    if (!hasData || !elements.length) return;
                    const idx = elements[0].index;
                    const clickedCat = nonZero[idx];
                    if (clickedCat) {
                        toggleCategoryFilter(clickedCat.code);
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        enabled: hasData,
                        backgroundColor: colors.tooltipBg,
                        padding: 10,
                        cornerRadius: 10,
                        callbacks: {
                            label: (context) => {
                                const item = nonZero[context.dataIndex];
                                return ` ${formatRupiah(item.total)} (${item.percentage}%)`;
                            },
                        },
                    },
                },
            },
        });
    }

    function rebuildCharts() {
        renderTrendChart();
        renderCategoryChart();
    }

    // Trend toggle buttons
    document.querySelectorAll("[data-trend-range]").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("[data-trend-range]").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            currentTrendRange = btn.dataset.trendRange;
            renderTrendChart();
        });
    });

    document.querySelectorAll("[data-chart-type]").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("[data-chart-type]").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            currentChartType = btn.dataset.chartType;
            renderTrendChart();
        });
    });

    // ---------- Interactive Filtering, Search & Sorting ----------
    let activeCategory = "all";
    let searchQuery = "";
    let sortMode = "newest";

    const expenseListEl = document.getElementById("expenseList");
    const searchInput = document.getElementById("searchInput");
    const sortSelect = document.getElementById("sortSelect");
    const filterPills = document.querySelectorAll(".filter-pill");
    const catBarItems = document.querySelectorAll(".cat-bar-item");
    const resetCatFilterBtn = document.getElementById("resetCatFilterBtn");
    const clearAllFiltersBtn = document.getElementById("clearAllFiltersBtn");
    const filterEmptyState = document.getElementById("filterEmptyState");
    const visibleCountEl = document.getElementById("visibleCount");
    const visibleTotalEl = document.getElementById("visibleTotal");
    const donutCenterLabel = document.getElementById("donutCenterLabel");
    const donutCenterValue = document.getElementById("donutCenterValue");
    const defaultDonutTotal = donutCenterValue ? donutCenterValue.textContent : "Rp 0";

    function syncCategoryUI() {
        filterPills.forEach((pill) => {
            pill.classList.toggle("active", pill.dataset.category === activeCategory);
        });

        let selectedBar = null;
        catBarItems.forEach((item) => {
            const isActive = item.dataset.catCode === activeCategory;
            item.classList.toggle("active", isActive);
            if (isActive) selectedBar = item;
        });

        if (resetCatFilterBtn) {
            resetCatFilterBtn.classList.toggle("hidden", activeCategory === "all");
        }

        if (donutCenterLabel && donutCenterValue) {
            if (selectedBar) {
                donutCenterLabel.textContent = selectedBar.dataset.catLabel;
                donutCenterValue.textContent = selectedBar.dataset.catTotal;
            } else {
                donutCenterLabel.textContent = "Total";
                donutCenterValue.textContent = defaultDonutTotal;
            }
        }
    }

    function applyFiltersAndSort() {
        syncCategoryUI();
        if (!expenseListEl) return;

        const rows = Array.from(expenseListEl.querySelectorAll(".expense-row"));
        const q = searchQuery.trim().toLowerCase();

        // Sort DOM nodes
        rows.sort((a, b) => {
            const amountA = parseInt(a.dataset.amount, 10) || 0;
            const amountB = parseInt(b.dataset.amount, 10) || 0;
            const dateA = a.dataset.date || "";
            const dateB = b.dataset.date || "";
            const idA = parseInt(a.dataset.id, 10) || 0;
            const idB = parseInt(b.dataset.id, 10) || 0;

            if (sortMode === "highest") return amountB - amountA || idB - idA;
            if (sortMode === "lowest") return amountA - amountB || idB - idA;
            if (sortMode === "oldest") return dateA.localeCompare(dateB) || idA - idB;
            return dateB.localeCompare(dateA) || idB - idA;
        });

        let shown = 0;
        let sumShown = 0;

        rows.forEach((row) => {
            expenseListEl.appendChild(row);
            const matchesCat = activeCategory === "all" || row.dataset.category === activeCategory;
            const matchesQuery = !q || (row.dataset.search || "").includes(q);
            const visible = matchesCat && matchesQuery;
            row.classList.toggle("hidden", !visible);
            if (visible) {
                shown += 1;
                sumShown += parseInt(row.dataset.amount, 10) || 0;
            }
        });

        if (visibleCountEl) visibleCountEl.textContent = shown;
        if (visibleTotalEl) visibleTotalEl.textContent = formatRupiah(sumShown);
        if (filterEmptyState) {
            filterEmptyState.classList.toggle("hidden", shown > 0);
        }
    }

    function toggleCategoryFilter(catCode) {
        activeCategory = activeCategory === catCode ? "all" : catCode;
        applyFiltersAndSort();
    }

    filterPills.forEach((pill) => {
        pill.addEventListener("click", () => {
            activeCategory = pill.dataset.category;
            applyFiltersAndSort();
        });
    });

    catBarItems.forEach((item) => {
        item.addEventListener("click", () => {
            toggleCategoryFilter(item.dataset.catCode);
        });
    });

    document.querySelectorAll("[data-filter-category]").forEach((card) => {
        card.addEventListener("click", () => {
            toggleCategoryFilter(card.dataset.filterCategory);
            if (expenseListEl) {
                expenseListEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
            }
        });
    });

    if (resetCatFilterBtn) {
        resetCatFilterBtn.addEventListener("click", () => {
            activeCategory = "all";
            applyFiltersAndSort();
        });
    }

    if (clearAllFiltersBtn) {
        clearAllFiltersBtn.addEventListener("click", () => {
            activeCategory = "all";
            searchQuery = "";
            if (searchInput) searchInput.value = "";
            applyFiltersAndSort();
        });
    }

    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            searchQuery = e.target.value;
            applyFiltersAndSort();
        });
    }

    if (sortSelect) {
        sortSelect.addEventListener("change", (e) => {
            sortMode = e.target.value;
            applyFiltersAndSort();
        });
    }

    // ---------- Modals (Add / Edit / Wallet / Delete) ----------
    const expenseModal = document.getElementById("expenseModal");
    const walletModal = document.getElementById("walletModal");
    const deleteModal = document.getElementById("deleteModal");
    const expenseForm = document.getElementById("expenseForm");
    const deleteForm = document.getElementById("deleteForm");
    const modalTitle = document.getElementById("expenseModalTitle");
    const modalSub = document.getElementById("expenseModalSub");
    const submitBtn = document.getElementById("expenseSubmitBtn");
    const titleInput = document.getElementById("id_title");
    const amountInput = document.getElementById("id_amount");
    const dateInput = document.getElementById("id_date");
    const noteInput = document.getElementById("id_note");
    const incomeAmountInput = document.getElementById("id_income_amount");
    const targetBalanceInput = document.getElementById("id_target_balance");

    function openModal(modal) {
        if (!modal) return;
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
    }

    function closeAllModals() {
        [expenseModal, walletModal, deleteModal].forEach((m) => {
            if (!m) return;
            m.classList.remove("open");
            m.setAttribute("aria-hidden", "true");
        });
        document.body.style.overflow = "";
    }

    function switchWalletTab(tabName) {
        document.querySelectorAll("[data-wallet-tab]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.walletTab === tabName);
        });
        document.querySelectorAll("[data-wallet-pane]").forEach((pane) => {
            pane.classList.toggle("active", pane.dataset.walletPane === tabName);
        });
        if (tabName === "add" && incomeAmountInput) {
            setTimeout(() => incomeAmountInput.focus(), 60);
        } else if (tabName === "adjust" && targetBalanceInput) {
            setTimeout(() => targetBalanceInput.focus(), 60);
        }
    }

    function openWalletModal(initialTab) {
        if (!walletModal) return;
        switchWalletTab(initialTab || "add");
        openModal(walletModal);
    }

    document.querySelectorAll("[data-open-wallet]").forEach((btn) => {
        btn.addEventListener("click", () => {
            openWalletModal(btn.dataset.openWallet);
        });
    });

    document.querySelectorAll("[data-wallet-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
            switchWalletTab(btn.dataset.walletTab);
        });
    });

    // Wallet History Filter (Semua / Uang Masuk / Pengeluaran)
    const historyFilterBtns = document.querySelectorAll("[data-history-filter]");
    const walletHistoryList = document.getElementById("walletHistoryList");
    const walletHistoryEmpty = document.getElementById("walletHistoryEmpty");
    historyFilterBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const filter = btn.dataset.historyFilter;
            historyFilterBtns.forEach((b) => b.classList.toggle("active", b === btn));
            if (!walletHistoryList) return;
            let visibleCount = 0;
            walletHistoryList.querySelectorAll(".income-history-row").forEach((row) => {
                const match = filter === "all" || row.dataset.historyType === filter;
                row.classList.toggle("hidden", !match);
                if (match) visibleCount += 1;
            });
            if (walletHistoryEmpty) {
                walletHistoryEmpty.classList.toggle("hidden", visibleCount > 0);
            }
        });
    });

    function openCreateModal() {
        if (!expenseForm) return;
        expenseForm.action = expenseForm.dataset.createUrl;
        modalTitle.textContent = "Catat Pengeluaran";
        modalSub.textContent = "Isi detail pengeluaran harianmu di bawah ini.";
        submitBtn.textContent = "Simpan Pengeluaran";

        titleInput.value = "";
        amountInput.value = "";
        dateInput.value = expenseForm.dataset.today || "";
        noteInput.value = "";

        const firstRadio = expenseForm.querySelector('input[name="category"]');
        if (firstRadio) firstRadio.checked = true;

        openModal(expenseModal);
        setTimeout(() => titleInput.focus(), 80);
    }

    function openEditModal(row, updateUrl) {
        if (!expenseForm || !row) return;
        expenseForm.action = updateUrl;
        modalTitle.textContent = "Edit Pengeluaran";
        modalSub.textContent = "Perbarui informasi catatan pengeluaran ini.";
        submitBtn.textContent = "Simpan Perubahan";

        titleInput.value = row.dataset.title || "";
        amountInput.value = formatDigitsOnly(row.dataset.amount || "");
        dateInput.value = row.dataset.date || "";
        noteInput.value = row.dataset.note || "";

        const catRadio = expenseForm.querySelector(`input[name="category"][value="${row.dataset.category}"]`);
        if (catRadio) catRadio.checked = true;

        openModal(expenseModal);
        setTimeout(() => titleInput.focus(), 80);
    }

    // Bind open create triggers
    ["openAddBtn", "quickAddTodayBtn", "emptyAddBtn", "fabAddBtn"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", openCreateModal);
    });

    // Bind edit buttons
    document.querySelectorAll(".edit-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const row = btn.closest(".expense-row");
            openEditModal(row, btn.dataset.updateUrl);
        });
    });

    // Bind delete buttons (hanya yang memakai modal konfirmasi)
    document.querySelectorAll(".delete-btn[data-delete-url]").forEach((btn) => {
        btn.addEventListener("click", () => {
            if (!deleteForm) return;
            deleteForm.action = btn.dataset.deleteUrl;
            const desc = document.getElementById("deleteModalDesc");
            if (desc) {
                desc.textContent = "Catatan ";
                const strong = document.createElement("strong");
                strong.textContent = btn.dataset.title || "";
                desc.appendChild(strong);
                desc.appendChild(
                    document.createTextNode(` (${btn.dataset.amount || ""}) akan dihapus permanen.`)
                );
            }
            openModal(deleteModal);
        });
    });

    // Close modal triggers
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", closeAllModals);
    });

    [expenseModal, walletModal, deleteModal].forEach((backdrop) => {
        if (!backdrop) return;
        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) closeAllModals();
        });
    });

    // ---------- Interactive Form Helpers (Rupiah & Quick Chips) ----------
    [amountInput, incomeAmountInput, targetBalanceInput].forEach((inp) => {
        if (!inp) return;
        inp.addEventListener("input", () => {
            inp.value = formatDigitsOnly(inp.value);
        });
    });

    document.querySelectorAll("[data-add-amount]").forEach((chip) => {
        chip.addEventListener("click", () => {
            const add = parseInt(chip.dataset.addAmount, 10) || 0;
            const current = parseFormattedNumber(amountInput.value);
            amountInput.value = formatDigitsOnly(current + add);
            amountInput.focus();
        });
    });

    document.querySelectorAll("[data-set-target][data-add-val]").forEach((chip) => {
        chip.addEventListener("click", () => {
            const targetEl = document.getElementById(chip.dataset.setTarget);
            if (!targetEl) return;
            const add = parseInt(chip.dataset.addVal, 10) || 0;
            const current = parseFormattedNumber(targetEl.value);
            targetEl.value = formatDigitsOnly(current + add);
            targetEl.focus();
        });
    });

    document.querySelectorAll("[data-set-exact][data-val]").forEach((chip) => {
        chip.addEventListener("click", () => {
            const targetEl = document.getElementById(chip.dataset.setExact);
            if (!targetEl) return;
            targetEl.value = formatDigitsOnly(chip.dataset.val);
            targetEl.focus();
        });
    });

    document.querySelectorAll("[data-clear-target]").forEach((chip) => {
        chip.addEventListener("click", () => {
            const targetEl = document.getElementById(chip.dataset.clearTarget);
            if (!targetEl) return;
            targetEl.value = "";
            targetEl.focus();
        });
    });

    const resetAmountBtn = document.querySelector("[data-reset-amount]");
    if (resetAmountBtn && amountInput) {
        resetAmountBtn.addEventListener("click", () => {
            amountInput.value = "";
            amountInput.focus();
        });
    }

    document.querySelectorAll("[data-set-date]").forEach((btn) => {
        btn.addEventListener("click", () => {
            if (dateInput) dateInput.value = btn.dataset.setDate;
        });
    });

    document.querySelectorAll("[data-date-target][data-date-val]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const targetEl = document.getElementById(btn.dataset.dateTarget);
            if (targetEl) targetEl.value = btn.dataset.dateVal;
        });
    });

    // ---------- Keyboard Shortcuts ----------
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeAllModals();
            return;
        }

        const tag = (e.target.tagName || "").toLowerCase();
        const isTyping = tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable;
        if (isTyping) return;

        if (e.key === "n" || e.key === "N") {
            e.preventDefault();
            openCreateModal();
        } else if (e.key === "u" || e.key === "U") {
            e.preventDefault();
            openWalletModal("add");
        } else if (e.key === "/" && searchInput) {
            e.preventDefault();
            searchInput.focus();
        }
    });

    // ---------- Toast Auto-Dismiss ----------
    document.querySelectorAll(".toast").forEach((toast) => {
        const closeBtn = toast.querySelector(".toast-close");
        const dismiss = () => {
            toast.classList.add("toast-out");
            setTimeout(() => toast.remove(), 260);
        };
        if (closeBtn) closeBtn.addEventListener("click", dismiss);
        setTimeout(dismiss, 4600);
    });

    // ---------- Boot ----------
    window.addEventListener("DOMContentLoaded", () => {
        animateCountUps();
        animateProgressBars();
        rebuildCharts();
    });

    // Fallback if Chart.js finishes loading slightly after DOMContentLoaded
    window.addEventListener("load", () => {
        if (!trendChart || !categoryChart) {
            rebuildCharts();
        }
    });
})();
