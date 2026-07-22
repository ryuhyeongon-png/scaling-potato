"use strict";

/* ========== データ層 ========== */

const STORAGE_KEY = "quizapp.decks.v1";
const API_KEY_STORAGE = "quizapp.apikey";

function loadDecks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveDecks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.decks));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ========== 状態 ========== */

const state = {
  decks: loadDecks(),
  currentDeckId: null,
  quiz: null, // { cards: [...], index, results: [{cardId, correct}] }
  pendingImport: [], // [{q, a}]
};

function currentDeck() {
  return state.decks.find((d) => d.id === state.currentDeckId) || null;
}

/* ========== 画面遷移 ========== */

const screens = ["decks", "deck", "quiz", "result", "import", "settings"];
let screenStack = ["decks"];

function showScreen(name, push = true) {
  if (push && screenStack[screenStack.length - 1] !== name) screenStack.push(name);
  screens.forEach((s) => {
    document.getElementById("screen-" + s).classList.toggle("hidden", s !== name);
  });
  document.getElementById("back-btn").classList.toggle("hidden", name === "decks");
  const titles = {
    decks: "一問一答",
    deck: currentDeck() ? currentDeck().name : "問題集",
    quiz: "クイズ",
    result: "結果",
    import: "取り込み",
    settings: "設定",
  };
  document.getElementById("header-title").textContent = titles[name];
  if (name === "decks") renderDeckList();
  if (name === "deck") renderDeckDetail();
}

function goBack() {
  if (screenStack.length > 1) screenStack.pop();
  const name = screenStack[screenStack.length - 1];
  showScreen(name, false);
}

/* ========== モーダル ========== */

