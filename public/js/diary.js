// 내 다이어리: 저장된 티켓을 탭으로 나누어 목록이나 연도의 월별 화면으로 표시

const tabButtons = document.querySelectorAll("#tab-all, #tab-upcoming, #tab-done");
const viewButtons = document.querySelectorAll(".views button");
const yearView = document.querySelector("#year-view");
const yearRow = document.querySelector("#year-row");
const tabsEl = document.querySelector("#tabs");
const monthsEl = document.querySelector("#months");
const countText = document.querySelector("#count");
const listEl = document.querySelector("#list");

let tickets = []; // 저장된 전체 티켓

// 티켓 한 장을 목록 항목으로 생성, 누르면 티켓 상세 페이지로 이동하고 어떤 티켓인지는 sessionStorage에 저장
function createItem(ticket) {
  const concert = ticket.concert;

  const li = document.createElement("li");
  const link = document.createElement("a");
  link.classList.add("ticket-row");
  link.href = "ticket.html";
  link.addEventListener("click", function () {
    sessionStorage.setItem("ticketId", ticket.id);
  });

  const poster = document.createElement("div");
  poster.classList.add("poster");
  if (concert.poster) {
    const img = document.createElement("img");
    img.src = concert.poster;
    img.alt = concert.prfnm + " 포스터";
    poster.appendChild(img);
  } else {
    poster.innerText = "포스터 없음";
  }

  const info = document.createElement("div");
  info.classList.add("info");
  const title = document.createElement("h2");
  title.innerText = concert.prfnm;
  const detail = document.createElement("p");
  detail.classList.add("detail");
  detail.innerText = formatDate(ticket.date) + ", " + concert.fcltynm;
  info.appendChild(title);
  info.appendChild(detail);

  const status = document.createElement("span");
  status.classList.add("status");
  if (isUpcoming(ticket)) {
    status.classList.add("upcoming");
  }
  status.innerText = statusText(ticket);

  link.appendChild(poster);
  link.appendChild(info);
  link.appendChild(status);
  li.appendChild(link);
  return li;
}

// ---------- 월별 보기 ----------

// 월별 보기에 표시할 연도, 저장한 값이 없으면 올해
function shownYear() {
  const saved = sessionStorage.getItem("diaryYear");
  if (saved === null) {
    return new Date().getFullYear();
  }
  return Number(saved);
}

// 월 칸 안의 티켓 한 장 생성, 누르면 티켓 상세 페이지로 이동
function createMonthTicket(ticket) {
  const concert = ticket.concert;

  const link = document.createElement("a");
  link.classList.add("month-ticket");
  if (isUpcoming(ticket)) {
    link.classList.add("upcoming");
  }
  link.href = "ticket.html";
  link.addEventListener("click", function () {
    sessionStorage.setItem("ticketId", ticket.id);
  });

  const poster = document.createElement("div");
  poster.classList.add("poster");
  if (concert.poster) {
    const img = document.createElement("img");
    img.src = concert.poster;
    img.alt = concert.prfnm + " 포스터";
    poster.appendChild(img);
  } else {
    poster.innerText = "포스터 없음";
  }

  const info = document.createElement("div");
  const date = document.createElement("span");
  date.classList.add("month-date");
  date.innerText = formatDate(ticket.date);
  const name = document.createElement("span");
  name.classList.add("month-name");
  name.innerText = concert.prfnm;
  info.appendChild(date);
  info.appendChild(name);

  link.appendChild(poster);
  link.appendChild(info);
  return link;
}

// 한 달 칸 생성, monthText는 "2026-07" 형식
function createMonth(month, monthText, shown) {
  const li = document.createElement("li");
  const title = document.createElement("h3");
  title.innerText = month + "월";
  li.appendChild(title);

  // 그 달의 티켓만 골라 관람일 순으로 정렬
  const list = shown.filter(function (t) {
    return t.date.startsWith(monthText);
  });
  // 티켓이 없는 달은 흐리게, 이번 달은 파랑으로 표시
  if (list.length === 0) {
    li.classList.add("empty");
  }
  if (toDateText(new Date()).startsWith(monthText)) {
    li.classList.add("now");
  }
  list.sort(function (a, b) {
    return a.date > b.date ? 1 : -1;
  });
  list.forEach(function (ticket) {
    li.appendChild(createMonthTicket(ticket));
  });
  return li;
}

