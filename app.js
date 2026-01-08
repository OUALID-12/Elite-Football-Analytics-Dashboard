class ProStatsApp {
    constructor() {
        this.players = [];
        this.selectedForCompare = [null, null];
        this.squad = {};
        this.duelState = {
            scores: [0, 0],
            round: 0,
            active: false
        };
        this.activeSquadSpot = null;
        this.charts = {};

        this.init();
    }

    async init() {
        this.bindEvents();
        await this.loadData();
        this.switchTab('dashboard');
        this.renderAll();
        document.getElementById('globalLoading').style.display = 'none';
        window.app = this; // Global access for inline onclicks
    }

    bindEvents() {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', () => this.switchTab(item.dataset.tab));
        });

        document.getElementById('globalSearch').addEventListener('input', (e) => this.handleGlobalSearch(e.target.value));

        document.querySelectorAll('.sort-btn').forEach(btn => {
            btn.addEventListener('click', () => this.handleSort(btn));
        });

        document.querySelector('.close-modal').onclick = () => {
            document.getElementById('playerModal').style.display = 'none';
        };

        ['p1', 'p2'].forEach((id, idx) => {
            const input = document.getElementById(`${id}-search`);
            input.addEventListener('input', (e) => this.searchForCompare(e.target.value, id, idx));
        });

        document.querySelectorAll('.zone').forEach(zone => {
            zone.onclick = () => this.handleSquadSpotClick(zone);
        });

        // Duel
        document.getElementById('startDuel').onclick = () => this.startSkillDuel();

        document.getElementById('clearSquad').onclick = () => this.resetSquad();
    }

    async loadData() {
        try {
            const response = await fetch('players.csv');
            const text = await response.text();
            this.players = this.parseCSV(text);
        } catch (err) {
            console.error('Data failed to load:', err);
        }
    }

    parseCSV(text) {
        const lines = text.split('\n');
        const headers = lines[0].split(',').map(h => h.trim());
        const result = [];

        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            const regex = /(".*?"|[^",\s]+)(?=\s*,|\s*$)/g;
            const values = line.match(regex) || [];
            const player = {};
            headers.forEach((header, idx) => {
                let val = values[idx] || '';
                val = val.replace(/^"(.*)"$/, '$1');
                player[header] = isNaN(val) || val === '' ? val : parseFloat(val);
            });
            result.push(player);
        }
        return result;
    }

    switchTab(tabId) {
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

        const content = document.getElementById(`tab-${tabId}`);
        const nav = document.querySelector(`[data-tab="${tabId}"]`);
        if (content) content.classList.add('active');
        if (nav) nav.classList.add('active');

        const titles = {
            dashboard: ["Intelligence Dashboard", "Real-time market analytics and player insights."],
            registry: ["Player Registry", "Full access to the global personnel database."],
            scouting: ["Scouting Lab", "Discovering hidden assets and undervalued talents."],
            comparison: ["H2H Comparison", "Surgical analysis between two elite players."],
            squad: ["Squad Builder", "Tactical formation and personnel management."],
            analytics: ["Data Insights", "Deep statistical distributions of the database."]
        };

        document.getElementById('currentTabTitle').textContent = titles[tabId][0];
        document.getElementById('currentTabDesc').textContent = titles[tabId][1];

        if (tabId === 'dashboard') this.renderDashboard();
    }

    renderAll() {
        this.renderRegistry();
        this.renderScouting();
        this.renderDashboard();
    }

    renderDashboard() {
        const top10 = [...this.players].sort((a, b) => (b.overall_rating || 0) - (a.overall_rating || 0)).slice(0, 8);
        const tbody = document.getElementById('topTableBody');
        tbody.innerHTML = '';

        top10.forEach(p => {
            const tr = document.createElement('tr');
            tr.style.cursor = 'pointer';
            tr.innerHTML = `
                <td><strong>${p.name}</strong></td>
                <td><span class="rating-badge">${p.overall_rating}</span></td>
                <td>${p.positions}</td>
                <td style="color:var(--success)">€${(p.value_euro || 0).toLocaleString()}</td>
            `;
            tr.onclick = () => this.showPlayerProfile(p);
            tbody.appendChild(tr);
        });

        document.getElementById('dashTotalPlayers').textContent = this.players.length;
        const avgPot = this.players.reduce((a, b) => a + (b.potential || 0), 0) / (this.players.length || 1);
        document.getElementById('dashAvgPotential').textContent = Math.round(avgPot);

        const totalVal = this.players.reduce((a, b) => a + (b.value_euro || 0), 0);
        document.getElementById('dashTotalValue').textContent = `€${(totalVal / 1000000).toFixed(1)}M`;

        this.renderSmallChart();
    }

    renderSmallChart() {
        const canvas = document.getElementById('overviewChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (this.charts.overview) this.charts.overview.destroy();

        const ratings = [80, 82, 84, 86, 88, 90, 92, 94];
        const counts = ratings.map(r => this.players.filter(p => p.overall_rating >= r && p.overall_rating < r + 2).length);

        this.charts.overview = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ratings.map(r => `${r}+`),
                datasets: [{
                    label: 'Players',
                    data: counts,
                    backgroundColor: '#8b5cf6',
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: {
                    x: { ticks: { color: '#94a3b8' }, grid: { display: false } },
                    y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
                }
            }
        });
    }

    renderRegistry(data = this.players) {
        const tbody = document.getElementById('registryBody');
        if (!tbody) return;
        tbody.innerHTML = '';
        data.forEach(p => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${p.name}</strong></td>
                <td>${p.age}</td>
                <td>${p.nationality}</td>
                <td><span class="rating-badge">${p.overall_rating}</span></td>
                <td>${p.potential}</td>
                <td style="color:var(--success)">€${(p.value_euro || 0).toLocaleString()}</td>
                <td><button class="btn-sm" onclick="app.showPlayerProfileByName('${p.name.replace("'", "\\'")}')">View</button></td>
            `;
            tbody.appendChild(tr);
        });
    }

    renderScouting() {
        const grid = document.getElementById('gemsGrid');
        if (!grid) return;
        grid.innerHTML = '';

        const gems = this.players
            .filter(p => (p.age || 100) < 24 && (p.potential || 0) > 85)
            .map(p => {
                const growth = (p.potential || 0) - (p.overall_rating || 0);
                const roi = Math.round((growth * 100) / (p.overall_rating || 1));
                return { ...p, roi };
            })
            .sort((a, b) => b.roi - a.roi)
            .slice(0, 16);

        gems.forEach(p => {
            const card = document.createElement('div');
            card.className = 'gem-card';
            card.innerHTML = `
                <span class="label">${p.positions}</span>
                <h4>${p.name}</h4>
                <div class="gem-stats">
                    <span>POT: <strong>${p.potential}</strong></span>
                    <span>VAL: <strong>€${((p.value_euro || 0) / 1000000).toFixed(1)}M</strong></span>
                </div>
                <div class="roi-zone">
                    <span class="label">GROWTH SCORE</span>
                    <div class="gem-roi">+${p.roi}%</div>
                </div>
                <button class="btn-outline-sm" onclick="app.showPlayerProfileByName('${p.name.replace("'", "\\'")}')">Full Report</button>
            `;
            grid.appendChild(card);
        });
    }

    showPlayerProfile(player) {
        document.getElementById('modalPlayerName').textContent = player.name;
        document.getElementById('modalPlayerPosition').textContent = player.positions;
        document.getElementById('modalPlayerNation').textContent = player.nationality;
        document.getElementById('modalPlayerAge').textContent = `${player.age} Yrs`;
        document.getElementById('modalPlayerOVR').textContent = player.overall_rating;
        document.getElementById('modalPlayerPOT').textContent = player.potential;

        this.renderRadar(player);
        this.generateAIScoutReport(player);

        const attrList = document.getElementById('modalAttributes');
        attrList.innerHTML = '';
        const keyAttrs = ['finishing', 'short_passing', 'dribbling', 'sprint_speed', 'stamina', 'strength', 'vision', 'composure'];
        keyAttrs.forEach(key => {
            const div = document.createElement('div');
            div.className = 'attr-row';
            div.innerHTML = `<span class="n">${key.replace('_', ' ')}</span><span class="v">${player[key] || '--'}</span>`;
            attrList.appendChild(div);
        });

        document.getElementById('playerModal').style.display = 'block';
    }

    showPlayerProfileByName(name) {
        const p = this.players.find(x => x.name === name);
        if (p) this.showPlayerProfile(p);
    }

    renderRadar(player) {
        const canvas = document.getElementById('playerRadarChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (this.charts.radar) this.charts.radar.destroy();

        const data = [
            player.sprint_speed || 50,
            player.finishing || 50,
            player.short_passing || 50,
            player.dribbling || 50,
            player.standing_tackle || 50,
            player.strength || 50
        ];

        this.charts.radar = new Chart(ctx, {
            type: 'radar',
            data: {
                labels: ['Pace', 'Shooting', 'Passing', 'Dribbling', 'Defending', 'Physical'],
                datasets: [{
                    label: 'Stats',
                    data: data,
                    backgroundColor: 'rgba(139, 92, 246, 0.2)',
                    borderColor: '#8b5cf6',
                    pointBackgroundColor: '#8b5cf6'
                }]
            },
            options: {
                scales: {
                    r: {
                        beginAtZero: true, max: 100, ticks: { display: false },
                        grid: { color: 'rgba(255,255,255,0.1)' },
                        pointLabels: { color: '#94a3b8' }
                    }
                },
                plugins: { legend: { display: false } }
            }
        });
    }

    generateAIScoutReport(player) {
        let report = `${player.name} is a ${player.age}-year-old asset from ${player.nationality}. `;
        if (player.overall_rating > 90) report += "A world-class talent who dictates the match flow. ";
        else if (player.potential > 88) report += "A high-potential investment for long-term growth. ";
        if (player.finishing > 85) report += "Lethal precision inside the box. ";
        if (player.vision > 85) report += "Elite strategic awareness. ";
        document.getElementById('modalAISummary').textContent = report;
    }

    searchForCompare(val, sideId, slotIdx) {
        const resultsEl = document.getElementById(`${sideId}-results`);
        if (val.length < 2) {
            resultsEl.classList.add('hidden');
            return;
        }
        const matches = this.players.filter(p => p.name.toLowerCase().includes(val.toLowerCase())).slice(0, 5);
        resultsEl.innerHTML = '';
        matches.forEach(m => {
            const div = document.createElement('div');
            div.textContent = `${m.name} (${m.overall_rating})`;
            div.onclick = () => this.selectPlayerForCompare(m, sideId, slotIdx);
            resultsEl.appendChild(div);
        });
        resultsEl.classList.remove('hidden');
    }

    selectPlayerForCompare(player, sideId, slotIdx) {
        this.selectedForCompare[slotIdx] = player;
        document.getElementById(`${sideId}-search`).value = player.name;
        document.getElementById(`${sideId}-results`).classList.add('hidden');
        this.runComparison();
    }

    runComparison() {
        const [p1, p2] = this.selectedForCompare;
        if (!p1 || !p2) return;
        document.getElementById('h2h-placeholder').style.display = 'none';
        document.getElementById('h2h-interface').classList.remove('hidden');

        document.getElementById('p1-name').textContent = p1.name;
        document.getElementById('p1-ovr').textContent = p1.overall_rating;
        document.getElementById('p2-name').textContent = p2.name;
        document.getElementById('p2-ovr').textContent = p2.overall_rating;

        const statsDiv = document.getElementById('comparisonStats');
        statsDiv.innerHTML = '';
        const compareKeys = ['acceleration', 'finishing', 'short_passing', 'dribbling', 'standing_tackle', 'strength', 'stamina', 'potential'];

        compareKeys.forEach(k => {
            const row = document.createElement('div');
            row.className = 'comp-row';
            const v1 = p1[k] || 0;
            const v2 = p2[k] || 0;
            row.innerHTML = `
                <div class="stat-val ${v1 > v2 ? 'win' : ''}">${v1}</div>
                <div class="stat-label">${k.replace('_', ' ')}</div>
                <div class="stat-val ${v2 > v1 ? 'win' : ''}">${v2}</div>
            `;
            statsDiv.appendChild(row);
        });
    }

    handleGlobalSearch(term) {
        const filtered = this.players.filter(p => p.name.toLowerCase().includes(term.toLowerCase()));
        this.renderRegistry(filtered);
    }

    handleSort(btn) {
        document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const key = btn.dataset.sort;
        const sorted = [...this.players].sort((a, b) => (b[key] || 0) - (a[key] || 0));
        this.renderRegistry(sorted);
    }

    handleSquadSpotClick(zone) {
        const pos = zone.dataset.pos;
        this.activeSquadSpot = zone;
        const candidates = this.players.filter(p => p.positions.includes(pos));
        if (candidates.length > 0) {
            const best = candidates.sort((a, b) => (b.overall_rating || 0) - (a.overall_rating || 0))[0];
            this.assignPlayerToSquad(best, zone);
        }
    }

    assignPlayerToSquad(player, zone) {
        zone.classList.add('filled');
        zone.innerHTML = `<span>${player.name.split(' ').pop()}</span>`;
        zone.title = `${player.name} (${player.overall_rating})`;
        this.squad[zone.dataset.pos] = player;
        this.calcSquadStats();
    }

    calcSquadStats() {
        const values = Object.values(this.squad);
        if (values.length === 0) {
            document.getElementById('squadAvgRating').textContent = '0';
            return;
        }
        const avg = values.reduce((a, b) => a + (b.overall_rating || 0), 0) / values.length;
        document.getElementById('squadAvgRating').textContent = Math.round(avg);
    }

    resetSquad() {
        this.squad = {};
        document.querySelectorAll('.zone').forEach(z => {
            z.classList.remove('filled');
            z.innerHTML = `<span>${z.dataset.pos}</span>`;
            z.title = '';
        });
        document.getElementById('squadAvgRating').textContent = '0';
    }
    // --- SKILL DUEL ENGINE ---
    startSkillDuel() {
        const [p1, p2] = this.selectedForCompare;
        if (!p1 || !p2) {
            alert("Please select two players in the 'H2H Compare' tab first!");
            return;
        }

        this.duelState = { scores: [0, 0], round: 0, active: true };
        this.updateDuelUI();
        document.getElementById('battle-results-list').innerHTML = '';
        document.getElementById('duel-winner-box').classList.add('hidden');

        this.runDuelRound();
    }

    async runDuelRound() {
        if (this.duelState.round >= 5) {
            this.finishDuel();
            return;
        }

        this.duelState.round++;
        const p1 = this.selectedForCompare[0];
        const p2 = this.selectedForCompare[1];

        const possibleStats = ['acceleration', 'finishing', 'short_passing', 'dribbling', 'standing_tackle', 'strength', 'stamina', 'composure', 'vision'];
        const stat = possibleStats[Math.floor(Math.random() * possibleStats.length)];

        await new Promise(r => setTimeout(r, 1000)); // Dramatic pause

        const v1 = p1[stat] || 0;
        const v2 = p2[stat] || 0;

        if (v1 > v2) this.duelState.scores[0]++;
        else if (v2 > v1) this.duelState.scores[1]++;

        this.updateDuelUI();
        this.renderDuelRoundResult(stat, v1, v2);

        this.runDuelRound();
    }

    updateDuelUI() {
        const p1 = this.selectedForCompare[0];
        const p2 = this.selectedForCompare[1];

        document.getElementById('p1-game-name').textContent = p1.name;
        document.getElementById('p1-game-pos').textContent = p1.positions;
        document.getElementById('p1-game-score').textContent = this.duelState.scores[0];

        document.getElementById('p2-game-name').textContent = p2.name;
        document.getElementById('p2-game-pos').textContent = p2.positions;
        document.getElementById('p2-game-score').textContent = this.duelState.scores[1];

        document.getElementById('duel-round').textContent = `Round ${this.duelState.round}/5`;
    }

    renderDuelRoundResult(stat, v1, v2) {
        const row = document.createElement('div');
        row.className = 'duel-stat-row';
        row.innerHTML = `
            <div class="duel-val ${v1 > v2 ? 'win' : ''}">${v1}</div>
            <div class="stat-label">${stat.replace('_', ' ')}</div>
            <div class="duel-val ${v2 > v1 ? 'win' : ''}">${v2}</div>
        `;
        document.getElementById('battle-results-list').prepend(row);
    }

    finishDuel() {
        this.duelState.active = false;
        const [s1, s2] = this.duelState.scores;
        const p1 = this.selectedForCompare[0];
        const p2 = this.selectedForCompare[1];

        let winnerName = "IT'S A DRAW";
        if (s1 > s2) {
            winnerName = p1.name;
            document.getElementById('p1-challenger').classList.add('winner');
        } else if (s2 > s1) {
            winnerName = p2.name;
            document.getElementById('p2-challenger').classList.add('winner');
        }

        document.getElementById('final-winner-name').textContent = winnerName;
        setTimeout(() => {
            document.getElementById('duel-winner-box').classList.remove('hidden');
        }, 1000);
    }

    resetDuel() {
        document.getElementById('duel-winner-box').classList.add('hidden');
        document.querySelectorAll('.challenger').forEach(c => c.classList.remove('winner'));
        this.startSkillDuel();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new ProStatsApp();
});
