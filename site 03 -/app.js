/*
============================================================
app.js - Lógica Principal da Aplicação FinCLT
============================================================
Autor: Seu Nome (como desenvolvedor sênior)
Data: 27 de agosto de 2025
Descrição: Este arquivo contém a lógica principal para a navegação,
autenticação, manipulação do IndexedDB, lógica de negócio do chatbot,
cálculos de salário e a gestão de todas as funcionalidades da interface do usuário.
Ele é o coração da aplicação, interligando o HTML e o CSS com as
funcionalidades complexas.
============================================================
*/

// Importa as funções auxiliares e de gráficos (assumindo que já foram carregadas)
// As importações não são estritamente necessárias em um único script, mas
// o 'defer' no HTML garante a ordem de execução.
// const financeUtils = window.financeUtils;
// const charts = window.charts;

/*
============================================================
SECTION 1: VARIÁVEIS E SELETORES GLOBAIS
- Pega todos os elementos da interface para manipulação.
- Ajuda a manter o código limpo e organizado.
============================================================
*/

// Referências das páginas e botões principais
const pages = document.querySelectorAll('.page');
const navItems = document.querySelectorAll('.nav-item');
const backBtns = document.querySelectorAll('.back-btn');
const onboardingScreen = document.getElementById('onboarding-screen');
const loginScreen = document.getElementById('login-screen');
const registerScreen = document.getElementById('register-screen');
const dashboardScreen = document.getElementById('dashboard-screen');

// Referências de formulários e campos
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const transactionForm = document.getElementById('transaction-form');
const salaryForm = document.getElementById('salary-form');
const goalForm = document.getElementById('goal-form');

// Referências de elementos do dashboard
const userGreeting = document.getElementById('user-greeting');
const currentBalanceEl = document.getElementById('current-balance');
const nextSalaryDateEl = document.getElementById('next-salary-date');
const financialScoreBar = document.getElementById('financial-score-bar');
const financialScoreValue = document.getElementById('financial-score-value');
const scoreMessageEl = document.getElementById('score-message');
const transactionsListEl = document.getElementById('transactions-list');
const emptyTransactionsMessage = document.getElementById('empty-transactions-message');
const goalListEl = document.getElementById('goals-list');

// Referências de modais
const modalBackdrop = document.getElementById('modal-backdrop');
const transactionModal = document.getElementById('transaction-modal');
const chatbotModal = document.getElementById('chatbot-modal');
const salaryModal = document.getElementById('salary-modal');
const goalModal = document.getElementById('goal-modal');
const allModals = document.querySelectorAll('.modal');
const closeModalBtns = document.querySelectorAll('.close-modal-btn');

// Referências do Chatbot
const chatMessagesEl = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');

// Referências do Calendário
const calendarGrid = document.getElementById('calendar-grid');
const currentMonthYear = document.getElementById('current-month-year');
const calendarEventsList = document.getElementById('calendar-events-list');

// Referências de relatórios
const reportStartDate = document.getElementById('report-start-date');
const reportEndDate = document.getElementById('report-end-date');
const reportTableBody = document.querySelector('#report-table tbody');

// Estado da aplicação (global)
let currentUsername = '';
let currentUserId = '';
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();

/*
============================================================
SECTION 2: GERENCIAMENTO DE ARMAZENAMENTO (IndexedDB)
- Configuração e funções para interagir com o IndexedDB.
- Isso é crucial para armazenar os dados do usuário localmente.
- Estrutura do banco de dados:
  - 'finCLTdb' (nome do banco)
  - 'users' (objeto de armazenamento para autenticação)
  - 'data' (objeto de armazenamento para todos os dados financeiros)
============================================================
*/
const DB_NAME = 'finCLTdb';
const DB_VERSION = 1;
let db;