function openModal({ title, bodyHTML, okText = "OK", onOk }) {
  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-body").innerHTML = bodyHTML;
  const okBtn = document.getElementById("modal-ok");
  okBtn.textContent = okText;
  modal.classList.remove("hidden");

  const close = () => {
    modal.classList.add("hidden");
    okBtn.onclick = null;
    document.getElementById("modal-cancel").onclick = null;
  };
  okBtn.onclick = () => {
    if (onOk && onOk() === false) return; // false返却でモーダル維持
    close();
  };
  document.getElementById("modal-cancel").onclick = close;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

/* ========== デッキ一覧 ========== */

function renderDeckList() {
  const list = document.getElementById("deck-list");
  const empty = document.getElementById("deck-empty");
  list.innerHTML = "";
  empty.classList.toggle("hidden", state.decks.length > 0);
  state.decks.forEach((deck) => {
    const wrong = deck.cards.filter((c) => c.wrongCount > 0 && c.lastResult !== "correct").length;
    const el = document.createElement("div");
    el.className = "deck-item";
    el.innerHTML = `
      <div class="deck-name">${escapeHtml(deck.name)}</div>
      <div class="deck-meta">
        <span>${deck.cards.length}問</span>
        ${wrong ? `<span class="wrong">要復習 ${wrong}問</span>` : ""}
      </div>`;
    el.onclick = () => {
      state.currentDeckId = deck.id;
      showScreen("deck");
    };
    list.appendChild(el);
  });
}

function createDeck() {
  openModal({
    title: "新しい問題集",
    bodyHTML: `<input type="text" id="modal-deck-name" placeholder="例: 英単語帳、日本史一問一答">`,
    okText: "作成",
    onOk: () => {
      const name = document.getElementById("modal-deck-name").value.trim();
      if (!name) return false;
      const deck = { id: uid(), name, cards: [], createdAt: Date.now() };
      state.decks.push(deck);
      saveDecks();
      state.currentDeckId = deck.id;
      showScreen("deck");
    },
  });
}

/* ========== デッキ詳細 ========== */

function renderDeckDetail() {
  const deck = currentDeck();
  if (!deck) return showScreen("decks");
  document.getElementById("header-title").textContent = deck.name;

  const total = deck.cards.length;
  const wrong = deck.cards.filter((c) => c.wrongCount > 0 && c.lastResult !== "correct").length;
  const done = deck.cards.filter((c) => c.lastResult).length;
  document.getElementById("deck-stats").innerHTML = `
    <div><div class="stat-num">${total}</div><div class="stat-label">問題数</div></div>
    <div><div class="stat-num">${done}</div><div class="stat-label">学習済み</div></div>
    <div class="stat-wrong"><div class="stat-num">${wrong}</div><div class="stat-label">要復習</div></div>`;

  document.getElementById("quiz-wrong-btn").disabled = wrong === 0;
  document.getElementById("quiz-wrong-btn").style.opacity = wrong === 0 ? 0.4 : 1;
  document.getElementById("quiz-all-btn").disabled = total === 0;
  document.getElementById("quiz-all-btn").style.opacity = total === 0 ? 0.4 : 1;

  const list = document.getElementById("card-list");
  list.innerHTML = "";
  deck.cards.forEach((card) => {
    const el = document.createElement("div");
    el.className = "card-item";
    let badge = "";
    if (card.lastResult === "wrong") badge = `<span class="card-badge badge-wrong">✗ ${card.wrongCount}回</span>`;
    else if (card.lastResult === "correct") badge = `<span class="card-badge badge-ok">○</span>`;
    el.innerHTML = `
      <div class="card-texts">
        <div class="card-q">${escapeHtml(card.q)}</div>
        <div class="card-a">${escapeHtml(card.a)}</div>
      </div>
      ${badge}
      <button class="card-del" aria-label="削除">🗑</button>`;
    el.querySelector(".card-del").onclick = () => {
      deck.cards = deck.cards.filter((c) => c.id !== card.id);
      saveDecks();
      renderDeckDetail();
    };
    list.appendChild(el);
  });
}

function addCardManually() {
  openModal({
    title: "問題を追加",
    bodyHTML: `
      <input type="text" id="modal-q" placeholder="問題(例: appleの意味は?)">
      <input type="text" id="modal-a" placeholder="答え(例: りんご)">`,
    okText: "追加",
    onOk: () => {
      const q = document.getElementById("modal-q").value.trim();
      const a = document.getElementById("modal-a").value.trim();
      if (!q || !a) return false;
      currentDeck().cards.push(newCard(q, a));
      saveDecks();
      renderDeckDetail();
    },
  });
}

function newCard(q, a) {
  return { id: uid(), q, a, wrongCount: 0, correctCount: 0, lastResult: null, lastAnswered: null };
}

function deleteDeck() {
  openModal({
    title: "問題集を削除",
    bodyHTML: `<p>「${escapeHtml(currentDeck().name)}」を削除します。元に戻せません。</p>`,
    okText: "削除する",
    onOk: () => {
      state.decks = state.decks.filter((d) => d.id !== state.currentDeckId);
      saveDecks();
      screenStack = ["decks"];
      showScreen("decks", false);
    },
  });
}

/* ========== クイズ ========== */

function startQuiz(wrongOnly) {
  const deck = currentDeck();
  let cards = wrongOnly
    ? deck.cards.filter((c) => c.wrongCount > 0 && c.lastResult !== "correct")
    : [...deck.cards];
  if (cards.length === 0) return;
  if (document.getElementById("shuffle-toggle").checked) {
    cards = shuffle(cards);
  }
  state.quiz = { cards, index: 0, results: [] };
  showScreen("quiz");
  renderQuizCard();
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function renderQuizCard() {
  const { cards, index } = state.quiz;
  document.getElementById("quiz-progress").textContent = `${index + 1} / ${cards.length}`;
  document.getElementById("quiz-question").textContent = cards[index].q;
  document.getElementById("quiz-answer").textContent = cards[index].a;
  document.getElementById("quiz-answer-area").classList.add("hidden");
  document.getElementById("judge-btns").classList.add("hidden");
  document.getElementById("show-answer-btn").classList.remove("hidden");
}

function showAnswer() {
  document.getElementById("quiz-answer-area").classList.remove("hidden");
  document.getElementById("judge-btns").classList.remove("hidden");
  document.getElementById("show-answer-btn").classList.add("hidden");
}

function judge(correct) {
  const quiz = state.quiz;
  const card = quiz.cards[quiz.index];
  // デッキ内の実カードを更新(シャッフル配列は同一オブジェクト参照)
  card.lastResult = correct ? "correct" : "wrong";
  card.lastAnswered = Date.now();
  if (correct) card.correctCount++;
  else card.wrongCount++;
  quiz.results.push({ cardId: card.id, correct });
  saveDecks();

  if (quiz.index + 1 < quiz.cards.length) {
    quiz.index++;
    renderQuizCard();
  } else {
    finishQuiz();
  }
}

function finishQuiz() {
  const { results, cards } = state.quiz;
  const correct = results.filter((r) => r.correct).length;
  const wrongCards = results
    .filter((r) => !r.correct)
    .map((r) => cards.find((c) => c.id === r.cardId));

  document.getElementById("result-summary").innerHTML = `
    <div class="big">${correct} / ${results.length}</div>
    <div>正解率 ${Math.round((correct / results.length) * 100)}%</div>`;

  const wrongList = document.getElementById("result-wrong-list");
  if (wrongCards.length) {
    wrongList.innerHTML =
      `<h2 class="section-title">間違えた問題(記録済み)</h2>` +
      `<div class="card-list">` +
      wrongCards
        .map(
          (c) => `<div class="card-item"><div class="card-texts">
            <div class="card-q">${escapeHtml(c.q)}</div>
            <div class="card-a">${escapeHtml(c.a)}</div></div>
            <span class="card-badge badge-wrong">✗</span></div>`
        )
        .join("") +
      `</div>`;
  } else {
    wrongList.innerHTML = `<p class="hint" style="text-align:center">全問正解です! 🎉</p>`;
  }
  document.getElementById("retry-wrong-btn").classList.toggle("hidden", wrongCards.length === 0);

  // クイズ画面をスタックから除去して結果へ
  screenStack.pop();
  showScreen("result");
}

/* ========== 取り込み ========== */

function parseCsv() {
  const text = document.getElementById("import-textarea").value.trim();
  if (!text) return setImportStatus("テキストを入力してください。");
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const sep = line.includes("\t") ? "\t" : ",";
    const idx = line.indexOf(sep);
    if (idx === -1) continue;
    const q = line.slice(0, idx).trim();
    const a = line.slice(idx + 1).trim();
    if (q && a) rows.push({ q, a });
  }
  if (rows.length === 0) {
    return setImportStatus("「問題,答え」または「問題(タブ)答え」の形式で1行1問にしてください。");
  }
  setPendingImport(rows);
}

function setImportStatus(msg) {
  const el = document.getElementById("import-status");
  el.textContent = msg;
  el.classList.toggle("hidden", !msg);
}

function setPendingImport(rows) {
  state.pendingImport = rows;
  setImportStatus("");
  const wrap = document.getElementById("import-preview-wrap");
  wrap.classList.toggle("hidden", rows.length === 0);
  document.getElementById("preview-count").textContent = rows.length;
  document.getElementById("import-preview").innerHTML = rows
    .map(
      (r) => `<div class="card-item"><div class="card-texts">
        <div class="card-q">${escapeHtml(r.q)}</div>
        <div class="card-a">${escapeHtml(r.a)}</div></div></div>`
    )
    .join("");
}

function savePendingImport() {
  const deck = currentDeck();
  state.pendingImport.forEach((r) => deck.cards.push(newCard(r.q, r.a)));
  saveDecks();
  setPendingImport([]);
  document.getElementById("import-textarea").value = "";
  document.getElementById("photo-input").value = "";
  goBack();
}

/* ========== AI取り込み(Claude API) ========== */

const EXTRACT_PROMPT = `あなたは学習アプリの取り込みアシスタントです。与えられた内容(教科書・問題集・単語帳の抜粋)から、一問一答形式のカードを抽出してください。

ルール:
- 出力はJSON配列のみ。説明文やコードブロック記号は一切付けない。
- 形式: [{"q":"問題文","a":"答え"}]
- 単語帳なら「単語の意味は?」形式、知識文なら重要事項を問う形式に変換する。
- 元の内容に忠実に。内容にない知識を勝手に追加しない。
- 抽出できる問題がなければ [] を返す。`;

function getApiKey() {
  return localStorage.getItem(API_KEY_STORAGE) || "";
}

async function callClaude(contentBlocks) {
  const key = getApiKey();
  if (!key) {
    setImportStatus("先に設定画面でAPIキーを保存してください(右上の⚙)。");
    return null;
  }
  setImportStatus("AIが抽出中です… しばらくお待ちください。");
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5",
        max_tokens: 4096,
        system: EXTRACT_PROMPT,
        messages: [{ role: "user", content: contentBlocks }],
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setImportStatus(`APIエラー (${res.status}): ${err?.error?.message || "キーや残高を確認してください。"}`);
      return null;
    }
    const data = await res.json();
    const text = data.content?.find((b) => b.type === "text")?.text || "[]";
    const jsonText = text.replace(/^```(json)?/m, "").replace(/```$/m, "").trim();
    const rows = JSON.parse(jsonText);
    if (!Array.isArray(rows)) throw new Error("bad format");
    return rows
      .filter((r) => r && typeof r.q === "string" && typeof r.a === "string")
      .map((r) => ({ q: r.q.trim(), a: r.a.trim() }))
      .filter((r) => r.q && r.a);
  } catch (e) {
    setImportStatus("抽出に失敗しました: " + e.message);
    return null;
  }
}

