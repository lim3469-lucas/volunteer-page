const csvPath = "모집공고.csv";
let announcements = [];

const keywordInput = document.getElementById("keyword");
const resetButton = document.getElementById("resetButton");
const resultCount = document.getElementById("resultCount");
const fieldCards = document.getElementById("fieldCards");
const announcementList = document.getElementById("announcementList");

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (ch === '"') {
      if (quoted && next === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && next === "\n") i++;
      row.push(field);
      if (row.some(cell => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }

  const [headers, ...dataRows] = rows;
  return dataRows.map(values => Object.fromEntries(
    headers.map((header, index) => [header.trim(), (values[index] ?? "").trim()])
  ));
}

function summarizeByField(rows) {
  const summary = new Map();
  rows.forEach(row => {
    const field = row["분야"] || "미분류";
    const people = Number(String(row["모집인원"] || "0").replaceAll(",", "")) || 0;
    const current = summary.get(field) || { count: 0, people: 0 };
    current.count += 1;
    current.people += people;
    summary.set(field, current);
  });
  return [...summary.entries()].sort((a, b) => a[0].localeCompare(b[0], "ko"));
}

function matchesKeyword(row, keyword) {
  if (!keyword) return true;
  const normalized = keyword.toLocaleLowerCase("ko");
  return [row["분야"], row["지역"]]
    .some(value => String(value || "").toLocaleLowerCase("ko").includes(normalized));
}

function renderFieldCards(rows) {
  const summary = summarizeByField(rows);
  if (!summary.length) {
    fieldCards.innerHTML = '<div class="empty">검색 조건에 맞는 분야가 없습니다.</div>';
    return;
  }

  fieldCards.innerHTML = summary.map(([field, stat]) => `
    <article class="field-card">
      <h3>${escapeHtml(field)}</h3>
      <div class="field-stats">
        <div class="field-stat"><span>공고 건수</span><strong>${stat.count}건</strong></div>
        <div class="field-stat"><span>총 모집인원</span><strong>${stat.people.toLocaleString("ko-KR")}명</strong></div>
      </div>
    </article>
  `).join("");
}

function renderAnnouncements(rows) {
  if (!rows.length) {
    announcementList.innerHTML = '<div class="empty">검색 조건에 맞는 모집공고가 없습니다.</div>';
    return;
  }

  announcementList.innerHTML = rows.map(row => `
    <article class="announcement">
      <div class="announcement__meta">
        <span class="badge badge--field">${escapeHtml(row["분야"])}</span>
        <span class="badge">${escapeHtml(row["지역"])}</span>
        <span class="badge">${escapeHtml(row["상태"])}</span>
      </div>
      <h3>${escapeHtml(row["프로그램명"])}</h3>
      <p>모집 ${Number(row["모집인원"]).toLocaleString("ko-KR")}명 · ${escapeHtml(row["활동요일"])}요일 · 마감 ${escapeHtml(row["마감일"])}</p>
    </article>
  `).join("");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function render() {
  const keyword = keywordInput.value.trim();
  const filtered = announcements.filter(row => matchesKeyword(row, keyword));
  resultCount.textContent = `결과 ${filtered.length}건`;
  renderFieldCards(filtered);
  renderAnnouncements(filtered);
}

keywordInput.addEventListener("input", render);
resetButton.addEventListener("click", () => {
  keywordInput.value = "";
  keywordInput.focus();
  render();
});

fetch(csvPath)
  .then(response => {
    if (!response.ok) throw new Error(`CSV 불러오기 실패: ${response.status}`);
    return response.text();
  })
  .then(text => {
    announcements = parseCsv(text);
    render();
  })
  .catch(error => {
    console.error(error);
    resultCount.textContent = "데이터 로드 실패";
    fieldCards.innerHTML = '<div class="empty">모집공고.csv를 불러오지 못했습니다. GitHub Pages 등 웹 서버에서 실행해 주세요.</div>';
    announcementList.innerHTML = "";
  });
