// DOM Elements
const dashboard = document.getElementById('dashboard');
const addPetBtn = document.getElementById('addPetBtn');
const addPetModal = document.getElementById('addPetModal');
const logModal = document.getElementById('logModal');
const addPetForm = document.getElementById('addPetForm');
const petSpeciesSelect = document.getElementById('petSpecies');
const petSpeciesCategory = document.getElementById('petSpeciesCategory');

// State
let myPets = [];
try {
    const stored = localStorage.getItem('myPets');
    if (stored) {
        myPets = JSON.parse(stored);
        myPets.forEach(p => {
            if (!p.weightLog) p.weightLog = [];
            if (!p.envLog) p.envLog = [];
            if (!p.foodLog) p.foodLog = [];
        });
    }
} catch (e) {
    console.error("Data load failed", e);
    myPets = [];
}

let activeCharts = {};

// --- Initialization ---
function init() {
    if (typeof speciesData === 'undefined') {
        console.error("Species data not found!");
        return;
    }
    renderSpeciesOptions();
    renderDashboard(); // Initial Render
    setupGlobalDelegation(); // Attach click listeners ONCE
    setupEventListeners(); // Attach other static listeners
}

// --- Data Handling ---
function savePets() {
    localStorage.setItem('myPets', JSON.stringify(myPets));
    renderDashboard();
}

function getPet(id) {
    return myPets.find(p => p.id === id);
}

// Helpers
function getLast10Days() {
    const days = [];
    const date = new Date();
    for (let i = 0; i < 10; i++) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        days.push(`${y}-${m}-${d}`);
        date.setDate(date.getDate() - 1);
    }
    return days;
}

function getLast10Months() {
    const months = [];
    const date = new Date();
    date.setDate(1);
    for (let i = 0; i < 10; i++) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        months.push(`${y}-${m}`);
        date.setMonth(date.getMonth() - 1);
    }
    return months;
}

// --- UI Rendering ---
function renderSpeciesOptions() {
    const updateModalSelect = () => {
        const cat = petSpeciesCategory.value;
        const list = speciesData[cat] || [];
        petSpeciesSelect.innerHTML = '<option value="">-- 종 선택 --</option>';
        list.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.name;
            opt.textContent = s.name;
            petSpeciesSelect.appendChild(opt);
        });
    };
    petSpeciesCategory.addEventListener('change', updateModalSelect);
    updateModalSelect();
}

function renderDashboard() {
    dashboard.innerHTML = '';

    if (myPets.length === 0) {
        dashboard.innerHTML = '<div class="empty-state"><h3>아직 등록된 생물이 없어요 🦎</h3><p>우측 상단의 "등록하기" 버튼을 눌러 시작해보세요!</p></div>';
        return;
    }

    myPets.forEach(pet => {
        const card = document.createElement('div');
        card.className = 'pet-card';

        const hatchDateObj = new Date(pet.hatchDate);
        const diffTime = Math.abs(new Date() - hatchDateObj);
        const dDay = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        // Logic for Empty Data
        const hasWeight = pet.weightLog.length > 0;
        const lastWeight = hasWeight
            ? pet.weightLog.sort((a, b) => new Date(b.date) - new Date(a.date))[0].weight + 'g'
            : '<span style="color:#ef4444; font-size:0.8em;">데이터 필요</span>';

        let chartHTML;
        if (hasWeight || pet.envLog.length > 0) {
            chartHTML = `
                <div class="mini-chart-container">
                    <div class="chart-row"><canvas id="chart-weight-${pet.id}"></canvas></div>
                    <div class="chart-row"><canvas id="chart-env-${pet.id}"></canvas></div>
                </div>`;
        } else {
            chartHTML = `
                <div class="mini-chart-container" style="display:flex; align-items:center; justify-content:center; background:#f9fafb; border-radius:8px;">
                    <p style="color:#9ca3af; font-size:0.85rem;">📉 기록 데이터가 없습니다</p>
                </div>`;
        }

        // Just use data-id attributes. Delegation handles the rest.
        card.innerHTML = `
            <div class="card-img-wrapper">
                <img src="${pet.image}" class="card-img" alt="${pet.name}">
                <div class="card-badges">
                    <span class="badge">${pet.species}</span>
                    <span class="badge d-day">D+${dDay}</span>
                </div>
            </div>
            <div class="card-info">
                <h3>${pet.name}</h3>
                <div class="card-stats">
                    <span class="stat-item">⚖️ ${lastWeight}</span>
                    <span class="stat-item">🥚 ${pet.hatchDate}</span>
                </div>
                ${chartHTML}
            </div>
            <div class="card-actions">
                <button class="action-btn btn-log" data-pet-id="${pet.id}">기록</button>
                <button class="action-btn btn-report" data-pet-id="${pet.id}">리포트</button>
                <button class="action-btn btn-delete" data-pet-id="${pet.id}">🗑️</button>
            </div>
        `;
        dashboard.appendChild(card);

        // Render charts safely
        if (hasWeight || pet.envLog.length > 0) {
            setTimeout(() => renderMiniCharts(pet), 0);
        }
    });
}

