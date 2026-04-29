import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    deleteDoc, 
    doc, 
    onSnapshot, 
    query, 
    orderBy, 
    updateDoc,
    getDocs,
    setDoc,
    getDoc
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

// --- Firebase Configuration ---
const firebaseConfig = {
    apiKey: "AIzaSyA4CIv04Mp7AvyX72CMFdx2TyY5eL3XNac",
    authDomain: "mis-finanzas-familia-7cd5e.firebaseapp.com",
    projectId: "mis-finanzas-familia-7cd5e",
    storageBucket: "mis-finanzas-familia-7cd5e.firebasestorage.app",
    messagingSenderId: "581276697571",
    appId: "1:581276697571:web:b1a46392efa159fa1c56d6",
    measurementId: "G-EQR1F6QK87"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// State
let transactions = [];
let expenseChart = null;
let currentProfile = null;

// DOM Elements
const viewWelcome = document.getElementById('view-welcome');
const mainApp = document.getElementById('main-app');
const profileForm = document.getElementById('profile-form');
const profileNameInput = document.getElementById('profile-name');
const profilePinInput = document.getElementById('profile-pin');
const displayUserName = document.getElementById('display-user-name');
const welcomeUserName = document.getElementById('welcome-user-name');
const btnChangeProfile = document.getElementById('btn-change-profile');
const btnEditName = document.getElementById('btn-edit-name');

const navHome = document.getElementById('nav-home');
const navDetails = document.getElementById('nav-details');
const viewHome = document.getElementById('view-home');
const viewDetails = document.getElementById('view-details');
const goToDetailsBtn = document.getElementById('go-to-details');

const form = document.getElementById('transaction-form');
const dateInput = document.getElementById('date');
const descInput = document.getElementById('desc');
const amountInput = document.getElementById('amount');
const currencyInput = document.getElementById('currency');
const transTypeInput = document.getElementById('transaction_type');
const categoryInput = document.getElementById('category');

const balanceEl = document.getElementById('total-balance');
const incomeEl = document.getElementById('total-income');
const expenseEl = document.getElementById('total-expense');
const cashEl = document.getElementById('total-cash');
const homeListEl = document.getElementById('home-transaction-list');
const fullListEl = document.getElementById('full-transaction-list');

// --- Profile & Security Logic (Cloud) ---

profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = profileNameInput.value.trim();
    const pin = profilePinInput.value.trim();
    
    if (name && pin) {
        handleProfileAuth(name, pin);
    }
});

async function handleProfileAuth(name, pin) {
    const profileRef = doc(db, "profiles", name);
    const profileSnap = await getDoc(profileRef);

    if (profileSnap.exists()) {
        const data = profileSnap.data();
        if (data.pin === pin) {
            setProfile(name);
        } else {
            alert('❌ PIN incorrecto. Intenta de nuevo.');
            profilePinInput.value = '';
            profilePinInput.focus();
        }
    } else {
        // Create new profile in Cloud
        await setDoc(profileRef, { pin: pin });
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
    
    // Start listening to transactions for this family (shared database)
    startListening();
}

btnEditName.addEventListener('click', async () => {
    const newName = prompt('Escribe tu nuevo nombre:', currentProfile);
    if (newName && newName.trim() !== '' && newName !== currentProfile) {
        const oldName = currentProfile;
        const cleanNewName = newName.trim();
        
        // 1. Check if new name exists
        const newRef = doc(db, "profiles", cleanNewName);
        const newSnap = await getDoc(newRef);
        if(newSnap.exists()) {
            alert("Este nombre ya existe. Elige otro.");
            return;
        }

        // 2. Move profile info
        const oldRef = doc(db, "profiles", oldName);
        const oldSnap = await getDoc(oldRef);
        await setDoc(newRef, oldSnap.data());
        await deleteDoc(oldRef);

        // 3. Update all transactions in Cloud (Migration)
        // Note: For simplicity, we just update the local session and new transactions will use the new name.
        // If we wanted to update old ones, we'd loop through them.
        // In a shared family app, transactions might belong to the family, tagged with who created it.
        alert("Nombre actualizado. Tus próximos registros saldrán con tu nuevo nombre.");
        setProfile(cleanNewName);
    }
});

btnChangeProfile.addEventListener('click', () => {
    currentProfile = null;
    localStorage.removeItem('finanzas_current_profile');
    location.reload(); // Hard reset for security
});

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

// --- Firestore Real-time Logic ---

function startListening() {
    const q = query(collection(db, "transactions"), orderBy("timestamp", "desc"));
    
    // This function will run every time ANYONE changes something in Firebase
    onSnapshot(q, (snapshot) => {
        transactions = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        updateUI();
        if (viewDetails.style.display === 'block') updateChart();
    });
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if(descInput.value.trim() === '' || amountInput.value.trim() === '') return;

    const [type, method] = transTypeInput.value.split('_');
    const dateObj = new Date(dateInput.value + 'T00:00:00');
    const formattedDate = dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });

    const newTransaction = {
        profile: currentProfile,
        text: descInput.value,
        amount: +amountInput.value,
        currency: currencyInput.value,
        type: type,
        method: method,
        category: categoryInput.value,
        date: formattedDate,
        timestamp: Date.now() // For ordering
    };

    try {
        await addDoc(collection(db, "transactions"), newTransaction);
        descInput.value = '';
        amountInput.value = '';
        form.style.transform = 'scale(0.98)';
        setTimeout(() => form.style.transform = 'scale(1)', 100);
    } catch (error) {
        console.error("Error al guardar:", error);
        alert("Error al sincronizar con la nube.");
    }
});

