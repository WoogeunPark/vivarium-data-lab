// DOM Elements
const dashboard = document.getElementById('dashboard');
const addPetBtn = document.getElementById('addPetBtn');
const addPetModal = document.getElementById('addPetModal');
const logModal = document.getElementById('logModal');
const addPetForm = document.getElementById('addPetForm');
const petSpeciesSelect = document.getElementById('petSpecies');
const petSpeciesCategory = document.getElementById('petSpeciesCategory');

// State
let myPets = JSON.parse(localStorage.getItem('myPets')) || [];

// Charts Instances (to destroy before re-rendering)
let activeCharts = {};

// --- Initialization ---
function init() {
    renderSpeciesOptions();
    renderDashboard();
    setupEventListeners();
}

// --- Data Handling ---
function savePets() {
    localStorage.setItem('myPets', JSON.stringify(myPets));
    renderDashboard();
}

function getPet(id) {
    return myPets.find(p => p.id === id);
}

// --- UI Rendering ---
function renderSpeciesOptions() {
    // Populate Modal Species Select
    const updateModalSelect = () => {
        const cat = petSpeciesCategory.value;
        const list = speciesData[cat];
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
        // Calculate D-Day
        const dDay = Math.floor((new Date() - new Date(pet.hatchDate)) / (1000 * 60 * 60 * 24));
        const lastWeight = pet.weightLog.length > 0 ? pet.weightLog[pet.weightLog.length - 1].weight + 'g' : '-';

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
                    <span class="stat-item">📅 ${pet.hatchDate}</span>
                </div>
            </div>
            <div class="card-actions">
                <button class="action-btn btn-log" onclick="openLogModal('${pet.id}')">기록</button>
                <button class="action-btn btn-report" onclick="generateReport('${pet.id}')">리포트</button>
                <button class="action-btn btn-delete" onclick="deletePet('${pet.id}')">🗑️</button>
            </div>
        `;
        dashboard.appendChild(card);
    });
}

// --- Event Listeners ---
function setupEventListeners() {
    // Modal Open/Close
    addPetBtn.onclick = () => addPetModal.classList.add('show');

    document.querySelectorAll('.close').forEach(btn => {
        btn.onclick = () => {
            document.getElementById(btn.dataset.modal).classList.remove('show');
        };
    });

    window.onclick = (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.classList.remove('show');
        }
    };

    // Add Pet Form Submit
    addPetForm.onsubmit = async (e) => {
        e.preventDefault();

        const fileInput = document.getElementById('petImage');
        const file = fileInput.files[0];

        const name = document.getElementById('petName').value;
        const speciesName = document.getElementById('petSpecies').value;
        const category = document.getElementById('petSpeciesCategory').value;
        const date = document.getElementById('petDate').value;

        // Function to finalize and save pet
        const saveNewPet = (imgSrc) => {
            const newPet = {
                id: Date.now().toString(),
                name: name,
                species: speciesName,
                category: category,
                hatchDate: date,
                image: imgSrc,
                weightLog: [],
                envLog: [],
                foodLog: []
            };
            myPets.push(newPet);
            savePets();
            addPetModal.classList.remove('show');
            addPetForm.reset();
        };

        if (file) {
            // User uploaded an image
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                saveNewPet(reader.result);
            };
        } else {
            // Use default image from speciesData
            // Find species object
            const speciesObj = speciesData[category].find(s => s.name === speciesName);
            const defaultImg = speciesObj ? speciesObj.default_image : 'https://placehold.co/600x800?text=No+Image'; // Fallback
            saveNewPet(defaultImg);
        }
    };

    // Log Tabs
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab).classList.add('active');
        };
    });
}

// Global functions for inline events
window.deletePet = (id) => {
    if (confirm('정말로 삭제하시겠습니까?')) {
        myPets = myPets.filter(p => p.id !== id);
        savePets();
    }
};

window.openLogModal = (id) => {
    document.getElementById('currentPetId').value = id;
    const pet = getPet(id);
    document.getElementById('logModalTitle').textContent = `${pet.name} 기록 추가`;

    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('wDate').value = today;
    document.getElementById('eDate').value = today;
    document.getElementById('fDate').value = today;

    logModal.classList.add('show');
};

// Log Forms Submissions
document.getElementById('weightForm').onsubmit = (e) => {
    e.preventDefault();
    const id = document.getElementById('currentPetId').value;
    const pet = getPet(id);
    pet.weightLog.push({
        date: document.getElementById('wDate').value,
        weight: parseFloat(document.getElementById('wValue').value)
    });
    pet.weightLog.sort((a, b) => new Date(a.date) - new Date(b.date));
    savePets();
    logModal.classList.remove('show');
    e.target.reset();
};

document.getElementById('envForm').onsubmit = (e) => {
    e.preventDefault();
    const id = document.getElementById('currentPetId').value;
    const pet = getPet(id);
    pet.envLog.push({
        date: document.getElementById('eDate').value,
        temp: parseFloat(document.getElementById('eTemp').value),
        humid: parseFloat(document.getElementById('eHumid').value)
    });
    pet.envLog.sort((a, b) => new Date(a.date) - new Date(b.date));
    savePets();
    logModal.classList.remove('show');
    e.target.reset();
};

document.getElementById('foodForm').onsubmit = (e) => {
    e.preventDefault();
    const id = document.getElementById('currentPetId').value;
    const pet = getPet(id);
    pet.foodLog.push({
        date: document.getElementById('fDate').value,
        brand: document.getElementById('fBrand').value,
        rating: parseInt(document.getElementById('fRating').value)
    });
    savePets();
    logModal.classList.remove('show');
    e.target.reset();
};

// --- Report Card Generation ---
window.generateReport = async (id) => {
    const pet = getPet(id);
    const template = document.getElementById('reportCardTemplate');

    // 1. Reset & Display Template (off-screen)
    // We need to display it to render charts, but its fixed position is off-screen.

    // 2. Populate Data
    document.getElementById('rcImage').src = pet.image;
    document.getElementById('rcName').innerText = pet.name;
    document.getElementById('rcSpecies').innerText = pet.species;

    const dDay = Math.floor((new Date() - new Date(pet.hatchDate)) / (1000 * 60 * 60 * 24));
    document.getElementById('rcDday').innerText = `D+${dDay}`;

    const lastWeight = pet.weightLog.length > 0 ? pet.weightLog[pet.weightLog.length - 1].weight + 'g' : '-';
    document.getElementById('rcWeight').innerText = lastWeight;

    // Favorite Food (Most frequent or last eaten?) -> Let's show last eaten
    const lastFood = pet.foodLog.length > 0 ? pet.foodLog[pet.foodLog.length - 1].brand : 'No Data';
    document.getElementById('rcFood').innerText = lastFood;

    // 3. Generate QR Code
    const qrContainer = document.getElementById('rcQrcode');
    qrContainer.innerHTML = '';
    // Use a fake URL or current URL.
    new QRCode(qrContainer, {
        text: `https://vivarium-data-lab.com/pet/${pet.id}`,
        width: 60,
        height: 60
    });

    // 4. Render Charts (Chart.js)
    // Destroy previous charts if they exist
    if (activeCharts['rcWeightChart']) activeCharts['rcWeightChart'].destroy();
    if (activeCharts['rcEnvChart']) activeCharts['rcEnvChart'].destroy();

    // Weight Chart
    const wCtx = document.getElementById('rcWeightChart').getContext('2d');
    activeCharts['rcWeightChart'] = new Chart(wCtx, {
        type: 'line',
        data: {
            labels: pet.weightLog.map(l => l.date),
            datasets: [{
                label: 'Weight (g)',
                data: pet.weightLog.map(l => l.weight),
                borderColor: '#2d6a4f',
                tension: 0.4,
                pointRadius: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false, // Disable animation for snapshot
            plugins: { legend: { display: false } },
            scales: { x: { display: false } } // Hide dates to save space
        }
    });

    // Env Chart (Temp & Humid)
    // Find ideal ranges
    const speciesInfo = [...speciesData.reptile, ...speciesData.plant].find(s => s.name === pet.species);
    // Annotations for ideal range would require chartjs-plugin-annotation, 
    // but we can simulate or just keep it simple as requested "color box" might be complex without plugin.
    // Instead, I'll just plot the two lines.

    // If we *really* want the box background, we can use a plugin or just simple lines.
    // Given the constraints, I will stick to a combo line chart.

    const eCtx = document.getElementById('rcEnvChart').getContext('2d');
    activeCharts['rcEnvChart'] = new Chart(eCtx, {
        type: 'line',
        data: {
            labels: pet.envLog.map(l => l.date),
            datasets: [
                {
                    label: 'Temp (℃)',
                    data: pet.envLog.map(l => l.temp),
                    borderColor: '#e63946',
                    yAxisID: 'y'
                },
                {
                    label: 'Humid (%)',
                    data: pet.envLog.map(l => l.humid),
                    borderColor: '#457b9d',
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false, // Disable animation for snapshot
            plugins: { legend: { labels: { boxWidth: 10, font: { size: 10 } } } },
            scales: {
                x: { display: false },
                y: { type: 'linear', display: true, position: 'left', title: { display: true, text: 'Temp', font: { size: 8 } } },
                y1: { type: 'linear', display: true, position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'Humid', font: { size: 8 } } }
            }
        }
    });

    // 5. Wait for rendering (Charts need animation time usually, but we can disable animation if needed)
    // Or just wait small timeout
    // Also images need to load.

    // Small delay to ensure DOM update and chart render
    setTimeout(() => {
        html2canvas(template, {
            scale: 2, // High resolution
            useCORS: true
        }).then(canvas => {
            const link = document.createElement('a');
            link.download = `report_${pet.name}.jpg`;
            link.href = canvas.toDataURL('image/jpeg', 0.9);
            link.click();
        });
    }, 500);
};

// Init
init();
