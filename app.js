class FanoApp {
    constructor() {
        this.tree = new FanoTree("tree-svg");
        this.mode = "train";
        this.currentList = [...TASKS];
        this.currentIndex = 0;

        this.state = this.loadSession() || {
            results: {},
            studentName: "",
            studentClass: "",
            violations: [],
            testStartTime: null,
            testFinished: false
        };

        this.timerInterval = null;
        this.initUI();
        this.initAntiCheat();
        this.renderTask();
    }

    saveSession() {
        sessionStorage.setItem("fano_trainer_session", JSON.stringify(this.state));
    }

    loadSession() {
        try {
            return JSON.parse(sessionStorage.getItem("fano_trainer_session"));
        } catch {
            return null;
        }
    }

    async sha256(str) {
        const msgBuffer = new TextEncoder().encode(SALT + str.trim().toUpperCase());
        const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
    }

    initUI() {
        document.getElementById("btn-mode-train").onclick = () => {
            if (this.mode === "test" && !this.state.testFinished) {
                if (!confirm("Выйти из режима тестирования? Текущая попытка будет прервана.")) return;
            }
            this.switchToTrain();
        };

        document.getElementById("btn-mode-test").onclick = () => {
            document.getElementById("test-setup-modal").classList.remove("hidden");
        };

        document.getElementById("btn-cancel-test").onclick = () => {
            document.getElementById("test-setup-modal").classList.add("hidden");
        };

        document.getElementById("btn-start-test").onclick = () => this.startTestMode();

        document.getElementById("btn-prev").onclick = () => {
            if (this.currentIndex > 0) {
                this.currentIndex--;
                this.renderTask();
            }
        };

        document.getElementById("btn-next").onclick = () => {
            if (this.currentIndex < this.currentList.length - 1) {
                this.currentIndex++;
                this.renderTask();
            }
        };

        document.getElementById("btn-check").onclick = () => this.checkAnswer();
        document.getElementById("answer-input").onkeydown = (e) => {
            if (e.key === "Enter") this.checkAnswer();
        };
        document.getElementById("btn-finish-test").onclick = () => this.finishTest();

        document.getElementById("btn-reset-tree").onclick = () => this.tree.reset();
        document.getElementById("btn-load-known").onclick = () => {
            const task = this.currentList[this.currentIndex];
            this.tree.loadKnownCodes(task.known, task.type);
        };

        document.getElementById("btn-teacher").onclick = () => {
            document.getElementById("teacher-modal").classList.remove("hidden");
            document.getElementById("teacher-pin-input").value = "";
            document.getElementById("pin-error").classList.add("hidden");
            document.getElementById("pin-section").classList.remove("hidden");
            document.getElementById("teacher-dashboard").classList.add("hidden");
        };

        document.getElementById("btn-close-teacher").onclick = () => {
            document.getElementById("teacher-modal").classList.add("hidden");
        };

        document.getElementById("btn-unlock-teacher").onclick = () => this.unlockTeacher();
        document.getElementById("teacher-pin-input").onkeydown = (e) => {
            if (e.key === "Enter") this.unlockTeacher();
        };

        document.getElementById("btn-export-report").onclick = () => this.exportReport();
    }

    switchToTrain() {
        this.mode = "train";
        document.body.classList.remove("test-active");
        document.getElementById("btn-mode-train").classList.add("active");
        document.getElementById("btn-mode-test").classList.remove("active");
        document.getElementById("test-timer").classList.add("hidden");
        document.getElementById("finish-test-box").classList.add("hidden");
        document.getElementById("cheat-banner").classList.add("hidden");
        clearInterval(this.timerInterval);

        this.currentList = [...TASKS];
        this.currentIndex = 0;
        this.renderTask();
    }

    startTestMode() {
        const name = document.getElementById("student-name").value.trim();
        const cls = document.getElementById("student-class").value.trim();
        const count = parseInt(document.getElementById("test-count").value, 10);

        if (!name || !cls) {
            alert("Пожалуйста, укажите Фамилию, Имя и класс перед началом теста.");
            return;
        }

        const shuffled = [...TASKS].sort(() => Math.random() - 0.5);
        this.currentList = shuffled.slice(0, count);
        this.currentIndex = 0;
        this.mode = "test";

        this.state = {
            results: {},
            studentName: name,
            studentClass: cls,
            violations: [],
            testStartTime: Date.now(),
            testFinished: false
        };
        this.saveSession();

        document.getElementById("test-setup-modal").classList.add("hidden");
        document.body.classList.add("test-active");
        document.getElementById("btn-mode-test").classList.add("active");
        document.getElementById("btn-mode-train").classList.remove("active");
        document.getElementById("test-timer").classList.remove("hidden");
        document.getElementById("finish-test-box").classList.remove("hidden");

        this.startTimer();
        this.renderTask();
    }

    startTimer() {
        clearInterval(this.timerInterval);
        const timerEl = document.getElementById("test-timer");
        this.timerInterval = setInterval(() => {
            if (this.state.testFinished) return;
            const sec = Math.floor((Date.now() - this.state.testStartTime) / 1000);
            const m = String(Math.floor(sec / 60)).padStart(2, "0");
            const s = String(sec % 60).padStart(2, "0");
            timerEl.textContent = `${m}:${s}`;
        }, 1000);
    }

    initAntiCheat() {
        const logViolation = (reason) => {
            if (this.mode !== "test" || this.state.testFinished) return;
            const time = new Date().toLocaleTimeString("ru-RU");
            const taskNum = this.currentIndex + 1;
            this.state.violations.push(`[${time}] Задача №${taskNum}: ${reason}`);
            this.saveSession();

            const banner = document.getElementById("cheat-banner");
            banner.classList.remove("hidden");
            setTimeout(() => banner.classList.add("hidden"), 5000);
        };

        document.addEventListener("visibilitychange", () => {
            if (document.hidden) logViolation("Переключение вкладки или сворачивание браузера");
        });

        window.addEventListener("blur", () => {
            logViolation("Потеря фокуса окна (клик вне окна тренажера)");
        });

        document.addEventListener("copy", (e) => {
            if (this.mode === "test") {
                e.preventDefault();
                logViolation("Попытка копирования текста условия");
            }
        });

        document.addEventListener("contextmenu", (e) => {
            if (this.mode === "test") {
                e.preventDefault();
                logViolation("Попытка вызова контекстного меню");
            }
        });
    }

    renderTask() {
        const task = this.currentList[this.currentIndex];
        document.getElementById("task-counter").textContent = `Задача ${this.currentIndex + 1} из ${this.currentList.length}`;
        document.getElementById("task-text").innerHTML = task.text;

        const typeBadge = document.getElementById("task-type-badge");
        if (task.type === "reverse") {
            typeBadge.textContent = "Обратное условие Фано";
            typeBadge.style.background = "#fef3c7";
            typeBadge.style.color = "#92400e";
        } else {
            typeBadge.textContent = "Прямое условие Фано";
            typeBadge.style.background = "#e0e7ff";
            typeBadge.style.color = "#1e40af";
        }

        const res = this.state.results[task.id];
        const statusBadge = document.getElementById("task-status-badge");
        const input = document.getElementById("answer-input");
        const feedback = document.getElementById("feedback-msg");

        if (res) {
            input.value = res.answer;
            if (res.correct) {
                statusBadge.textContent = "Решено верно";
                statusBadge.className = "tag status-ok";
                feedback.textContent = "Верно!";
                feedback.className = "feedback ok";
            } else {
                statusBadge.textContent = "Есть ошибка";
                statusBadge.className = "tag status-err";
                feedback.textContent = "Неверный ответ. Проверьте дерево и попробуйте снова.";
                feedback.className = "feedback err";
            }
        } else {
            input.value = "";
            statusBadge.textContent = "Не решено";
            statusBadge.className = "tag status-none";
            feedback.textContent = "";
        }

        this.tree.loadKnownCodes(task.known, task.type);
    }

    async checkAnswer() {
        if (this.mode === "test" && this.state.testFinished) {
            alert("Тестирование уже завершено.");
            return;
        }

        const task = this.currentList[this.currentIndex];
        const rawVal = document.getElementById("answer-input").value.trim();
        if (!rawVal) return;

        const hashed = await this.sha256(rawVal);
        const isCorrect = hashed === task.hash;

        this.state.results[task.id] = {
            answer: rawVal,
            correct: isCorrect
        };
        this.saveSession();
        this.renderTask();
    }

    finishTest() {
        if (!confirm("Завершить тест? После этого менять ответы будет нельзя.")) return;
        this.state.testFinished = true;
        this.saveSession();
        clearInterval(this.timerInterval);

        const solved = this.currentList.filter(t => this.state.results[t.id]?.correct).length;
        alert(`Тестирование завершено!\nУченик: ${this.state.studentName} (${this.state.studentClass})\nВерных ответов: ${solved} из ${this.currentList.length}\nЗафиксировано нарушений: ${this.state.violations.length}\n\nПокажите экран учителю для проверки отчета.`);
    }

    async unlockTeacher() {
        const pin = document.getElementById("teacher-pin-input").value;
        const hash = await this.sha256(pin);
        if (hash !== TEACHER_PIN_HASH) {
            document.getElementById("pin-error").classList.remove("hidden");
            return;
        }

        document.getElementById("pin-section").classList.add("hidden");
        document.getElementById("teacher-dashboard").classList.remove("hidden");

        const total = this.currentList.length;
        const solved = this.currentList.filter(t => this.state.results[t.id]?.correct).length;

        document.getElementById("rep-student").textContent = this.state.studentName
            ? `${this.state.studentName} (${this.state.studentClass})`
            : "Режим тренировки";
        document.getElementById("rep-score").textContent = `${solved} из ${total}`;
        document.getElementById("rep-violations").textContent = this.state.violations.length;

        const logBox = document.getElementById("violation-log");
        logBox.textContent = this.state.violations.length
            ? this.state.violations.join("\n")
            : "Нарушений не зафиксировано.";
    }

    exportReport() {
        const total = this.currentList.length;
        const solved = this.currentList.filter(t => this.state.results[t.id]?.correct).length;
        const lines = [
            "ОТЧЕТ О ВЫПОЛНЕНИИ ТРЕНАЖЕРА (ЕГЭ №4 — УСЛОВИЕ ФАНО)",
            `Дата и время: ${new Date().toLocaleString("ru-RU")}`,
            `Режим: ${this.mode === "test" ? "Тестирование" : "Тренировка"}`,
            `Ученик: ${this.state.studentName || "Не указано"}`,
            `Класс: ${this.state.studentClass || "Не указано"}`,
            `Результат: ${solved} из ${total}`,
            `Количество нарушений античита: ${this.state.violations.length}`,
            "--------------------------------------------------",
            "ДЕТАЛИЗАЦИЯ ПО ЗАДАЧАМ:"
        ];

        this.currentList.forEach((t, idx) => {
            const r = this.state.results[t.id];
            const status = r ? (r.correct ? `ВЕРНО (ответ: ${r.answer})` : `ОШИБКА (ответ: ${r.answer})`) : "НЕ РЕШЕНО";
            lines.push(`Задача ${idx + 1} [${t.id}]: ${status}`);
        });

        lines.push("--------------------------------------------------");
        lines.push("ЖУРНАЛ НАРУШЕНИЙ:");
        if (this.state.violations.length === 0) {
            lines.push("Нарушений не зафиксировано.");
        } else {
            lines.push(...this.state.violations);
        }

        const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `otchet_fano_${this.state.studentName || "student"}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.fanoApp = new FanoApp();
});