async function removeTransaction(id) {
    if (confirm("¿Estás seguro de eliminar este registro de la nube?")) {
        try {
            await deleteDoc(doc(db, "transactions", id));
        } catch (error) {
            alert("Error al eliminar.");
        }
    }
}
window.removeTransaction = removeTransaction;

// --- UI Logic ---

function updateUI() {
    homeListEl.innerHTML = '';
    fullListEl.innerHTML = '';
    
    if (transactions.length === 0) {
        const emptyMsg = '<div class="empty-state">No hay movimientos sincronizados.</div>';
        homeListEl.innerHTML = emptyMsg;
        fullListEl.innerHTML = emptyMsg;
    } else {
        const last5 = transactions.slice(0, 5);
        
        last5.forEach(t => {
            const li = document.createElement('li');
            li.classList.add('transaction-item');
            li.innerHTML = createTransactionHTML(t);
            homeListEl.appendChild(li);
        });

        transactions.forEach(t => {
            const li = document.createElement('li');
            li.classList.add('transaction-item');
            li.innerHTML = createTransactionHTML(t);
            fullListEl.appendChild(li);
        });
    }
    
    updateValues();
}

function createTransactionHTML(t) {
    const isIncome = t.type === 'income';
    const sign = isIncome ? '+' : '-';
    const typeClass = isIncome ? 'inc' : 'exp';
    const icon = isIncome ? '↗️' : '↘️';
    const methodLabel = t.method === 'cash' ? 'Efectivo' : 'Banco';
    const curr = t.currency || 'Q';

    return `
        <div class="t-info">
            <div class="t-icon ${typeClass}">${icon}</div>
            <div class="t-details">
                <h4>${t.text}</h4>
                <p>${t.date} • <span class="method-tag">${methodLabel}</span> • <strong>${t.category || 'Varios'}</strong> • <span class="profile-tag">${t.profile || 'General'}</span></p>
            </div>
        </div>
        <div style="display: flex; align-items: center;">
            <div class="t-amount ${typeClass}">
                ${sign}${curr}${Math.abs(t.amount).toFixed(2)}
            </div>
            <button class="delete-btn" onclick="removeTransaction('${t.id}')" title="Eliminar">×</button>
        </div>
    `;
}

function updateValues() {
    const total = transactions.reduce((acc, t) => t.type === 'income' ? acc + t.amount : acc - t.amount, 0);
    const income = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
    const cashBalance = transactions.reduce((acc, t) => {
        if (t.method === 'cash') return t.type === 'income' ? acc + t.amount : acc - t.amount;
        return acc;
    }, 0);

    balanceEl.innerText = `Q${total.toFixed(2)}`;
    incomeEl.innerText = `Q${income.toFixed(2)}`;
    expenseEl.innerText = `Q${expense.toFixed(2)}`;
    cashEl.innerText = `Q${cashBalance.toFixed(2)}`;
}

function updateChart() {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    const summaryListEl = document.getElementById('category-summary-list');
    
    const expenses = transactions.filter(t => t.type === 'expense');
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
    labels.forEach((label, index) => {
        const val = data[index];
        const pct = ((val / totalExpense) * 100).toFixed(1);
        summaryListEl.innerHTML += `
            <div class="summary-row">
                <span class="s-label">${label}</span>
                <span class="s-value">Q${val.toFixed(2)} <small>(${pct}%)</small></span>
            </div>
        `;
    });

    if (expenseChart) expenseChart.destroy();
    if (data.length === 0) return;

    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            cutout: '75%'
        }
    });
}

// Export to CSV
window.exportToCSV = function() {
    if (transactions.length === 0) return;
    let csv = 'Fecha,Descripción,Cantidad,Moneda,Tipo,Método,Categoría,Perfil\n';
    transactions.forEach(t => {
        csv += `${t.date},${t.text},${t.amount},${t.currency || 'Q'},${t.type},${t.method},${t.category || 'Otros'},${t.profile}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `finanzas_familiares_cloud.csv`;
    link.click();
}

// Init
(async () => {
    const savedProfile = localStorage.getItem('finanzas_current_profile');
    if (savedProfile) {
        setProfile(savedProfile);
    } else {
        viewWelcome.style.display = 'flex';
        mainApp.style.display = 'none';
    }
    dateInput.value = new Date().toISOString().split('T')[0];
})();