/**
 * Abre a conexão com o banco de dados IndexedDB.
 * @returns {Promise<IDBDatabase>} A promessa de um objeto de banco de dados.
 */
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = (event) => {
            console.error('IndexedDB error:', event.target.errorCode);
            reject(event.target.errorCode);
        };

        request.onupgradeneeded = (event) => {
            db = event.target.result;
            // Cria os stores se eles não existirem
            if (!db.objectStoreNames.contains('users')) {
                db.createObjectStore('users', { keyPath: 'id', autoIncrement: true });
            }
            if (!db.objectStoreNames.contains('data')) {
                const dataStore = db.createObjectStore('data', { keyPath: 'id', autoIncrement: true });
                // Índices para buscas eficientes
                dataStore.createIndex('userId', 'userId', { unique: false });
                dataStore.createIndex('type', 'type', { unique: false });
                dataStore.createIndex('date', 'date', { unique: false });
            }
        };

        request.onsuccess = (event) => {
            db = event.target.result;
            resolve(db);
        };
    });
}

/**
 * Adiciona um objeto a um store.
 * @param {string} storeName - O nome do store (e.g., 'users', 'data').
 * @param {object} object - O objeto a ser adicionado.
 * @returns {Promise<any>} A promessa da chave do objeto adicionado.
 */
function addData(storeName, object) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.add(object);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Busca dados de um store por um índice.
 * @param {string} storeName - O nome do store.
 * @param {string} indexName - O nome do índice.
 * @param {any} key - O valor da chave do índice.
 * @returns {Promise<object[]>} A promessa de uma lista de objetos.
 */
function getDataByIndex(storeName, indexName, key) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);
        const index = store.index(indexName);
        const request = index.get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Busca todos os dados de um store para um usuário específico.
 * @param {string} storeName - O nome do store.
 * @returns {Promise<object[]>} A promessa de uma lista de objetos.
 */
function getAllDataForUser(storeName) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);
        const userIdIndex = store.index('userId');
        const request = userIdIndex.openCursor(IDBKeyRange.only(currentUserId));
        const data = [];
        request.onsuccess = (event) => {
            const cursor = event.target.result;
            if (cursor) {
                data.push(cursor.value);
                cursor.continue();
            } else {
                resolve(data);
            }
        };
        request.onerror = () => reject(request.error);
    });
}

/**
 * Atualiza um objeto em um store.
 * @param {string} storeName - O nome do store.
 * @param {object} object - O objeto a ser atualizado (deve conter a chave primária).
 * @returns {Promise<any>} A promessa da chave do objeto atualizado.
 */
function updateData(storeName, object) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.put(object);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Deleta um objeto de um store.
 * @param {string} storeName - O nome do store.
 * @param {any} key - A chave primária do objeto a ser deletado.
 * @returns {Promise<void>}
 */
function deleteData(storeName, key) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.delete(key);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

/*
============================================================
SECTION 3: FUNÇÕES DE NAVEGAÇÃO E AUTENTICAÇÃO
- Controla a visibilidade das diferentes telas (onboarding, login, dashboard).
- Lida com os eventos de submissão dos formulários de login e cadastro.
============================================================
*/

/**
 * Altera a página visível.
 * @param {string} targetPageId - O ID da página de destino.
 */
function navigateTo(targetPageId) {
    pages.forEach(page => {
        page.classList.remove('active');
        if (page.id === targetPageId) {
            page.classList.add('active');
        }
    });
}

/**
 * Valida a autenticação local e navega para a tela apropriada.
 */
async function checkAuthStatus() {
    const lastSession = localStorage.getItem('lastSession');
    if (lastSession) {
        const sessionData = JSON.parse(lastSession);
        currentUserId = sessionData.userId;
        currentUsername = sessionData.username;
        await loadUserData();
        navigateTo('dashboard-screen');
    } else {
        navigateTo('onboarding-screen');
    }
}

/**
 * Gerencia a submissão do formulário de registro.
 * @param {Event} event - O evento de submissão do formulário.
 */