function renderMiniCharts(pet) {
    // Weight Chart
    const ctxW = document.getElementById(`chart-weight-${pet.id}`);
    if (ctxW && pet.weightLog.length > 0) {
        // Safe check for existing chart instance if we were reusing canvases (we aren't, but good practice)
        const existingChart = Chart.getChart(ctxW);
        if (existingChart) existingChart.destroy();

        const months = getLast10Months().reverse();
        const dataW = months.map(m => {
            const entry = pet.weightLog.find(log => log.date.startsWith(m));
            return entry ? entry.weight : null;
        });

        new Chart(ctxW, {
            type: 'line',
            data: {
                labels: months,
                datasets: [{
                    data: dataW,
                    borderColor: '#2d6a4f',
                    borderWidth: 2,
                    pointRadius: 1,
                    fill: false,
                    tension: 0.4,
                    spanGaps: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { enabled: false } },
                scales: { x: { display: false }, y: { display: false } },
                layout: { padding: 2 }
            }
        });
    }

    // Env Chart
    const ctxE = document.getElementById(`chart-env-${pet.id}`);
    if (ctxE && pet.envLog.length > 0) {
        const existingChartE = Chart.getChart(ctxE);
        if (existingChartE) existingChartE.destroy();

        const days = getLast10Days().reverse();
        const dataTemp = days.map(d => {
            const entry = pet.envLog.find(log => log.date === d);
            return entry && entry.tempMin !== undefined && entry.tempMax !== undefined
                ? [entry.tempMin, entry.tempMax]
                : (entry && entry.temp ? [entry.temp, entry.temp] : null);
        });
        new Chart(ctxE, {
            type: 'bar',
            data: {
                labels: days,
                datasets: [{
                    data: dataTemp,
                    backgroundColor: '#e76f51',
                    borderRadius: 2,
                    barThickness: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: { enabled: false } },
                scales: { x: { display: false }, y: { display: false, min: 10, max: 40 } },
                layout: { padding: 2 }
            }
        });
    }
}

// --- Global Event Delegation (The Fix) ---
function setupGlobalDelegation() {
    dashboard.addEventListener('click', (e) => {
        // Find closest button with action class
        const btn = e.target.closest('.action-btn');
        if (!btn) return;

        const id = btn.getAttribute('data-pet-id');
        if (!id) return;

        // Routing
        if (btn.classList.contains('btn-log')) {
            openLogModal(id);
        } else if (btn.classList.contains('btn-report')) {
            generateReport(id);
        } else if (btn.classList.contains('btn-delete')) {
            deletePet(id);
        }
    });
}

// --- Actions ---
function deletePet(id) {
    if (confirm('정말로 삭제하시겠습니까?')) {
        myPets = myPets.filter(p => p.id !== id);
        savePets();
    }
}

function openLogModal(id) {
    document.getElementById('currentPetId').value = id;
    const pet = getPet(id);
    if (!pet) return;

    document.getElementById('logModalTitle').textContent = `${pet.name} 기록 추가`;

    // Weight Inputs
    const wContainer = document.getElementById('weightInputsContainer');
    if (wContainer) {
        wContainer.innerHTML = '';
        getLast10Months().forEach(monthStr => {
            const entry = pet.weightLog.find(l => l.date && l.date.startsWith(monthStr));
            const val = entry ? entry.weight : '';
            const row = document.createElement('div');
            row.className = 'weight-item';
            row.innerHTML = `<label>${monthStr}</label><input type="number" step="0.1" placeholder="0.0" data-month="${monthStr}" value="${val}">`;
            wContainer.appendChild(row);
        });
    }

    // Env Inputs
    const eContainer = document.getElementById('envInputsContainer');
    if (eContainer) {
        eContainer.innerHTML = '';
        getLast10Days().forEach(dayStr => {
            const entry = pet.envLog.find(l => l.date === dayStr);
            const tMin = entry ? (entry.tempMin ?? entry.temp ?? '') : '';
            const tMax = entry ? (entry.tempMax ?? entry.temp ?? '') : '';
            const hMin = entry ? (entry.humidMin ?? entry.humid ?? '') : '';
            const hMax = entry ? (entry.humidMax ?? entry.humid ?? '') : '';

            const row = document.createElement('div');
            row.className = 'env-item';
            row.innerHTML = `
                <span class="date-label">${dayStr.substring(5)}</span>
                <div class="env-input-group">
                    <input type="number" step="0.1" placeholder="L" class="inp-tm" data-date="${dayStr}" value="${tMin}">
                    <input type="number" step="0.1" placeholder="H" class="inp-tx" data-date="${dayStr}" value="${tMax}">
                </div>
                <div class="env-input-group">
                    <input type="number" step="1" placeholder="L" class="inp-hm" data-date="${dayStr}" value="${hMin}">
                    <input type="number" step="1" placeholder="H" class="inp-hx" data-date="${dayStr}" value="${hMax}">
                </div>
            `;
            eContainer.appendChild(row);
        });
    }

    // Reset Food Date
    const fDate = document.getElementById('fDate');
    if (fDate) fDate.value = new Date().toISOString().split('T')[0];

    // Reset Tabs
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    // Set default tab active
    const wTabBtn = document.querySelector('.tab-btn[data-tab="tabWeight"]');
    if (wTabBtn) wTabBtn.classList.add('active');
    const wTabContent = document.getElementById('tabWeight');
    if (wTabContent) wTabContent.classList.add('active');

    logModal.classList.add('show');
}

async function generateReport(id) {
    const pet = getPet(id);
    if (!pet) return;
    const template = document.getElementById('reportCardTemplate');
    if (!template) return;

    document.getElementById('rcImage').src = pet.image;
    document.getElementById('rcName').innerText = pet.name;
    document.getElementById('rcSpecies').innerText = pet.species;
    const days = Math.floor((new Date() - new Date(pet.hatchDate)) / (1000 * 60 * 60 * 24));
    document.getElementById('rcDday').innerText = `D+${days}`;

    const lastW = pet.weightLog.length > 0 ? pet.weightLog[pet.weightLog.length - 1].weight + 'g' : '-';
    document.getElementById('rcWeight').innerText = lastW;

    const lastF = pet.foodLog.length > 0 ? pet.foodLog[pet.foodLog.length - 1].brand : 'No Data';
    document.getElementById('rcFood').innerText = lastF;

    const qrContainer = document.getElementById('rcQrcode');
    qrContainer.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
        new QRCode(qrContainer, { text: `https://vivarium-data-lab.com/pet/${pet.id}`, width: 60, height: 60 });
    }

    // Chart.js Verify
    if (typeof Chart === 'undefined') {
        alert("차트 라이브러리가 로드되지 않았습니다.");
        return;
    }

    // Destroy RC charts if exist in the global register (we should track these better if possible, but global ref is ok for now)
    if (activeCharts['rcWeightChart']) activeCharts['rcWeightChart'].destroy();
    if (activeCharts['rcEnvChart']) activeCharts['rcEnvChart'].destroy();

    const wCtx = document.getElementById('rcWeightChart').getContext('2d');
    activeCharts['rcWeightChart'] = new Chart(wCtx, {
        type: 'line',
        data: {
            labels: pet.weightLog.map(l => l.date),
            datasets: [{ label: 'Weight', data: pet.weightLog.map(l => l.weight), borderColor: '#2d6a4f', tension: 0.4, pointRadius: 2 }]
        },
        options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false } }, scales: { x: { display: false } } }
    });

    const eCtx = document.getElementById('rcEnvChart').getContext('2d');
    activeCharts['rcEnvChart'] = new Chart(eCtx, {
        type: 'line',
        data: {
            labels: pet.envLog.map(l => l.date),
            datasets: [
                {
                    label: 'Temp',
                    data: pet.envLog.map(l => (l.tempMin !== undefined && l.tempMax !== undefined) ? (l.tempMin + l.tempMax) / 2 : l.temp),
                    borderColor: '#e63946', yAxisID: 'y'
                },
                {
                    label: 'Humid',
                    data: pet.envLog.map(l => (l.humidMin !== undefined && l.humidMax !== undefined) ? (l.humidMin + l.humidMax) / 2 : l.humid),
                    borderColor: '#457b9d', yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false, animation: false,
            plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } },
            scales: {
                x: { display: false },
                y: { type: 'linear', display: true, position: 'left', title: { display: true, text: 'Temp', font: { size: 8 } } },
                y1: { type: 'linear', display: true, position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'Humid', font: { size: 8 } } }
            }
        }
    });

    setTimeout(() => {
        if (typeof html2canvas !== 'undefined') {
            html2canvas(template, { scale: 2, useCORS: true }).then(canvas => {
                const link = document.createElement('a');
                link.download = `report_${pet.name}.jpg`;
                link.href = canvas.toDataURL('image/jpeg', 0.9);
                link.click();
            });
        }
    }, 500);
}

