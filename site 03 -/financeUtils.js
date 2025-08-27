/*
============================================================
financeUtils.js - Funções Auxiliares e Cálculos Financeiros
============================================================
Autor: Seu Nome (como desenvolvedor sênior)
Data: 27 de agosto de 2025
Descrição: Este arquivo contém funções utilitárias e lógicas de negócio
para cálculos financeiros, manipulação de datas, validações e a determinação
do score financeiro. Elas são puras e não interagem diretamente com o DOM.
============================================================
*/

// Objeto global para exportar as funções
// 'window' é usado para disponibilizar o objeto globalmente para 'app.js'
window.financeUtils = {
    /**
     * Valida um endereço de e-mail.
     * @param {string} email - O e-mail a ser validado.
     * @returns {boolean} Retorna `true` se o e-mail for válido, caso contrário, `false`.
     */
    validateEmail: function(email) {
        const re = /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
        return re.test(String(email).toLowerCase());
    },

    /**
     * Calcula a próxima data de recebimento do salário com base no dia útil.
     * Assume que o 5º dia útil pode cair entre o dia 1 e 7.
     * @param {number} salaryDay - O dia do mês em que o salário é pago (e.g., 5).
     * @returns {Date} O objeto `Date` da próxima data de pagamento.
     */
    calculateNextSalaryDate: function(salaryDay) {
        const today = new Date();
        let year = today.getFullYear();
        let month = today.getMonth();
        let day = today.getDate();

        // Se o dia do salário já passou neste mês, muda para o próximo mês
        if (day >= salaryDay) {
            month++;
            if (month > 11) {
                month = 0;
                year++;
            }
        }

        let salaryDate = new Date(year, month, salaryDay);

        // Lógica para 5º dia útil (exemplo mais complexo, aqui simplificado)
        // Uma implementação mais robusta checaria feriados e sábados/domingos.
        // Por simplicidade, vamos apenas verificar fins de semana.
        while (salaryDate.getDay() === 0 || salaryDate.getDay() === 6) {
            salaryDate.setDate(salaryDate.getDate() + 1);
        }

        return salaryDate;
    },

    /**
     * Calcula o número de dias até uma data.
     * @param {Date} targetDate - A data alvo.
     * @returns {number} O número de dias restantes.
     */
    getDaysUntil: function(targetDate) {
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Zera o horário para a precisão do dia
        const diffTime = targetDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays;
    },

    /**
     * Calcula o score financeiro do usuário (0-100).
     * A lógica é uma regra de negócio simples e pode ser expandida.
     * @param {object} user - O objeto do usuário com seus dados financeiros.
     * @returns {number} O score financeiro calculado.
     */
    calculateFinancialScore: function(user) {
        let score = 50; // Começa com um score base

        // Peso 1: Saldo positivo
        if (user.balance > 0) {
            score += 10;
        } else {
            score -= 10;
        }

        // Peso 2: Saldo em relação ao salário (Ex: se o saldo é maior que o salário, score aumenta)
        if (user.userData.salaryAmount && user.balance > user.userData.salaryAmount) {
            score += 10;
        } else if (user.userData.salaryAmount && user.balance < 0) {
            score -= 10;
        }
        
        // Peso 3: Metas (se houver pelo menos uma meta e houver progresso)
        const hasGoals = user.goals && user.goals.length > 0;
        if (hasGoals) {
            score += 10;
            const hasProgress = user.goals.some(goal => goal.currentAmount > 0);
            if (hasProgress) {
                score += 10;
            }
        } else {
            score -= 5; // Penaliza levemente a falta de planejamento
        }
        
        // Peso 4: Movimentações (se o número de saídas é controlado)
        // Isso é uma simplificação, idealmente checaria gastos excessivos
        const transactions = user.transactions || [];
        const monthlyExpenses = transactions.filter(t => t.type === 'saida' && new Date(t.date).getMonth() === new Date().getMonth()).length;
        if (monthlyExpenses < 5) {
            score += 5;
        } else if (monthlyExpenses > 20) {
            score -= 5;
        }

        // Garantir que o score esteja entre 0 e 100
        return Math.max(0, Math.min(100, score));
    },

    /**
     * Retorna uma mensagem de texto com base no score financeiro.
     * @param {number} score - O score financeiro do usuário.
     * @returns {string} A mensagem correspondente.
     */
    getScoreMessage: function(score) {
        if (score >= 85) {
            return 'Excelente! Você está no caminho certo para a saúde financeira.';
        } else if (score >= 70) {
            return 'Muito bom! Continue com o ótimo trabalho e planejamento.';
        } else if (score >= 50) {
            return 'Bom. Há espaço para melhorias, mas você está em um bom estado.';
        } else if (score >= 30) {
            return 'Atenção. Seus hábitos podem estar prejudicando suas finanças. Organize-se!';
        } else {
            return 'Crítico! É hora de reavaliar seus gastos e buscar ajuda.';
        }
    },

    /**
     * Projeta o saldo até o final de dezembro.
     * Considera entradas de salário e saídas de despesas fixas.
     * @param {object} user - O objeto do usuário.
     * @returns {number} O saldo projetado para 31 de dezembro.
     */
    projectUntilDecember: function(user) {
        let projectedBalance = user.balance || 0;
        const today = new Date();
        let currentMonth = today.getMonth();
        const currentYear = today.getFullYear();

        const salaryAmount = user.userData.salaryAmount;
        const salaryDay = user.userData.salaryDay;
        const fixedExpenses = user.fixedExpenses || [];

        // Adiciona as despesas recorrentes mensais ao cálculo
        const monthlyFixedExpenseTotal = fixedExpenses.reduce((sum, exp) => sum + exp.amount, 0);

        // Loop pelos meses restantes até dezembro
        while (currentMonth <= 11) {
            const date = new Date(currentYear, currentMonth, 1);
            
            // Contabiliza o salário, se aplicável (assumindo que já recebeu o deste mês)
            if (date.getMonth() !== today.getMonth() || today.getDate() < salaryDay) {
                projectedBalance += salaryAmount;
            }
            
            // Contabiliza o 13º em dezembro
            if (currentMonth === 11) {
                projectedBalance += user.userData.thirteenthSalary || salaryAmount;
            }

            // Subtrai despesas fixas do mês
            projectedBalance -= monthlyFixedExpenseTotal;

            currentMonth++;
        }

        return projectedBalance;
    },

    /**
     * Retorna uma sugestão de economia mensal para uma meta.
     * @param {number} remainingAmount - O valor restante para a meta.
     * @param {string} endDate - A data final da meta no formato 'YYYY-MM-DD'.
     * @returns {number} O valor de poupança mensal sugerido.
     */
    getMonthlySavingsSuggestion: function(remainingAmount, endDate) {
        const today = new Date();
        const end = new Date(endDate);
        const months = (end.getFullYear() - today.getFullYear()) * 12;
        const remainingMonths = months - (today.getMonth() - end.getMonth());
        
        if (remainingMonths <= 0) {
            return remainingAmount; // A meta já passou ou é para o mês atual
        }
        
        return remainingAmount / remainingMonths;
    },

    /**
     * Retorna um conselho simples com base no progresso da meta.
     * @param {object} goal - O objeto da meta.
     * @returns {string} O conselho correspondente.
     */
    getGoalAdvice: function(goal) {
        const progress = (goal.currentAmount / goal.targetAmount) * 100;
        if (progress >= 100) {
            return 'Parabéns, meta alcançada! 🎉';
        } else if (progress > 75) {
            return 'Quase lá! Continue o ritmo e você chegará ao seu objetivo.';
        } else if (progress > 50) {
            return 'Ótimo progresso! Mantenha a disciplina para alcançar a meta.';
        } else if (progress > 25) {
            return 'Você está no caminho certo. Pequenos passos levam a grandes conquistas.';
        } else {
            return 'O início é a parte mais difícil. Concentre-se nas economias mensais sugeridas!';
        }
    },

    /**
     * Verifica se há eventos financeiros em um determinado dia do mês.
     * @param {object} user - O objeto do usuário.
     * @param {number} day - O dia do mês.
     * @param {number} month - O mês (0-11).
     * @param {number} year - O ano.
     * @returns {boolean} Retorna `true` se houver eventos, `false` caso contrário.
     */
    checkEventsForDay: function(user, day, month, year) {
        // Exemplo: verificar se o dia do salário cai nesta data
        if (user.userData.salaryDay === day) {
            return true;
        }
        // Exemplo: verificar se uma despesa fixa vence neste dia
        const fixedExpenseDue = (user.fixedExpenses || []).some(exp => {
            const dueDate = new Date(exp.dueDate);
            return dueDate.getDate() === day && dueDate.getMonth() === month && dueDate.getFullYear() === year;
        });
        if (fixedExpenseDue) {
            return true;
        }

        // TODO: Adicionar lógica para compras parceladas, dívidas, etc.
        // ex: user.installmentPlans.some(...)

        return false;
    },

    /**
     * Retorna a lista de eventos financeiros para um dia específico.
     * @param {object} user - O objeto do usuário.
     * @param {number} day - O dia do mês.
     * @param {number} month - O mês (0-11).
     * @param {number} year - O ano.
     * @returns {array} Uma lista de objetos de evento.
     */
    getEventsForDay: function(user, day, month, year) {
        const events = [];

        // Evento de Salário
        if (user.userData.salaryDay === day) {
            events.push({
                name: 'Salário (recebimento)',
                amount: user.userData.salaryAmount,
                type: 'entrada'
            });
        }

        // Despesas Fixas
        (user.fixedExpenses || []).forEach(exp => {
            const dueDate = new Date(exp.dueDate);
            if (dueDate.getDate() === day && dueDate.getMonth() === month && dueDate.getFullYear() === year) {
                events.push({
                    name: `Conta: ${exp.name}`,
                    amount: exp.amount,
                    type: 'saida'
                });
            }
        });

        // TODO: Adicionar lógica para outros tipos de eventos (dívidas, compras, etc.)
        
        return events;
    }
};