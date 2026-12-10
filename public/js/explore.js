// 공연 찾기: 공연 목록을 불러와 표시하고 공연명으로 검색

const keywordInput = document.querySelector("#keyword");
const countText = document.querySelector("#count");
const gridEl = document.querySelector("#grid");
const listEl = document.querySelector("#list");
const moreButton = document.querySelector("#more");

const GRID_SIZE = 10; // 검색 전 표시하는 포스터 수
const PAGE_SIZE = 20; // 검색 결과를 한 번에 표시하는 공연 수

let matches = []; // 검색 결과 공연
let shown = 0; // 지금까지 화면에 출력한 공연 수
let isSample = false; // 검색 결과가 샘플 데이터인지 여부
let searchNumber = 0; // 마지막 검색의 번호, 늦게 도착한 이전 검색 결과를 버리는 데 사용
let guideText = "공연 목록을 불러오는 중입니다."; // 검색 전 화면의 안내 글

// 포스터 칸 생성, 포스터가 없으면 "포스터 없음" 표시
function createPoster(concert) {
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
  return poster;
}

// 검색 전 포스터 한 장(포스터와 아래의 작은 글자) 생성, 누르면 티켓 추가 창 열림
function createCard(concert) {
  const li = document.createElement("li");

  const button = document.createElement("button");
  button.classList.add("poster-card");
  button.addEventListener("click", function () {
    openModal(concert);
  });

  const title = document.createElement("span");
  title.classList.add("card-title");
  title.innerText = concert.prfnm;

  const date = document.createElement("span");
  date.classList.add("card-date");
  date.innerText = concert.prfpdfrom + " ~ " + concert.prfpdto;

  button.appendChild(createPoster(concert));
  button.appendChild(title);
  button.appendChild(date);
  li.appendChild(button);
  return li;
}

// 공연 한 건을 목록 항목으로 생성
function createItem(concert) {
  const li = document.createElement("li");
  li.classList.add("concert");

  const info = document.createElement("div");
  info.classList.add("info");

  const title = document.createElement("h2");
  title.innerText = concert.prfnm;

  const detail = document.createElement("p");
  detail.classList.add("detail");
  detail.innerText = concert.prfpdfrom + " ~ " + concert.prfpdto + ", " + concert.fcltynm;

  info.appendChild(title);
  info.appendChild(detail);

  const add = document.createElement("button");
  add.classList.add("button");
  add.classList.add("add-button");
  add.innerText = "티켓 추가";
  add.addEventListener("click", function () {
    openModal(concert);
  });

  li.appendChild(createPoster(concert));
  li.appendChild(info);
  li.appendChild(add);
  return li;
}

// 검색어에 맞는 공연 중 PAGE_SIZE건씩만 화면에 출력, 많은 공연을 한꺼번에 출력하면 느려지기 때문
function renderMore() {
  const next = matches.slice(shown, shown + PAGE_SIZE);
  next.forEach(function (concert) {
    listEl.appendChild(createItem(concert));
  });
  shown += next.length;

  if (matches.length === 0) {
    countText.innerText = "조건에 맞는 공연이 없습니다.";
  } else {
    countText.innerText = "공연 " + matches.length + "건 중 " + shown + "건 표시";
  }
  if (isSample) {
    countText.innerText += " (서버에 연결할 수 없어 샘플 공연에서 검색)";
  } else if (matches.length === 50) { // 서버는 최대 50건 전달
    countText.innerText += " (최대 50건, 찾는 공연이 없으면 공연명을 더 자세히 입력해 주세요)";
  }

  if (shown >= matches.length) {
    moreButton.classList.add("hidden");
  } else {
    moreButton.classList.remove("hidden");
  }
}

// 공연을 무작위로 섞어 GRID_SIZE건을 선택해 포스터 칸에 출력, 페이지를 열 때 한 번만 실행
function renderGrid(concerts) {
  const picks = concerts.slice().sort(function () {
    return Math.random() - 0.5;
  });
  picks.slice(0, GRID_SIZE).forEach(function (concert) {
    gridEl.appendChild(createCard(concert));
  });
}

// 검색 전 화면(포스터 모음) 표시
function showGrid() {
  gridEl.classList.remove("hidden");
  listEl.classList.add("hidden");
  moreButton.classList.add("hidden");
  countText.innerText = guideText;
}

// 검색어로 공연을 불러와 목록으로 표시, 검색어가 없으면 포스터 모음 표시
function search() {
  const keyword = keywordInput.value.trim();
  searchNumber += 1;
  const number = searchNumber;

  if (keyword === "") {
    showGrid();
    return;
  }

  gridEl.classList.add("hidden");
  listEl.classList.remove("hidden");
  listEl.innerHTML = "";
  moreButton.classList.add("hidden");
  countText.innerText = "검색 중입니다.";

  loadConcerts(keyword)
    .then(function (result) {
      if (number !== searchNumber) { // 그 사이에 다시 검색한 경우
        return;
      }
      matches = result.list;
      isSample = result.sample;
      shown = 0;
      renderMore();
    })
    .catch(function () {
      if (number === searchNumber) {
        countText.innerText = "공연 목록을 불러오지 못했습니다.";
      }
    });
}