// --- Event Listeners (Static) ---
function setupEventListeners() {
    if (addPetBtn) addPetBtn.onclick = () => addPetModal.classList.add('show');

    document.querySelectorAll('.close').forEach(btn => {
        btn.onclick = () => {
            const m = document.getElementById(btn.dataset.modal);
            if (m) m.classList.remove('show');
        };
    });

    window.onclick = (e) => {
        if (e.target.classList.contains('modal')) e.target.classList.remove('show');
    };

    // Date Sync
    const hatchInput = document.getElementById('petHatchDate');
    const adoptInput = document.getElementById('petAdoptDate');
    const sameCheck = document.getElementById('sameDateCheck');

    if (sameCheck && hatchInput && adoptInput) {
        sameCheck.onchange = () => {
            if (sameCheck.checked) {
                adoptInput.value = hatchInput.value;
                adoptInput.readOnly = true;
                adoptInput.style.backgroundColor = '#f3f4f6';
            } else {
                adoptInput.readOnly = false;
                adoptInput.style.backgroundColor = 'white';
            }
        };
        hatchInput.onchange = () => { if (sameCheck.checked) adoptInput.value = hatchInput.value; };
    }

    // Add Pet Form
    if (addPetForm) {
        addPetForm.onsubmit = (e) => {
            e.preventDefault();
            const cat = document.getElementById('petSpeciesCategory').value;
            const spName = document.getElementById('petSpecies').value;

            const save = (img) => {
                myPets.push({
                    id: Date.now().toString(),
                    name: document.getElementById('petName').value,
                    species: spName,
                    category: cat,
                    hatchDate: hatchInput.value,
                    adoptDate: adoptInput.value,
                    image: img,
                    weightLog: [], envLog: [], foodLog: []
                });
                savePets();
                addPetModal.classList.remove('show');
                addPetForm.reset();
                if (adoptInput) adoptInput.readOnly = false;
            };

            const file = document.getElementById('petImage').files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = () => save(reader.result);
                reader.readAsDataURL(file);
            } else {
                const list = speciesData[cat] || [];
                const sObj = list.find(s => s.name === spName);
                save(sObj ? sObj.default_image : 'https://placehold.co/600x800?text=No+Image');
            }
        };
    }

    // Tab Buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            const target = document.getElementById(btn.dataset.tab);
            if (target) target.classList.add('active');
        };
    });

    // Submits
    const wForm = document.getElementById('weightForm');
    if (wForm) {
        wForm.onsubmit = (e) => {
            e.preventDefault();
            const pet = getPet(document.getElementById('currentPetId').value);
            if (!pet) return;
            const inputs = document.querySelectorAll('#weightInputsContainer input');
            const newMap = new Map();
            inputs.forEach(i => { if (i.value) newMap.set(i.dataset.month, parseFloat(i.value)); });
            pet.weightLog = pet.weightLog.filter(l => !newMap.has(l.date.substring(0, 7)));
            newMap.forEach((v, k) => pet.weightLog.push({ date: k + '-01', weight: v }));
            pet.weightLog.sort((a, b) => new Date(a.date) - new Date(b.date));
            savePets();
            logModal.classList.remove('show');
        };
    }

    const eForm = document.getElementById('envForm');
    if (eForm) {
        eForm.onsubmit = (e) => {
            e.preventDefault();
            const pet = getPet(document.getElementById('currentPetId').value);
            if (!pet) return;
            const rows = document.querySelectorAll('#envInputsContainer .env-item');
            const newMap = new Map();
            rows.forEach(r => {
                const d = r.querySelector('.inp-tm').dataset.date;
                const tMin = r.querySelector('.inp-tm').value;
                const tMax = r.querySelector('.inp-tx').value;
                const hMin = r.querySelector('.inp-hm').value;
                const hMax = r.querySelector('.inp-hx').value;
                if (tMin || tMax || hMin || hMax) {
                    newMap.set(d, {
                        date: d,
                        tempMin: tMin ? parseFloat(tMin) : null, tempMax: tMax ? parseFloat(tMax) : null,
                        humidMin: hMin ? parseFloat(hMin) : null, humidMax: hMax ? parseFloat(hMax) : null
                    });
                }
            });
            pet.envLog = pet.envLog.filter(l => !newMap.has(l.date));
            newMap.forEach(v => pet.envLog.push(v));
            pet.envLog.sort((a, b) => new Date(a.date) - new Date(b.date));
            savePets();
            logModal.classList.remove('show');
        };
    }

    const fForm = document.getElementById('foodForm');
    if (fForm) {
        fForm.onsubmit = (e) => {
            e.preventDefault();
            const pet = getPet(document.getElementById('currentPetId').value);
            if (!pet) return;
            pet.foodLog.push({
                date: document.getElementById('fDate').value,
                brand: document.getElementById('fBrand').value,
                rating: parseInt(document.getElementById('fRating').value)
            });
            savePets();
            logModal.classList.remove('show');
            e.target.reset();
        };
    }
}

init();
