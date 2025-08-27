/*
============================================================
charts.js - Módulo de Renderização de Gráficos
============================================================
Autor: Seu Nome (como desenvolvedor sênior)
Data: 27 de agosto de 2025
Descrição: Este módulo utiliza a API Canvas para criar gráficos
dinâmicos e visuais. Ele é responsável pela apresentação gráfica
dos dados financeiros do usuário, como gastos por categoria,
evolução do score e projeção de saldo. As funções aqui são
puramente de renderização e dependem dos dados fornecidos
pelo `app.js`.
============================================================
*/

// Objeto global para exportar as funções de gráficos
window.charts = {
    /**
     * Renderiza o gráfico de gastos por categoria em um Canvas.
     * Tipo: Gráfico de Pizza (Donut).
     * @param {Array<Object>} transactions - A lista de transações do usuário.
     */
    renderCategoryChart: function(transactions) {
        const canvas = document.getElementById('category-chart');
        if (!canvas) return; // Garante que o elemento existe
        const ctx = canvas.getContext('2d');
        const chartData = this._processCategoryData(transactions);

        // Limpa o canvas para evitar sobreposição de desenhos
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Se não houver dados, exibe uma mensagem
        if (Object.keys(chartData.data).length === 0) {
            this._drawTextOnCanvas(ctx, 'Nenhum gasto registrado este mês.');
            return;
        }

        const total = Object.values(chartData.data).reduce((sum, value) => sum + value, 0);
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const radius = Math.min(centerX, centerY) - 20;
        let currentAngle = 0;

        // Desenha as fatias do gráfico
        Object.keys(chartData.data).forEach((category, index) => {
            const value = chartData.data[category];
            const sliceAngle = (value / total) * 2 * Math.PI;

            ctx.beginPath();
            ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
            ctx.lineTo(centerX, centerY);
            ctx.fillStyle = this._getChartColor(index);
            ctx.fill();

            // Desenha a legenda da porcentagem no centro da fatia
            const labelAngle = currentAngle + sliceAngle / 2;
            const labelX = centerX + Math.cos(labelAngle) * (radius / 2);
            const labelY = centerY + Math.sin(labelAngle) * (radius / 2);
            const percentage = ((value / total) * 100).toFixed(0);

            ctx.fillStyle = '#fff';
            ctx.font = '12px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${percentage}%`, labelX, labelY);

            currentAngle += sliceAngle;
        });

        // Desenha o círculo interno para criar o efeito de donut
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius * 0.6, 0, 2 * Math.PI);
        ctx.fillStyle = '#fff';
        ctx.fill();

        // Desenha a legenda ao lado do gráfico
        const legendX = centerX + radius + 20;
        let legendY = centerY - (Object.keys(chartData.data).length * 15) / 2;
        Object.keys(chartData.data).forEach((category, index) => {
            ctx.fillStyle = this._getChartColor(index);
            ctx.fillRect(legendX, legendY - 8, 10, 10);
            ctx.fillStyle = '#2c3e50';
            ctx.font = '12px Arial';
            ctx.textAlign = 'left';
            ctx.fillText(category, legendX + 15, legendY);
            legendY += 15;
        });
    },

    /**
     * Processa os dados de transação para o gráfico de categorias.
     * @param {Array<Object>} transactions - A lista de transações.
     * @returns {Object} Um objeto com a categoria e o total gasto.
     * @private
     */
    _processCategoryData: function(transactions) {
        const categoryData = {};
        const currentMonth = new Date().getMonth();

        transactions.forEach(t => {
            const transactionDate = new Date(t.date);
            if (t.type === 'saida' && transactionDate.getMonth() === currentMonth) {
                const category = t.category || 'Outros';
                if (!categoryData[category]) {
                    categoryData[category] = 0;
                }
                categoryData[category] += t.amount;
            }
        });
        
        return { data: categoryData };
    },

    /**
     * Renderiza um gráfico de linha para a evolução do score financeiro.
     * Tipo: Gráfico de Linha.
     * @param {Object} user - O objeto do usuário.
     */
    renderScoreEvolutionChart: function(user) {
        const canvas = document.getElementById('score-evolution-chart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const scores = this._getHistoricalScores(user);

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (scores.length <= 1) {
            this._drawTextOnCanvas(ctx, 'Precisa de mais dados para o gráfico de evolução.');
            return;
        }

        const padding = 30;
        const chartWidth = canvas.width - padding * 2;
        const chartHeight = canvas.height - padding * 2;
        const maxScore = 100;
        const minScore = 0;

        // Desenha os eixos
        ctx.beginPath();
        ctx.moveTo(padding, padding);
        ctx.lineTo(padding, chartHeight + padding);
        ctx.lineTo(chartWidth + padding, chartHeight + padding);
        ctx.strokeStyle = '#ccc';
        ctx.stroke();

        // Desenha os pontos de dados
        ctx.beginPath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#3498db';
        
        scores.forEach((score, index) => {
            const x = padding + (index / (scores.length - 1)) * chartWidth;
            const y = padding + chartHeight - ((score - minScore) / (maxScore - minScore)) * chartHeight;
            
            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
            // Desenha os círculos dos pontos
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, 2 * Math.PI);
            ctx.fillStyle = '#3498db';
            ctx.fill();
            ctx.moveTo(x, y);
        });
        ctx.stroke();

        // Rótulos do eixo Y
        ctx.fillStyle = '#7f8c8d';
        ctx.textAlign = 'right';
        ctx.fillText('100', padding - 5, padding);
        ctx.fillText('0', padding - 5, chartHeight + padding);

        // Rótulos do eixo X (mês)
        ctx.textAlign = 'center';
        const labels = this._getHistoricalScoreLabels(scores.length);
        labels.forEach((label, index) => {
            const x = padding + (index / (labels.length - 1)) * chartWidth;
            ctx.fillText(label, x, chartHeight + padding + 15);
        });
    },

    /**
     * Simula dados históricos do score financeiro para o gráfico.
     * Em uma aplicação real, esses dados seriam salvos mensalmente.
     * @param {Object} user - O objeto do usuário.
     * @returns {Array<Number>} Uma lista de scores simulados.
     * @private
     */
    _getHistoricalScores: function(user) {
        // Simulação: A cada 10 transações, o score muda um pouco
        const baseScore = window.financeUtils.calculateFinancialScore(user);
        const scores = [baseScore];
        for (let i = 0; i < 5; i++) { // Simula 5 meses
            const change = Math.random() * 20 - 10; // Variação de -10 a +10
            let newScore = scores[scores.length - 1] + change;
            newScore = Math.max(0, Math.min(100, newScore));
            scores.push(newScore);
        }
        return scores;
    },
    
    /**
     * Retorna os rótulos de mês para o gráfico de evolução do score.
     * @param {number} count - O número de rótulos a serem gerados.
     * @returns {Array<string>} Uma lista de nomes de meses abreviados.
     * @private
     */
    _getHistoricalScoreLabels: function(count) {
        const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        const currentMonthIndex = new Date().getMonth();
        const labels = [];
        for (let i = count - 1; i >= 0; i--) {
            const monthIndex = (currentMonthIndex - i + 12) % 12;
            labels.unshift(months[monthIndex]);
        }
        return labels;
    },

    /**
     * Renderiza o gráfico de projeção de saldo até dezembro.
     * Tipo: Gráfico de Linha.
     * @param {Object} user - O objeto do usuário.
     */
    renderProjectionChart: function(user) {
        const canvas = document.getElementById('projection-chart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const projectionData = this._getProjectionData(user);

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (Object.keys(projectionData.data).length === 0) {
            this._drawTextOnCanvas(ctx, 'Dados insuficientes para a projeção.');
            return;
        }

        const padding = 30;
        const chartWidth = canvas.width - padding * 2;
        const chartHeight = canvas.height - padding * 2;
        
        const values = Object.values(projectionData.data);
        const maxValue = Math.max(...values, 0);
        const minValue = Math.min(...values, 0);
        const valueRange = maxValue - minValue;
        const zeroY = padding + chartHeight * (maxValue / valueRange);

        // Desenha os eixos
        ctx.beginPath();
        ctx.moveTo(padding, padding);
        ctx.lineTo(padding, chartHeight + padding); // Eixo Y
        ctx.moveTo(padding, zeroY); // Eixo X (linha zero)
        ctx.lineTo(chartWidth + padding, zeroY);
        ctx.strokeStyle = '#ccc';
        ctx.stroke();

        // Desenha a linha de projeção
        ctx.beginPath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#2ecc71';
        
        Object.keys(projectionData.data).forEach((month, index) => {
            const value = projectionData.data[month];
            const x = padding + (index / (Object.keys(projectionData.data).length - 1)) * chartWidth;
            const y = zeroY - ((value / valueRange) * chartHeight);

            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.stroke();

        // Desenha os rótulos
        ctx.fillStyle = '#7f8c8d';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(window.formatCurrency(maxValue), padding - 5, padding);
        ctx.fillText(window.formatCurrency(minValue), padding - 5, chartHeight + padding);
        
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        Object.keys(projectionData.data).forEach((month, index) => {
            const x = padding + (index / (Object.keys(projectionData.data).length - 1)) * chartWidth;
            ctx.fillText(month, x, chartHeight + padding + 5);
        });
    },

    /**
     * Processa os dados para o gráfico de projeção até dezembro.
     * @param {Object} user - O objeto do usuário.
     * @returns {Object} Um objeto com os dados de projeção.
     * @private
     */
    _getProjectionData: function(user) {
        const monthlyProjections = {};
        let currentBalance = user.balance || 0;
        const today = new Date();
        let currentMonth = today.getMonth();
        const currentYear = today.getFullYear();
        
        const salaryAmount = user.userData.salaryAmount;
        const salaryDay = user.userData.salaryDay;
        
        // Simulação de despesas mensais baseada nas últimas transações
        const lastMonthExpenses = user.transactions
            .filter(t => t.type === 'saida' && new Date(t.date).getMonth() === ((today.getMonth() - 1 + 12) % 12))
            .reduce((sum, t) => sum + t.amount, 0);
        const monthlyAverageExpense = lastMonthExpenses > 0 ? lastMonthExpenses : 1500; // Valor padrão se não houver dados

        while (currentMonth <= 11) {
            const monthName = new Date(currentYear, currentMonth).toLocaleDateString('pt-BR', { month: 'short' });

            // Adiciona salário se ainda não foi recebido no mês atual ou se for um novo mês
            if (currentMonth !== today.getMonth() || today.getDate() < salaryDay) {
                currentBalance += salaryAmount;
            }
            
            // Adiciona 13º em dezembro
            if (currentMonth === 11) {
                currentBalance += user.userData.thirteenthSalary || salaryAmount;
            }
            
            // Subtrai despesas médias
            currentBalance -= monthlyAverageExpense;

            monthlyProjections[monthName] = currentBalance;
            currentMonth++;
        }
        
        return { data: monthlyProjections };
    },

    /**
     * Função utilitária para desenhar um texto centralizado no Canvas.
     * Usada para mensagens de estado vazio.
     * @param {CanvasRenderingContext2D} ctx - O contexto de desenho do Canvas.
     * @param {string} text - O texto a ser exibido.
     * @private
     */
    _drawTextOnCanvas: function(ctx, text) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.fillStyle = '#7f8c8d';
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, ctx.canvas.width / 2, ctx.canvas.height / 2);
    },

    /**
     * Retorna uma cor para o gráfico de pizza, com base no índice.
     * @param {number} index - O índice da fatia.
     * @returns {string} O código de cor.
     * @private
     */
    _getChartColor: function(index) {
        const colors = [
            '#3498db', '#e74c3c', '#2ecc71', '#f1c40f', '#9b59b6',
            '#34495e', '#1abc9c', '#95a5a6', '#f39c12', '#d35400'
        ];
        return colors[index % colors.length];
    }
};