// 선택한 연도의 1월부터 12월까지 출력
function renderYear(shown) {
  const year = shownYear();
  document.querySelector("#year-title").innerText = year + "년";
  const yearTickets = shown.filter(function (t) {
    return t.date.startsWith(year + "-");
  });
  document.querySelector("#year-count").innerText = yearTickets.length + "장";
  monthsEl.innerHTML = "";

  for (let month = 1; month <= 12; month++) {
    const monthText = year + "-" + (month < 10 ? "0" + month : month);
    monthsEl.appendChild(createMonth(month, monthText, shown));
  }
}

// 표시할 연도를 step만큼 이동(이전 해 -1, 다음 해 1)
function moveYear(step) {
  sessionStorage.setItem("diaryYear", shownYear() + step);
  render();
}

// ---------- 화면 출력 ----------

// 선택한 버튼에만 current 클래스 추가
function markCurrent(buttons, id) {
  buttons.forEach(function (button) {
    if (button.id === id) {
      button.classList.add("current");
    } else {
      button.classList.remove("current");
    }
  });
}

// 선택한 보기로 출력, 목록은 선택한 탭의 티켓만, 월별은 전체 티켓
function render() {
  let tab = sessionStorage.getItem("diaryTab");
  if (tab === null) {
    tab = "tab-all";
  }

  let view = sessionStorage.getItem("diaryView");
  if (view === null) {
    view = "view-list";
  }
  markCurrent(tabButtons, tab);
  markCurrent(viewButtons, view);

  // 탭 이름 옆에 티켓 수 표시
  const upcoming = tickets.filter(isUpcoming).length;
  document.querySelector("#count-all").innerText = tickets.length;
  document.querySelector("#count-upcoming").innerText = upcoming;
  document.querySelector("#count-done").innerText = tickets.length - upcoming;

  const shown = tickets.filter(function (t) {
    if (view === "view-month") {
      return true;
    }
    if (tab === "tab-upcoming") {
      return isUpcoming(t);
    }
    if (tab === "tab-done") {
      return !isUpcoming(t);
    }
    return true;
  });

  // 정렬 순서: 예정 먼저(공연이 가까울수록 앞), 그 뒤에 관람 완료(최근에 본 공연일수록 앞)
  // 관람일은 "2026-11-20" 형식이라 글자 비교가 날짜 순서와 동일
  shown.sort(function (a, b) {
    if (isUpcoming(a) !== isUpcoming(b)) {
      return isUpcoming(a) ? -1 : 1;
    }
    if (a.date === b.date) {
      return 0;
    }
    if (isUpcoming(a)) {
      return a.date > b.date ? 1 : -1;
    }
    return a.date < b.date ? 1 : -1;
  });

  listEl.innerHTML = "";
  if (view === "view-month") {
    // 탭 자리에 연도 이동 표시
    tabsEl.classList.add("hidden");
    yearRow.classList.remove("hidden");
    listEl.classList.add("hidden");
    yearView.classList.remove("hidden");
    renderYear(shown);
  } else {
    tabsEl.classList.remove("hidden");
    yearRow.classList.add("hidden");
    listEl.classList.remove("hidden");
    yearView.classList.add("hidden");
    shown.forEach(function (ticket) {
      listEl.appendChild(createItem(ticket));
    });
  }

  if (tickets.length === 0) {
    countText.innerHTML = '저장된 티켓이 없습니다. <a href="explore.html">공연 찾기</a>에서 추가해 보세요.';
  } else if (shown.length === 0) {
    countText.innerText = "이 탭에 해당하는 티켓이 없습니다.";
  } else {
    countText.innerText = ""; // 티켓 수는 탭이나 연도 옆에 표시
  }
}

// 탭 클릭 시 선택한 탭을 sessionStorage에 저장하고 다시 출력
tabButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    sessionStorage.setItem("diaryTab", button.id);
    render();
  });
});

// 보기(목록, 월별)도 선택한 값을 sessionStorage에 저장
viewButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    sessionStorage.setItem("diaryView", button.id);
    render();
  });
});

document.querySelector("#year-prev").addEventListener("click", function () {
  moveYear(-1);
});
document.querySelector("#year-next").addEventListener("click", function () {
  moveYear(1);
});

// 저장된 티켓을 불러와 출력
function showTickets() {
  tickets = loadTickets();
  render();
}

// 페이지가 열리면 저장된 티켓 출력, 예시를 넣은 적이 없으면 먼저 추가
document.addEventListener("DOMContentLoaded", function () {
  if (localStorage.getItem("demoAdded") === null) {
    loadDemoTickets().then(showTickets).catch(showTickets);
  } else {
    showTickets();
  }
});