async function handleRegister(event) {
    event.preventDefault();
    const name = event.target.querySelector('#register-name').value;
    const email = event.target.querySelector('#register-email').value;
    const password = event.target.querySelector('#register-password').value;

    // TODO: Adicionar validações mais robustas (e-mail válido, senha forte)
    // Usar uma função de validação do financeUtils.js

    const user = {
        name,
        email,
        password: btoa(password), // Codificação base64 simples, NÃO É CRIPTOGRAFIA REAL
        balance: 0,
        salary: null,
        goals: [],
        fixedExpenses: [],
        transactions: [],
        userData: { // Objeto para armazenar dados específicos do usuário
            salaryAmount: 0,
            salaryDay: 5,
            vacationPay: 0,
            thirteenthSalary: 0,
            onboardingComplete: false,
        }
    };

    try {
        const existingUser = await getDataByIndex('users', 'email', email);
        if (existingUser) {
            alert('Este e-mail já está cadastrado.');
            return;
        }

        const userId = await addData('users', user);
        console.log('Usuário registrado com ID:', userId);
        alert('Cadastro realizado com sucesso! Agora faça o login.');
        navigateTo('login-screen');

        // PONTO DE INTEGRAÇÃO FUTURA: FIREBASE AUTH
        /*
        // Futura integração com Firebase Auth:
        firebase.auth().createUserWithEmailAndPassword(email, password)
            .then((userCredential) => {
                const user = userCredential.user;
                console.log('Usuário criado no Firebase:', user.uid);
                // Salvar dados adicionais no Firestore ou Realtime Database
                // db.collection('users').doc(user.uid).set({ ... });
                alert('Cadastro realizado com sucesso! Faça o login.');
                navigateTo('login-screen');
            })
            .catch((error) => {
                console.error('Erro ao criar usuário no Firebase:', error);
                alert('Erro no cadastro: ' + error.message);
            });
        */

    } catch (error) {
        console.error('Erro ao registrar usuário:', error);
        alert('Ocorreu um erro no cadastro. Tente novamente.');
    }
}

/**
 * Gerencia a submissão do formulário de login.
 * @param {Event} event - O evento de submissão do formulário.
 */
async function handleLogin(event) {
    event.preventDefault();
    const email = event.target.querySelector('#login-email').value;
    const password = event.target.querySelector('#login-password').value;

    try {
        const user = await getDataByIndex('users', 'email', email);
        if (user && atob(user.password) === password) {
            console.log('Login bem-sucedido.');
            currentUserId = user.id;
            currentUsername = user.name;
            // Salva a sessão no LocalStorage
            localStorage.setItem('lastSession', JSON.stringify({ userId: user.id, username: user.name }));

            await loadUserData();
            navigateTo('dashboard-screen');

            // PONTO DE INTEGRAÇÃO FUTURA: FIREBASE AUTH
            /*
            // Futura integração com Firebase Auth:
            firebase.auth().signInWithEmailAndPassword(email, password)
                .then((userCredential) => {
                    const user = userCredential.user;
                    console.log('Login bem-sucedido no Firebase:', user.uid);
                    // Aqui você carregaria os dados do Firestore
                    navigateTo('dashboard-screen');
                })
                .catch((error) => {
                    alert('Erro no login: ' + error.message);
                });
            */
        } else {
            alert('E-mail ou senha incorretos.');
        }
    } catch (error) {
        console.error('Erro ao fazer login:', error);
        alert('Ocorreu um erro no login. Tente novamente.');
    }
}

/**
 * Carrega todos os dados do usuário do IndexedDB e atualiza a interface.
 */
async function loadUserData() {
    try {
        const user = await getDataByIndex('users', 'id', currentUserId);
        if (!user) {
            console.error('Usuário não encontrado.');
            return;
        }

        userGreeting.textContent = `Olá, ${user.name.split(' ')[0]}`;

        // Atualiza os elementos da interface com os dados do usuário
        updateDashboard(user);
        
        // Verifica se é a primeira vez que o usuário loga
        if (!user.userData.onboardingComplete) {
            showOnboardingSalario(user);
        }

    } catch (error) {
        console.error('Erro ao carregar dados do usuário:', error);
    }
}

/**
 * Mostra o modal de cadastro de salário para novos usuários.
 * @param {object} user - O objeto de usuário.
 */
function showOnboardingSalario(user) {
    // Implemente a lógica para mostrar o modal de salário automaticamente
    // O modal-backdrop deve ser ativado
    // e o salaryModal deve ser exibido.
    openModal('salary-modal');
}

/**
 * Atualiza os elementos visuais do dashboard com base nos dados do usuário.
 * @param {object} user - O objeto de usuário.
 */