async function aiFromText() {
  const text = document.getElementById("import-textarea").value.trim();
  if (!text) return setImportStatus("テキストを入力してください。");
  const rows = await callClaude([{ type: "text", text }]);
  if (rows) {
    if (rows.length === 0) return setImportStatus("問題を抽出できませんでした。内容を確認してください。");
    setPendingImport(rows);
  }
}

async function aiFromPhotos() {
  const files = [...document.getElementById("photo-input").files];
  if (files.length === 0) return setImportStatus("写真を選択してください。");
  setImportStatus("画像を準備中…");
  const blocks = [];
  for (const file of files.slice(0, 5)) {
    const dataUrl = await resizeImage(file, 1568);
    blocks.push({
      type: "image",
      source: {
        type: "base64",
        media_type: "image/jpeg",
        data: dataUrl.split(",")[1],
      },
    });
  }
  blocks.push({ type: "text", text: "この画像から一問一答カードを抽出してください。" });
  const rows = await callClaude(blocks);
  if (rows) {
    if (rows.length === 0) return setImportStatus("問題を抽出できませんでした。写真の写りを確認してください。");
    setPendingImport(rows);
  }
}

function resizeImage(file, maxSize) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* ========== 設定 ========== */

function saveApiKey() {
  const key = document.getElementById("api-key-input").value.trim();
  localStorage.setItem(API_KEY_STORAGE, key);
  openModal({
    title: "保存しました",
    bodyHTML: `<p>${key ? "APIキーを保存しました。AI取り込みが使えます。" : "APIキーを削除しました。"}</p>`,
  });
}

