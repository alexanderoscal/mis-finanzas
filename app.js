// State
let transactions = [];
let profiles = {}; // To store { name: pin }
let expenseChart = null;
let currentProfile = null;

// DOM Elements - Profile/Welcome
const viewWelcome = document.getElementById('view-welcome');
const mainApp = document.getElementById('main-app');
const profileForm = document.getElementById('profile-form');
const profileNameInput = document.getElementById('profile-name');
const profilePinInput = document.getElementById('profile-pin');
const displayUserName = document.getElementById('display-user-name');
const welcomeUserName = document.getElementById('welcome-user-name');
const btnChangeProfile = document.getElementById('btn-change-profile');
const btnEditName = document.getElementById('btn-edit-name');

// DOM Elements - Navigation
const navHome = document.getElementById('nav-home');
const navDetails = document.getElementById('nav-details');
const viewHome = document.getElementById('view-home');
const viewDetails = document.getElementById('view-details');
const goToDetailsBtn = document.getElementById('go-to-details');

// DOM Elements - Transaction Form
const form = document.getElementById('transaction-form');
const dateInput = document.getElementById('date');
const descInput = document.getElementById('desc');
const amountInput = document.getElementById('amount');
const currencyInput = document.getElementById('currency');
const transTypeInput = document.getElementById('transaction_type');
const categoryInput = document.getElementById('category');

// DOM Elements - Displays
const balanceEl = document.getElementById('total-balance');
const incomeEl = document.getElementById('total-income');
const expenseEl = document.getElementById('total-expense');
const cashEl = document.getElementById('total-cash');
const homeListEl = document.getElementById('home-transaction-list');
const fullListEl = document.getElementById('full-transaction-list');

// --- Profile & Security Logic ---

profileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = profileNameInput.value.trim();
    const pin = profilePinInput.value.trim();
    
    if (name && pin) {
        handleProfileAuth(name, pin);
    }
});

function handleProfileAuth(name, pin) {
    if (profiles[name]) {
        if (profiles[name] === pin) {
            setProfile(name);
        } else {
            alert('❌ PIN incorrecto. Intenta de nuevo.');
            profilePinInput.value = '';
            profilePinInput.focus();
        }
    } else {
        profiles[name] = pin;
        saveProfiles();
        setProfile(name);
    }
}

function setProfile(name) {
    currentProfile = name;
    localStorage.setItem('finanzas_current_profile', name);
    
    displayUserName.innerText = name;
    if (welcomeUserName) welcomeUserName.innerText = name;
    
    viewWelcome.style.display = 'none';
    mainApp.style.display = 'flex';
    
    profileNameInput.value = '';
    profilePinInput.value = '';
    
    updateUI();
}

btnEditName.addEventListener('click', () => {
    const newName = prompt('Escribe tu nuevo nombre:', currentProfile);
    if (newName && newName.trim() !== '' && newName !== currentProfile) {
        const oldName = currentProfile;
        const cleanNewName = newName.trim();
        
        // 1. Update profiles object
        const pin = profiles[oldName];
        delete profiles[oldName];
        profiles[cleanNewName] = pin;
        saveProfiles();
        
        // 2. Update transactions
        transactions = transactions.map(t => {
            if (t.profile === oldName) {
                return { ...t, profile: cleanNewName };
            }
            return t;
        });
        updateLocalStorage();
        
        // 3. Set new profile
        setProfile(cleanNewName);
    }
});

btnChangeProfile.addEventListener('click', () => {
    currentProfile = null;
    localStorage.removeItem('finanzas_current_profile');
    mainApp.style.display = 'none';
    viewWelcome.style.display = 'flex';
});

function saveProfiles() {
    localStorage.setItem('finanzas_profiles_pins', JSON.stringify(profiles));
}

// --- Navigation Logic ---

function showView(viewName) {
    if (viewName === 'home') {
        viewHome.style.display = 'block';
        viewDetails.style.display = 'none';
        navHome.classList.add('active');
        navDetails.classList.remove('active');
    } else {
        viewHome.style.display = 'none';
        viewDetails.style.display = 'block';
        navHome.classList.remove('active');
        navDetails.classList.add('active');
        updateChart();
    }
}

navHome.addEventListener('click', () => showView('home'));
navDetails.addEventListener('click', () => showView('details'));
goToDetailsBtn.addEventListener('click', () => showView('details'));

// --- Data Logic ---

function init() {
    const savedProfiles = localStorage.getItem('finanzas_profiles_pins');
    if (savedProfiles) {
        profiles = JSON.parse(savedProfiles);
    }

    const savedProfile = localStorage.getItem('finanzas_current_profile');
    if (savedProfile && profiles[savedProfile]) {
        setProfile(savedProfile);
    } else {
        viewWelcome.style.display = 'flex';
        mainApp.style.display = 'none';
    }

    const savedTransactions = localStorage.getItem('finanzas_transactions');
    if (savedTransactions) {
        transactions = JSON.parse(savedTransactions);
    }

    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;

    updateUI();
}

form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    if(descInput.value.trim() === '' || amountInput.value.trim() === '') {
        return;
    }

    const [type, method] = transTypeInput.value.split('_');
    
    const dateObj = new Date(dateInput.value + 'T00:00:00');
    const formattedDate = dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });

    const transaction = {
        id: generateID(),
        profile: currentProfile,
        text: descInput.value,
        amount: +amountInput.value,
        currency: currencyInput.value, // Save currency
        type: type,
        method: method,
        category: categoryInput.value,
        date: formattedDate
    };

    transactions.push(transaction);
    updateLocalStorage();
    updateUI();

    descInput.value = '';
    amountInput.value = '';
    
    form.style.transform = 'scale(0.98)';
    setTimeout(() => form.style.transform = 'scale(1)', 100);
});