function updateDashboard(user) {
    // 1. Atualizar Saldo
    currentBalanceEl.textContent = formatCurrency(user.balance || 0);

    // 2. Atualizar Próximo Salário
    if (user.userData.salaryDay) {
        const nextSalary = financeUtils.calculateNextSalaryDate(user.userData.salaryDay);
        nextSalaryDateEl.textContent = formatDate(nextSalary);
        const daysLeft = financeUtils.getDaysUntil(nextSalary);
        nextSalaryInfo.textContent = `${daysLeft} dia(s) restante(s)`;
    } else {
        nextSalaryDateEl.textContent = 'Configure seu salário';
        nextSalaryInfo.textContent = '';
    }

    // 3. Atualizar Score Financeiro
    const score = financeUtils.calculateFinancialScore(user);
    financialScoreValue.textContent = score;
    const scoreColor = score >= 80 ? 'green' : score >= 50 ? 'yellow' : 'red';
    financialScoreBar.style.width = `${score}%`;
    financialScoreBar.style.backgroundColor = scoreColor;
    scoreMessageEl.textContent = financeUtils.getScoreMessage(score);

    // 4. Atualizar Movimentações Recentes
    renderTransactions(user.transactions);
    
    // 5. Renderizar Gráficos (se o charts.js estiver carregado)
    if (window.charts) {
        charts.renderCategoryChart(user.transactions);
        charts.renderScoreEvolutionChart(user);
        charts.renderProjectionChart(user);
    }

    // 6. Renderizar Metas
    renderGoals(user.goals);

    // 7. Renderizar Calendário (Mês atual por padrão)
    renderCalendar(currentMonth, currentYear, user);
}

/*
============================================================
SECTION 4: FUNÇÕES DE TRANSAÇÕES E GASTOS
- Lógica para adicionar, listar e gerenciar movimentações financeiras.
============================================================
*/

/**
 * Gerencia a submissão do formulário de transação.
 * @param {Event} event - O evento de submissão.
 */
async function handleTransactionSubmit(event) {
    event.preventDefault();
    const description = transactionForm.querySelector('#transaction-description').value;
    const amount = parseFloat(transactionForm.querySelector('#transaction-amount').value);
    const type = transactionForm.querySelector('#transaction-type').value;
    const category = transactionForm.querySelector('#transaction-category').value || 'Não Categorizado';

    if (isNaN(amount) || amount <= 0) {
        alert('Por favor, insira um valor válido.');
        return;
    }

    const transaction = {
        userId: currentUserId,
        description,
        amount,
        type,
        category,
        date: new Date().toISOString(),
    };

    try {
        const user = await getDataByIndex('users', 'id', currentUserId);
        if (type === 'saida') {
            user.balance -= amount;
        } else {
            user.balance += amount;
        }
        user.transactions.unshift(transaction); // Adiciona ao início da lista
        await updateData('users', user);
        closeModal();
        updateDashboard(user);
        alert('Transação registrada com sucesso!');
        transactionForm.reset();
    } catch (error) {
        console.error('Erro ao registrar transação:', error);
        alert('Erro ao registrar a transação. Tente novamente.');
    }
}

/**
 * Renderiza a lista de transações recentes na interface.
 * @param {array} transactions - A lista de transações do usuário.
 */
function renderTransactions(transactions) {
    transactionsListEl.innerHTML = '';
    if (transactions.length === 0) {
        emptyTransactionsMessage.style.display = 'block';
        return;
    }
    emptyTransactionsMessage.style.display = 'none';

    transactions.slice(0, 10).forEach(transaction => {
        const li = document.createElement('li');
        li.innerHTML = `
            <div class="transaction-info">
                <strong>${transaction.description}</strong>
                <span class="small-info">${new Date(transaction.date).toLocaleDateString('pt-BR')}</span>
            </div>
            <span class="transaction-amount ${transaction.type === 'entrada' ? 'income' : 'expense'}">
                ${transaction.type === 'entrada' ? '+' : '-'} ${formatCurrency(transaction.amount)}
            </span>
        `;
        transactionsListEl.appendChild(li);
    });
}