function exportData() {
  const blob = new Blob([JSON.stringify(state.decks, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "quiz-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const decks = JSON.parse(reader.result);
      if (!Array.isArray(decks)) throw new Error();
      state.decks = decks;
      saveDecks();
      openModal({ title: "復元完了", bodyHTML: `<p>${decks.length}件の問題集を復元しました。</p>` });
      renderDeckList();
    } catch {
      openModal({ title: "エラー", bodyHTML: "<p>ファイルを読み込めませんでした。</p>" });
    }
  };
  reader.readAsText(file);
}

/* ========== イベント登録 ========== */

document.getElementById("back-btn").onclick = goBack;
document.getElementById("settings-btn").onclick = () => {
  document.getElementById("api-key-input").value = getApiKey();
  showScreen("settings");
};
document.getElementById("new-deck-btn").onclick = createDeck;
document.getElementById("add-card-btn").onclick = addCardManually;
document.getElementById("delete-deck-btn").onclick = deleteDeck;
document.getElementById("import-btn").onclick = () => {
  setPendingImport([]);
  setImportStatus("");
  showScreen("import");
};
document.getElementById("quiz-all-btn").onclick = () => startQuiz(false);
document.getElementById("quiz-wrong-btn").onclick = () => startQuiz(true);
document.getElementById("show-answer-btn").onclick = showAnswer;
document.getElementById("correct-btn").onclick = () => judge(true);
document.getElementById("wrong-btn").onclick = () => judge(false);
document.getElementById("quit-quiz-btn").onclick = goBack;
document.getElementById("result-back-btn").onclick = () => {
  screenStack = ["decks", "deck"];
  showScreen("deck", false);
};
document.getElementById("retry-wrong-btn").onclick = () => {
  screenStack = ["decks", "deck"];
  startQuiz(true);
};
document.getElementById("parse-csv-btn").onclick = parseCsv;
document.getElementById("ai-text-btn").onclick = aiFromText;
document.getElementById("ai-photo-btn").onclick = aiFromPhotos;
document.getElementById("import-save-btn").onclick = savePendingImport;
document.getElementById("save-key-btn").onclick = saveApiKey;
document.getElementById("export-btn").onclick = exportData;
document.getElementById("import-json-btn").onclick = () =>
  document.getElementById("json-file-input").click();
document.getElementById("json-file-input").onchange = (e) => {
  if (e.target.files[0]) importData(e.target.files[0]);
  e.target.value = "";
};

document.querySelectorAll(".tab").forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById("import-text").classList.toggle("hidden", tab.dataset.tab !== "text");
    document.getElementById("import-photo").classList.toggle("hidden", tab.dataset.tab !== "photo");
  };
});

/* ========== PWA ========== */

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

/* 起動 */
showScreen("decks", false);