function generateID() {
    return Math.floor(Math.random() * 100000000);
}

function createTransactionHTML(transaction) {
    const isIncome = transaction.type === 'income';
    const sign = isIncome ? '+' : '-';
    const typeClass = isIncome ? 'inc' : 'exp';
    const icon = isIncome ? '↗️' : '↘️';
    const methodLabel = transaction.method === 'cash' ? 'Efectivo' : 'Banco';
    const curr = transaction.currency || 'Q'; // Default to Q for old data

    return `
        <div class="t-info">
            <div class="t-icon ${typeClass}">${icon}</div>
            <div class="t-details">
                <h4>${transaction.text}</h4>
                <p>${transaction.date} • <span class="method-tag">${methodLabel}</span> • <strong>${transaction.category || 'Varios'}</strong> • <span class="profile-tag">${transaction.profile || 'General'}</span></p>
            </div>
        </div>
        <div style="display: flex; align-items: center;">
            <div class="t-amount ${typeClass}">
                ${sign}${curr}${Math.abs(transaction.amount).toFixed(2)}
            </div>
            <button class="delete-btn" onclick="removeTransaction(${transaction.id})" title="Eliminar">×</button>
        </div>
    `;
}

function updateValues() {
    const profileTransactions = transactions.filter(t => t.profile === currentProfile);

    // For totals, we just sum numbers (simple approach)
    const total = profileTransactions.reduce((acc, t) => t.type === 'income' ? acc + t.amount : acc - t.amount, 0);
    const income = profileTransactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
    const expense = profileTransactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
    const cashBalance = profileTransactions.reduce((acc, t) => {
        if (t.method === 'cash') return t.type === 'income' ? acc + t.amount : acc - t.amount;
        return acc;
    }, 0);

    // Show totals with Q as default indicator (or generic currency sign)
    balanceEl.innerText = `Q${total.toFixed(2)}`;
    incomeEl.innerText = `Q${income.toFixed(2)}`;
    expenseEl.innerText = `Q${expense.toFixed(2)}`;
    cashEl.innerText = `Q${cashBalance.toFixed(2)}`;
}

// --- Chart & Summary Logic ---

function updateChart() {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    const summaryListEl = document.getElementById('category-summary-list');
    
    const profileTransactions = transactions.filter(t => t.profile === currentProfile);
    const expenses = profileTransactions.filter(t => t.type === 'expense');
    
    const categories = {};
    let totalExpense = 0;
    
    expenses.forEach(t => {
        const cat = t.category || 'Otros';
        categories[cat] = (categories[cat] || 0) + t.amount;
        totalExpense += t.amount;
    });

    const labels = Object.keys(categories);
    const data = Object.values(categories);

    summaryListEl.innerHTML = '';
    if (labels.length > 0) {
        labels.forEach((label, index) => {
            const val = data[index];
            const pct = ((val / totalExpense) * 100).toFixed(1);
            const row = document.createElement('div');
            row.classList.add('summary-row');
            row.innerHTML = `
                <span class="s-label">${label}</span>
                <span class="s-value">Q${val.toFixed(2)} <small>(${pct}%)</small></span>
            `;
            summaryListEl.appendChild(row);
        });
    }

    if (expenseChart) {
        expenseChart.destroy();
    }

    if (data.length === 0) {
        summaryListEl.innerHTML = '<p class="empty-state">No hay gastos para graficar en este perfil.</p>';
        return;
    }

    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'],
                borderWidth: 0,
                hoverOffset: 15
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const percentage = ((value / totalExpense) * 100).toFixed(1);
                            return ` ${label}: Q${value.toFixed(2)} (${percentage}%)`;
                        }
                    }
                }
            },
            cutout: '75%'
        }
    });
}

// Export to CSV
window.exportToCSV = function() {
    const profileTransactions = transactions.filter(t => t.profile === currentProfile);
    if (profileTransactions.length === 0) return;
    
    let csv = 'Fecha,Descripción,Cantidad,Moneda,Tipo,Método,Categoría\n';
    profileTransactions.forEach(t => {
        csv += `${t.date},${t.text},${t.amount},${t.currency || 'Q'},${t.type},${t.method},${t.category || 'Otros'}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `finanzas_${currentProfile}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

window.removeTransaction = function(id) {
    transactions = transactions.filter(transaction => transaction.id !== id);
    updateLocalStorage();
    updateUI();
    if (viewDetails.style.display === 'block') updateChart();
}

function updateLocalStorage() {
    localStorage.setItem('finanzas_transactions', JSON.stringify(transactions));
}

function updateUI() {
    homeListEl.innerHTML = '';
    fullListEl.innerHTML = '';
    
    if (!currentProfile) return;

    const profileTransactions = transactions.filter(t => t.profile === currentProfile);

    if (profileTransactions.length === 0) {
        const emptyMsg = '<div class="empty-state">No hay movimientos aún en este perfil.</div>';
        homeListEl.innerHTML = emptyMsg;
        fullListEl.innerHTML = emptyMsg;
    } else {
        const sorted = [...profileTransactions].reverse();
        const last5 = sorted.slice(0, 5);
        
        last5.forEach(t => {
            const li = document.createElement('li');
            li.classList.add('transaction-item');
            li.innerHTML = createTransactionHTML(t);
            homeListEl.appendChild(li);
        });

        sorted.forEach(t => {
            const li = document.createElement('li');
            li.classList.add('transaction-item');
            li.innerHTML = createTransactionHTML(t);
            fullListEl.appendChild(li);
        });
    }
    
    updateValues();
}

init();
