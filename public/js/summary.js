// 결산: 선택한 연도에 관람 완료한 티켓의 통계, 월별 막대그래프, 공연장 TOP 5 표시

const yearSelect = document.querySelector("#year");
const messageEl = document.querySelector("#message");
const reportEl = document.querySelector("#report");
const countList = document.querySelector("#chart-counts");
const canvas = document.querySelector("#chart");
const ctx = canvas.getContext("2d");
const topList = document.querySelector("#top-list");

let watched = []; // 관람 완료한 티켓

// 관람 횟수, 총 지출, 최고가 공연 표시, 가격이 없는 티켓은 금액 계산에서 제외
function renderStats(list) {
  const priced = list.filter(function (t) {
    return t.price !== null;
  });

  let total = 0;
  let top = null; // 가격이 가장 높은 티켓
  priced.forEach(function (t) {
    total += t.price;
    if (top === null || t.price > top.price) {
      top = t;
    }
  });

  document.querySelector("#stat-count").innerText = list.length + "회";

  const missing = list.length - priced.length;
  const totalNote = document.querySelector("#stat-total-note");
  if (missing > 0) {
    totalNote.innerText = "가격 미입력 " + missing + "장 제외";
  } else {
    totalNote.innerText = "";
  }

  if (top === null) {
    document.querySelector("#stat-total").innerText = "입력 안 함";
    document.querySelector("#stat-max").innerText = "입력 안 함";
    document.querySelector("#stat-max-name").innerText = "";
  } else {
    document.querySelector("#stat-total").innerText = formatPrice(total) + "원";
    document.querySelector("#stat-max").innerText = formatPrice(top.price) + "원";
    document.querySelector("#stat-max-name").innerText = top.concert.prfnm;
  }
}

// 1월부터 12월까지의 관람 횟수를 캔버스의 막대로 표시, 가장 많은 달의 막대가 최대 높이
// 횟수와 월 이름은 캔버스 위아래의 HTML 목록에 표시
function renderChart(list) {
  const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  list.forEach(function (t) {
    counts[parseDate(t.date).getMonth()] += 1;
  });

  let max = 0;
  counts.forEach(function (count) {
    if (count > max) {
      max = count;
    }
  });

  // 이전에 그린 막대를 배경색으로 덮어 지우기
  ctx.fillStyle = "#fbfbf9";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  countList.innerHTML = "";
  const slot = canvas.width / 12; // 한 달이 차지하는 너비
  ctx.fillStyle = "#1238d6";
  counts.forEach(function (count, index) {
    const li = document.createElement("li");
    li.innerText = count;
    countList.appendChild(li);

    const height = (count / max) * canvas.height;
    ctx.fillRect(index * slot + slot / 4, canvas.height - height, slot / 2, height);
  });
}

// 많이 간 공연장 5곳 표시, 횟수가 같으면 이름순
function renderTop(list) {
  const venues = []; // { name, count }
  const names = []; // venues와 같은 순서의 공연장 이름
  list.forEach(function (t) {
    const index = names.indexOf(t.concert.fcltynm);
    if (index === -1) {
      names.push(t.concert.fcltynm);
      venues.push({ name: t.concert.fcltynm, count: 1 });
    } else {
      venues[index].count += 1;
    }
  });

  venues.sort(function (a, b) {
    if (a.count !== b.count) {
      return b.count - a.count;
    }
    return a.name > b.name ? 1 : -1;
  });

  topList.innerHTML = "";
  venues.slice(0, 5).forEach(function (venue, index) {
    const li = document.createElement("li");

    const rank = document.createElement("span");
    rank.classList.add("rank");
    rank.innerText = index + 1;

    const name = document.createElement("span");
    name.innerText = venue.name;

    const count = document.createElement("span");
    count.classList.add("venue-count");
    count.innerText = venue.count + "회";

    li.appendChild(rank);
    li.appendChild(name);
    li.appendChild(count);
    topList.appendChild(li);
  });
}

// 선택한 연도의 결산 출력
function render() {
  const list = watched.filter(function (t) {
    return String(parseDate(t.date).getFullYear()) === yearSelect.value;
  });

  if (list.length === 0) {
    reportEl.classList.add("hidden");
    messageEl.classList.remove("hidden");
    messageEl.innerHTML =
      '이 해에 관람 완료한 공연이 없습니다. <a href="index.html">내 다이어리</a>를 확인해 보세요.';
    return;
  }

  reportEl.classList.remove("hidden");
  messageEl.classList.add("hidden");
  renderStats(list);
  renderChart(list);
  renderTop(list);
}

// 연도 선택 목록 생성: 올해와 관람 기록이 있는 연도, 최근 연도가 위, 처음 선택은 올해
function fillYearOptions() {
  const thisYear = new Date().getFullYear();
  const years = [thisYear];
  watched.forEach(function (t) {
    const year = parseDate(t.date).getFullYear();
    if (years.indexOf(year) === -1) {
      years.push(year);
    }
  });
  years.sort(function (a, b) {
    return b - a;
  });

  years.forEach(function (year) {
    const option = document.createElement("option");
    option.value = year;
    option.innerText = year + "년";
    yearSelect.appendChild(option);
  });
  yearSelect.value = thisYear;
}

yearSelect.addEventListener("change", render);

// 페이지가 열리면 저장된 티켓 중 관람 완료한 것만 불러오기
document.addEventListener("DOMContentLoaded", function () {
  watched = loadTickets().filter(function (t) {
    return !isUpcoming(t);
  });
  fillYearOptions();
  render();
});