/**
 * Atualiza o saldo do usuário com base no valor inserido e registra a diferença.
 * @param {Event} event - O evento de clique no botão.
 */
async function handleEditBalance(event) {
    const user = await getDataByIndex('users', 'id', currentUserId);
    const newBalanceStr = prompt(`Seu saldo atual é ${formatCurrency(user.balance)}. Qual é o novo saldo?`);
    if (newBalanceStr === null || newBalanceStr.trim() === '') {
        return;
    }
    const newBalance = parseFloat(newBalanceStr.replace(',', '.'));
    if (isNaN(newBalance)) {
        alert('Por favor, insira um valor numérico válido.');
        return;
    }

    const difference = newBalance - user.balance;
    const transactionType = difference >= 0 ? 'entrada' : 'saida';
    const description = difference >= 0 ? 'Ajuste de Saldo (Aumento)' : 'Ajuste de Saldo (Redução)';
    
    // Cria uma transação para registrar a alteração no histórico
    const transaction = {
        userId: currentUserId,
        description,
        amount: Math.abs(difference),
        type: transactionType,
        category: 'Ajuste',
        date: new Date().toISOString(),
    };
    
    user.balance = newBalance;
    user.transactions.unshift(transaction);

    try {
        await updateData('users', user);
        updateDashboard(user);
        alert('Saldo ajustado com sucesso e diferença registrada no extrato.');
    } catch (error) {
        console.error('Erro ao ajustar saldo:', error);
        alert('Erro ao ajustar o saldo. Tente novamente.');
    }
}

/*
============================================================
SECTION 5: FUNÇÕES DE METAS E CALENDÁRIO
- Lógica para gerenciar metas e o calendário financeiro.
============================================================
*/

/**
 * Gerencia a submissão do formulário de meta.
 * @param {Event} event - O evento de submissão.
 */
async function handleGoalSubmit(event) {
    event.preventDefault();
    const name = goalForm.querySelector('#goal-name').value;
    const amount = parseFloat(goalForm.querySelector('#goal-amount').value);
    const endDate = goalForm.querySelector('#goal-date').value;
    const currentSavings = parseFloat(goalForm.querySelector('#goal-current-savings').value);

    if (isNaN(amount) || amount <= 0 || !endDate) {
        alert('Por favor, preencha todos os campos corretamente.');
        return;
    }

    const goal = {
        id: Date.now(),
        name,
        targetAmount: amount,
        currentAmount: currentSavings,
        endDate,
        createdAt: new Date().toISOString(),
    };

    try {
        const user = await getDataByIndex('users', 'id', currentUserId);
        user.goals.push(goal);
        await updateData('users', user);
        closeModal();
        updateDashboard(user);
        alert('Meta criada com sucesso!');
        goalForm.reset();
    } catch (error) {
        console.error('Erro ao criar meta:', error);
        alert('Erro ao criar a meta. Tente novamente.');
    }
}

/**
 * Renderiza a lista de metas na interface.
 * @param {array} goals - A lista de metas do usuário.
 */
function renderGoals(goals) {
    goalListEl.innerHTML = '';
    if (goals.length === 0) {
        goalListEl.innerHTML = '<p class="empty-state">Nenhuma meta cadastrada.</p>';
        return;
    }

    goals.forEach(goal => {
        const li = document.createElement('li');
        li.classList.add('card', 'goal-item');
        
        const remaining = goal.targetAmount - goal.currentAmount;
        const progress = (goal.currentAmount / goal.targetAmount) * 100;
        const suggestion = financeUtils.getMonthlySavingsSuggestion(remaining, new Date(goal.endDate));
        const advice = financeUtils.getGoalAdvice(goal);

        li.innerHTML = `
            <h3>${goal.name}</h3>
            <p><strong>Meta:</strong> ${formatCurrency(goal.targetAmount)}</p>
            <p><strong>Falta:</strong> ${formatCurrency(remaining)}</p>
            <div class="progress-bar-container">
                <div class="progress-bar" style="width: ${progress}%"></div>
            </div>
            <p class="small-info">Progresso: ${progress.toFixed(2)}%</p>
            <p><strong>Sugestão de economia mensal:</strong> ${formatCurrency(suggestion)}</p>
            <p class="goal-advice">${advice}</p>
        `;
        goalListEl.appendChild(li);
    });
}