// ---------- 티켓 추가 창 ----------

const modalBox = document.querySelector("#modal-box");
const dateSelect = document.querySelector("#ticket-date");
const gradeSelect = document.querySelector("#ticket-grade");
const seatInput = document.querySelector("#ticket-seat");
const priceText = document.querySelector("#ticket-price");

let selectedConcert = null; // 창에서 티켓을 추가할 공연
let grades = []; // 선택한 공연의 좌석 등급과 가격
let loadingPrice = false; // 가격 안내를 불러오는 중인지 여부

// 선택한 공연의 정보를 채우고 창 열기
function openModal(concert) {
  selectedConcert = concert;

  const poster = document.querySelector("#modal-poster");
  poster.innerHTML = "";
  if (concert.poster) {
    const img = document.createElement("img");
    img.src = concert.poster;
    img.alt = concert.prfnm + " 포스터";
    poster.appendChild(img);
  } else {
    poster.innerText = "포스터 없음";
  }

  document.querySelector("#modal-name").innerText = concert.prfnm;
  document.querySelector("#modal-detail").innerText =
    concert.prfpdfrom + " ~ " + concert.prfpdto + ", " + concert.fcltynm;

  fillDateOptions(dateSelect, concert, "");
  grades = fillGradeOptions(gradeSelect, priceText, concert, "");
  seatInput.value = "";
  loadingPrice = false;

  modalBox.classList.add("active");

  // KOPIS 목록에는 가격 안내가 없어 상세에서 불러오기
  if (concert.pcseguidance === undefined) {
    loadingPrice = true;
    priceText.innerText = "가격 안내를 불러오는 중입니다.";
    loadPriceGuidance(concert)
      .then(function () {
        if (selectedConcert !== concert) { // 그 사이에 다른 공연의 창을 연 경우
          return;
        }
        loadingPrice = false;
        grades = fillGradeOptions(gradeSelect, priceText, concert, "");
      })
      .catch(function () {
        if (selectedConcert !== concert) {
          return;
        }
        loadingPrice = false;
        priceText.innerText = "가격 안내를 불러오지 못했습니다.";
      });
  }
}

// 입력한 내용으로 티켓을 저장하고 내 다이어리로 이동
function addTicket() {
  if (dateSelect.value === "") {
    alert("관람일을 선택해 주세요.");
    return;
  }
  if (loadingPrice) {
    alert("가격 안내를 불러오는 중입니다. 잠시 후 다시 눌러 주세요.");
    return;
  }

  const tickets = loadTickets();
  // 같은 공연, 같은 날짜의 티켓이 이미 있으면 안내 (추가는 막지 않음)
  const same = tickets.filter(function (t) {
    return t.concert.mt20id === selectedConcert.mt20id && t.date === dateSelect.value;
  });
  if (same.length > 0 && !confirm("같은 공연, 같은 날짜의 티켓이 이미 있습니다. 그래도 추가할까요?")) {
    return;
  }

  tickets.push({
    id: String(new Date().getTime()),
    concert: selectedConcert,
    date: dateSelect.value,
    grade: gradeSelect.value,
    price: getSelectedPrice(gradeSelect, grades),
    seat: seatInput.value.trim(),
  });
  saveTickets(tickets);

  // 방금 추가한 티켓이 보이도록 다이어리의 탭을 "전체"로 초기화
  sessionStorage.setItem("diaryTab", "tab-all");
  // 월별 보기에서도 보이도록 추가한 티켓의 연도로 이동
  sessionStorage.setItem("diaryYear", dateSelect.value.slice(0, 4));
  location.href = "index.html";
}

gradeSelect.addEventListener("change", function () {
  showPrice(gradeSelect, priceText, grades);
});
document.querySelector("#modal-close").addEventListener("click", function () {
  modalBox.classList.remove("active");
});
document.querySelector("#modal-add").addEventListener("click", addTicket);

// 공연 목록을 불러와 포스터 모음 출력
function init() {
  showGrid();
  loadConcerts("")
    .then(function (result) {
      renderGrid(result.list);
      guideText = "포스터를 누르면 티켓을 추가할 수 있습니다.";
      if (result.sample) {
        guideText += " (서버에 연결할 수 없어 샘플 공연 표시)";
      }
      if (keywordInput.value.trim() === "") {
        showGrid();
      }
    })
    .catch(function () {
      guideText = "공연 목록을 불러오지 못했습니다. 서버나 Live Server로 열었는지 확인해 주세요.";
      if (keywordInput.value.trim() === "") {
        showGrid();
      }
    });
}

// "검색" 버튼, 입력칸에서 Enter를 눌러도 버튼의 click 발생
document.querySelector("#search").addEventListener("click", function (e) {
  e.preventDefault(); // 페이지 새로고침 방지
  search();
});
// 검색어를 모두 지우면 바로 포스터 모음으로 복귀
keywordInput.addEventListener("input", function () {
  if (keywordInput.value.trim() === "") {
    search();
  }
});
moreButton.addEventListener("click", renderMore);

init();
