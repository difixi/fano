class FanoTree {
    constructor(svgId) {
        this.svg = document.getElementById(svgId);
        this.popover = document.getElementById("node-popover");
        this.warningBox = document.getElementById("fano-warning");
        this.checkModeSelect = document.getElementById("fano-check-mode");

        this.selectedCode = null;
        this.nodes = {};
        this.initEvents();
        this.reset();
    }

    initEvents() {
        document.getElementById("pop-close").onclick = () => this.hidePopover();

        document.getElementById("pop-split").onclick = () => {
            if (this.selectedCode !== null) {
                this.splitNode(this.selectedCode);
                this.hidePopover();
            }
        };

        document.getElementById("pop-set-letter").onclick = () => {
            if (this.selectedCode !== null) {
                const val = document.getElementById("pop-letter-input").value.trim().toUpperCase();
                this.nodes[this.selectedCode].label = val;
                this.hidePopover();
                this.render();
            }
        };

        document.getElementById("pop-letter-input").onkeydown = (e) => {
            if (e.key === "Enter") document.getElementById("pop-set-letter").click();
        };

        document.getElementById("pop-delete").onclick = () => {
            if (this.selectedCode !== null) {
                this.deleteSubtree(this.selectedCode);
                this.hidePopover();
            }
        };

        this.checkModeSelect.onchange = () => this.render();
    }

    reset() {
        this.nodes = {
            "": { code: "", label: "" },
            "0": { code: "0", label: "" },
            "1": { code: "1", label: "" }
        };
        this.hidePopover();
        this.render();
    }

    loadKnownCodes(knownObj, mode = "direct") {
        this.checkModeSelect.value = mode;
        this.nodes = { "": { code: "", label: "" } };
        if (!knownObj) {
            this.reset();
            return;
        }
        Object.entries(knownObj).forEach(([letter, code]) => {
            let curr = "";
            for (let ch of code) {
                const left = curr + "0";
                const right = curr + "1";
                if (!this.nodes[left]) this.nodes[left] = { code: left, label: "" };
                if (!this.nodes[right]) this.nodes[right] = { code: right, label: "" };
                curr += ch;
            }
            this.nodes[code].label = letter;
        });
        this.hidePopover();
        this.render();
    }

    splitNode(code) {
        if (code.length >= 7) {
            alert("Максимальная глубина визуального дерева — 7 уровней.");
            return;
        }
        const left = code + "0";
        const right = code + "1";
        if (!this.nodes[left]) this.nodes[left] = { code: left, label: "" };
        if (!this.nodes[right]) this.nodes[right] = { code: right, label: "" };
        this.render();
    }

    deleteSubtree(code) {
        Object.keys(this.nodes).forEach(k => {
            if (k !== code && k.startsWith(code)) {
                delete this.nodes[k];
            }
        });
        if (code !== "") {
            this.nodes[code].label = "";
        }
        this.render();
    }

    validateFano() {
        const mode = this.checkModeSelect.value;
        const assigned = Object.values(this.nodes).filter(n => n.label !== "");
        const conflicts = new Set();
        let msg = "";

        for (let i = 0; i < assigned.length; i++) {
            for (let j = 0; j < assigned.length; j++) {
                if (i === j) continue;
                const a = assigned[i];
                const b = assigned[j];
                if (mode === "direct") {
                    if (b.code.startsWith(a.code)) {
                        conflicts.add(a.code);
                        conflicts.add(b.code);
                        msg = `Нарушено прямое условие Фано: код буквы «${a.label}» (${a.code}) является началом кода «${b.label}» (${b.code}).`;
                    }
                } else {
                    if (b.code.endsWith(a.code)) {
                        conflicts.add(a.code);
                        conflicts.add(b.code);
                        msg = `Нарушено обратное условие Фано: код буквы «${a.label}» (${a.code}) является окончанием кода «${b.label}» (${b.code}).`;
                    }
                }
            }
        }

        if (msg) {
            this.warningBox.textContent = msg;
            this.warningBox.classList.remove("hidden");
        } else {
            this.warningBox.classList.add("hidden");
        }
        return conflicts;
    }

    showPopover(code, clientX, clientY) {
        this.selectedCode = code;
        document.getElementById("pop-code").textContent = code === "" ? "Корень (ε)" : code;
        const input = document.getElementById("pop-letter-input");
        input.value = this.nodes[code].label || "";

        const panelRect = document.querySelector(".tree-panel").getBoundingClientRect();
        let left = clientX - panelRect.left + 10;
        let top = clientY - panelRect.top + 10;
        if (left + 230 > panelRect.width) left = panelRect.width - 235;
        if (top + 170 > panelRect.height) top = panelRect.height - 175;

        this.popover.style.left = `${Math.max(10, left)}px`;
        this.popover.style.top = `${Math.max(50, top)}px`;
        this.popover.classList.remove("hidden");
        input.focus();
    }

    hidePopover() {
        this.popover.classList.add("hidden");
        this.selectedCode = null;
    }

    render() {
        const conflicts = this.validateFano();
        this.svg.innerHTML = "";

        const maxDepth = Math.max(...Object.keys(this.nodes).map(k => k.length));
        const width = Math.max(860, Math.pow(2, maxDepth) * 44);
        const height = Math.max(480, (maxDepth + 1) * 78 + 40);
        this.svg.setAttribute("width", width);
        this.svg.setAttribute("height", height);
        this.svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

        const coords = {};
        const calcPos = (code, xMin, xMax, depth) => {
            if (!this.nodes[code]) return;
            const x = (xMin + xMax) / 2;
            const y = 35 + depth * 75;
            coords[code] = { x, y };
            calcPos(code + "0", xMin, x, depth + 1);
            calcPos(code + "1", x, xMax, depth + 1);
        };
        calcPos("", 20, width - 20, 0);

        Object.keys(coords).forEach(code => {
            if (code === "") return;
            const parent = code.slice(0, -1);
            const bit = code.slice(-1);
            const p1 = coords[parent];
            const p2 = coords[code];

            const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line.setAttribute("x1", p1.x);
            line.setAttribute("y1", p1.y);
            line.setAttribute("x2", p2.x);
            line.setAttribute("y2", p2.y);
            line.setAttribute("class", "edge-line");
            this.svg.appendChild(line);

            const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
            txt.setAttribute("x", (p1.x + p2.x) / 2 + (bit === "0" ? -8 : 8));
            txt.setAttribute("y", (p1.y + p2.y) / 2);
            txt.setAttribute("class", "edge-label");
            txt.textContent = bit;
            this.svg.appendChild(txt);
        });

        Object.keys(coords).forEach(code => {
            const { x, y } = coords[code];
            const nodeData = this.nodes[code];

            const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
            const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            circle.setAttribute("cx", x);
            circle.setAttribute("cy", y);
            circle.setAttribute("r", 15);

            let cls = "node-circle";
            if (conflicts.has(code)) cls += " conflict";
            else if (nodeData.label) cls += " assigned";
            circle.setAttribute("class", cls);

            circle.onclick = (e) => {
                e.stopPropagation();
                const hasChildren = Boolean(this.nodes[code + "0"] || this.nodes[code + "1"]);
                if (!hasChildren && !nodeData.label && e.shiftKey) {
                    this.splitNode(code);
                } else {
                    this.showPopover(code, e.clientX, e.clientY);
                }
            };

            circle.ondblclick = (e) => {
                e.stopPropagation();
                this.splitNode(code);
                this.hidePopover();
            };

            g.appendChild(circle);

            if (nodeData.label) {
                const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
                label.setAttribute("x", x);
                label.setAttribute("y", y);
                label.setAttribute("class", "node-text");
                label.textContent = nodeData.label;
                g.appendChild(label);
            }

            if (code !== "") {
                const sub = document.createElementNS("http://www.w3.org/2000/svg", "text");
                sub.setAttribute("x", x);
                sub.setAttribute("y", y + 25);
                sub.setAttribute("class", "node-code-sub");
                sub.textContent = code;
                g.appendChild(sub);
            }

            this.svg.appendChild(g);
        });
    }
}