/**
 * Renderiza o calendário financeiro.
 * @param {number} month - O mês a ser renderizado (0-11).
 * @param {number} year - O ano a ser renderizado.
 * @param {object} user - O objeto de usuário com dados financeiros.
 */
function renderCalendar(month, year, user) {
    calendarGrid.innerHTML = '';
    calendarEventsList.innerHTML = '';
    const date = new Date(year, month, 1);
    currentMonthYear.textContent = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

    const firstDayIndex = date.getDay(); // 0 (Domingo) a 6 (Sábado)
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    // Adicionar dias vazios no início do mês
    for (let i = 0; i < firstDayIndex; i++) {
        const dayDiv = document.createElement('div');
        dayDiv.classList.add('calendar-day', 'inactive');
        calendarGrid.appendChild(dayDiv);
    }
    
    for (let i = 1; i <= daysInMonth; i++) {
        const dayDiv = document.createElement('div');
        dayDiv.classList.add('calendar-day');
        dayDiv.textContent = i;
        dayDiv.dataset.day = i;

        // Verificar eventos para este dia (contas fixas, parcelas, etc.)
        const hasEvent = financeUtils.checkEventsForDay(user, i, month, year);
        if (hasEvent) {
            dayDiv.classList.add('has-event');
            // Crie a lista de eventos para o dia
            const events = financeUtils.getEventsForDay(user, i, month, year);
            events.forEach(event => {
                const li = document.createElement('li');
                li.innerHTML = `<strong>${event.name}</strong> - ${formatCurrency(event.amount)}`;
                calendarEventsList.appendChild(li);
            });
        }
        
        calendarGrid.appendChild(dayDiv);
    }
}

/*
============================================================
SECTION 6: CHATBOT RULE-BASED
- Lógica simples de chatbot com base em regras (sem IA real).
- Responde a perguntas pré-definidas com base nos dados do usuário.
============================================================
*/

/**
 * Processa a pergunta do usuário e gera uma resposta.
 * @param {string} message - A mensagem do usuário.
 * @returns {string} A resposta do chatbot.
 */
async function processChatbotMessage(message) {
    const user = await getDataByIndex('users', 'id', currentUserId);
    const lowerCaseMessage = message.toLowerCase();

    if (lowerCaseMessage.includes('salário') && lowerCaseMessage.includes('próximo')) {
        if (!user.userData.salaryDay) {
            return 'Você ainda não configurou seu dia de pagamento. Por favor, vá para "Configurar Salário".';
        }
        const nextSalary = financeUtils.calculateNextSalaryDate(user.userData.salaryDay);
        const daysLeft = financeUtils.getDaysUntil(nextSalary);
        return `Seu próximo salário está previsto para o dia ${formatDate(nextSalary)}. Faltam ${daysLeft} dia(s).`;
    }

    if (lowerCaseMessage.includes('saldo') || lowerCaseMessage.includes('tenho em caixa')) {
        return `Seu saldo atual é de ${formatCurrency(user.balance)}.`;
    }

    if (lowerCaseMessage.includes('previsão') && lowerCaseMessage.includes('dezembro')) {
        const projection = financeUtils.projectUntilDecember(user);
        return `A previsão de saldo para o final de dezembro é de aproximadamente ${formatCurrency(projection)}. Lembre-se que essa é uma estimativa.`;
    }
    
    if (lowerCaseMessage.includes('score')) {
        const score = financeUtils.calculateFinancialScore(user);
        return `Seu score financeiro é de ${score}. ${financeUtils.getScoreMessage(score)}`;
    }

    // Resposta padrão para perguntas não reconhecidas
    return 'Desculpe, não entendi. Tente perguntar sobre "saldo", "próximo salário" ou "previsão para dezembro".';
}

/**
 * Adiciona uma mensagem ao chat.
 * @param {string} text - O texto da mensagem.
 * @param {string} type - O tipo da mensagem ('user' ou 'system').
 */
function addChatMessage(text, type) {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('message', `${type}-message`);
    messageDiv.textContent = text;
    chatMessagesEl.appendChild(messageDiv);
    // Rola para a última mensagem
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

/**
 * Gerencia o envio de mensagens no chatbot.
 * @param {Event} event - O evento de submissão do formulário.
 */
async function handleChatbotSubmit(event) {
    event.preventDefault();
    const userMessage = chatInput.value.trim();
    if (!userMessage) return;

    addChatMessage(userMessage, 'user');
    chatInput.value = '';

    const chatbotResponse = await processChatbotMessage(userMessage);
    setTimeout(() => {
        addChatMessage(chatbotResponse, 'system');
    }, 500);
}

/*
============================================================
SECTION 7: FUNÇÕES DE RELATÓRIOS E EXPORTAÇÃO
- Lógica para gerar relatórios e exportar dados para CSV.
============================================================
*/

/**
 * Gera e exibe um relatório de transações.
 */
async function generateReport() {
    const startDate = reportStartDate.value;
    const endDate = reportEndDate.value;
    if (!startDate || !endDate) {
        alert('Por favor, selecione as datas de início e fim.');
        return;
    }

    const user = await getDataByIndex('users', 'id', currentUserId);
    const transactions = user.transactions.filter(t => {
        const date = new Date(t.date).toISOString().split('T')[0];
        return date >= startDate && date <= endDate;
    });

    reportTableBody.innerHTML = '';
    if (transactions.length === 0) {
        reportTableBody.innerHTML = '<tr><td colspan="3">Nenhuma transação no período selecionado.</td></tr>';
        return;
    }

    let totalIncome = 0;
    let totalExpense = 0;

    transactions.forEach(t => {
        if (t.type === 'entrada') {
            totalIncome += t.amount;
        } else {
            totalExpense += t.amount;
        }
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${new Date(t.date).toLocaleDateString('pt-BR')}</td>
            <td>${t.description}</td>
            <td class="${t.type === 'entrada' ? 'income' : 'expense'}">${formatCurrency(t.amount)}</td>
        `;
        reportTableBody.appendChild(tr);
    });

    // Atualizar o resumo
    const reportSummary = document.getElementById('report-summary');
    reportSummary.innerHTML = `
        <p><strong>Total de Entradas:</strong> <span class="income">${formatCurrency(totalIncome)}</span></p>
        <p><strong>Total de Saídas:</strong> <span class="expense">${formatCurrency(totalExpense)}</span></p>
        <p><strong>Saldo do Período:</strong> ${formatCurrency(totalIncome - totalExpense)}</p>
    `;
}

/**
 * Exporta os dados do relatório para um arquivo CSV.
 */
async function exportCsv() {
    const startDate = reportStartDate.value;
    const endDate = reportEndDate.value;
    if (!startDate || !endDate) {
        alert('Por favor, gere o relatório primeiro.');
        return;
    }

    const user = await getDataByIndex('users', 'id', currentUserId);
    const transactions = user.transactions.filter(t => {
        const date = new Date(t.date).toISOString().split('T')[0];
        return date >= startDate && date <= endDate;
    });

    if (transactions.length === 0) {
        alert('Não há dados para exportar no período selecionado.');
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Data,Descrição,Tipo,Categoria,Valor\r\n";

    transactions.forEach(t => {
        const row = [
            new Date(t.date).toLocaleDateString('pt-BR'),
            t.description,
            t.type,
            t.category,
            t.amount.toFixed(2).replace('.', ',')
        ].join(',');
        csvContent += row + "\r\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `finclt_relatorio_${startDate}_a_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

/*
============================================================
SECTION 8: FUNÇÕES AUXILIARES
- Funções utilitárias que podem ser usadas em múltiplos lugares.
- Formatação de valores, etc.
============================================================
*/

/**
 * Formata um número para o formato de moeda BRL.
 * @param {number} value - O valor numérico.
 * @returns {string} O valor formatado.
 */
function formatCurrency(value) {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * Formata um objeto de data para uma string legível.
 * @param {Date} date - O objeto de data.
 * @returns {string} A data formatada.
 */
function formatDate(date) {
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
}

/**
 * Abre um modal específico.
 * @param {string} modalId - O ID do modal a ser aberto.
 */
function openModal(modalId) {
    modalBackdrop.style.display = 'flex';
    allModals.forEach(modal => {
        if (modal.id === modalId) {
            modal.style.display = 'block';
        } else {
            modal.style.display = 'none';
        }
    });
}

/**
 * Fecha todos os modais.
 */
function closeModal() {
    modalBackdrop.style.display = 'none';
    allModals.forEach(modal => {
        modal.style.display = 'none';
    });
}

/*
============================================================
SECTION 9: LISTENERS DE EVENTOS
- Configura todos os ouvintes de eventos para interações do usuário.
- Mantém o código de eventos em um único bloco.
============================================================
*/

document.addEventListener('DOMContentLoaded', async () => {
    await openDB();
    checkAuthStatus();
});

// Navegação entre telas de autenticação
document.getElementById('btn-show-login').addEventListener('click', () => navigateTo('login-screen'));
document.getElementById('btn-show-register').addEventListener('click', () => navigateTo('register-screen'));
document.getElementById('link-to-register').addEventListener('click', () => navigateTo('register-screen'));
document.getElementById('link-to-login').addEventListener('click', () => navigateTo('login-screen'));
backBtns.forEach(btn => btn.addEventListener('click', () => history.back())); // Navegação para trás

// Navegação do Dashboard
navItems.forEach(item => {
    item.addEventListener('click', (e) => {
        navItems.forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');
        const target = item.dataset.navTarget;
        document.querySelectorAll('.sub-page').forEach(page => {
            page.classList.remove('active');
            if (page.id === `page-${target}`) {
                page.classList.add('active');
            }
        });
    });
});

// Submissão de formulários
loginForm.addEventListener('submit', handleLogin);
registerForm.addEventListener('submit', handleRegister);
transactionForm.addEventListener('submit', handleTransactionSubmit);
salaryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = await getDataByIndex('users', 'id', currentUserId);
    user.userData.salaryAmount = parseFloat(document.getElementById('salary-amount').value);
    user.userData.salaryDay = parseInt(document.getElementById('salary-day').value);
    user.userData.thirteenthSalary = parseFloat(document.getElementById('salary-13th-value').value || 0);
    user.userData.vacationPay = parseFloat(document.getElementById('salary-vacation-value').value || 0);
    user.userData.onboardingComplete = true; // Marca o onboarding como completo
    await updateData('users', user);
    closeModal();
    updateDashboard(user);
    alert('Configurações de salário salvas com sucesso!');
});
goalForm.addEventListener('submit', handleGoalSubmit);

// Botões do Dashboard e Modais
document.getElementById('btn-add-entry').addEventListener('click', () => {
    transactionForm.querySelector('#transaction-type').value = 'entrada';
    openModal('transaction-modal');
});
document.getElementById('btn-add-exit').addEventListener('click', () => {
    transactionForm.querySelector('#transaction-type').value = 'saida';
    openModal('transaction-modal');
});
document.getElementById('btn-edit-balance').addEventListener('click', handleEditBalance);
document.getElementById('fab-add-transaction').addEventListener('click', () => openModal('transaction-modal'));
document.querySelector('.chat-btn').addEventListener('click', () => openModal('chatbot-modal'));
document.getElementById('btn-add-goal').addEventListener('click', () => openModal('goal-modal'));
closeModalBtns.forEach(btn => btn.addEventListener('click', closeModal));
modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) {
        closeModal();
    }
});

// Chatbot
chatForm.addEventListener('submit', handleChatbotSubmit);

// Calendário
document.getElementById('prev-month-btn').addEventListener('click', async () => {
    currentMonth--;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    const user = await getDataByIndex('users', 'id', currentUserId);
    renderCalendar(currentMonth, currentYear, user);
});
document.getElementById('next-month-btn').addEventListener('click', async () => {
    currentMonth++;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    const user = await getDataByIndex('users', 'id', currentUserId);
    renderCalendar(currentMonth, currentYear, user);
});

// Relatórios
document.getElementById('btn-generate-report').addEventListener('click', generateReport);
document.getElementById('btn-export-csv').addEventListener('click', exportCsv);