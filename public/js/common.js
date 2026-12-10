// 공통 함수: 여러 페이지에서 공용

// ---------- 공연 데이터 (fetch는 여기에서만 사용) ----------

// 주소를 요청해 JSON을 객체로 변환, 응답 코드가 200이 아니면 실패
function requestJson(url) {
  return fetch(url).then(function (response) {
    if (response.status !== 200) {
      throw new Error("응답 코드 " + response.status);
    }
    return response.json();
  });
}

// 공연 목록 불러오기, 결과는 { list: 공연 배열, sample: 샘플 데이터인지 여부 }
// 서버 API(KOPIS)를 먼저 호출하고, 서버가 없거나(GitHub Pages) 실패하면 샘플 데이터에서 검색
function loadConcerts(keyword) {
  // encodeURIComponent: 검색어의 "&", "#" 같은 글자가 주소를 끊지 않도록 변환
  return requestJson("api/concerts?keyword=" + encodeURIComponent(keyword))
    .then(function (list) {
      return { list: list, sample: false };
    })
    .catch(function () {
      return requestJson("data/concerts.json").then(function (list) {
        const word = keyword.toLowerCase();
        const matches = list.filter(function (c) {
          return c.prfnm.toLowerCase().includes(word) || c.fcltynm.toLowerCase().includes(word);
        });
        return { list: matches, sample: true };
      });
    });
}

// 공연 상세에서 가격 안내만 불러와 공연 객체에 추가
// 상세의 공연장 이름은 목록과 형식이 달라 다른 항목은 그대로 유지
function loadPriceGuidance(concert) {
  return requestJson("api/concerts/" + concert.mt20id).then(function (detail) {
    concert.pcseguidance = detail.pcseguidance;
  });
}

// ---------- 티켓 저장 (localStorage) ----------
// 티켓 한 장: { id, concert(공연 정보 전체), date("2026-11-20"), grade, price(숫자 또는 null), seat,
//             memo, review, setlist(곡 제목 배열), checklist([{ text, done }]) }
// memo부터 checklist까지는 티켓 상세 페이지를 처음 열 때 추가

// 저장된 티켓 배열 불러오기, 저장된 것이 없으면 빈 배열
function loadTickets() {
  let tickets;
  if (localStorage.getItem("tickets") === null) {
    tickets = [];
  } else {
    tickets = JSON.parse(localStorage.getItem("tickets"));
  }
  return tickets;
}

// 티켓 배열을 글자로 바꿔 저장
function saveTickets(tickets) {
  localStorage.setItem("tickets", JSON.stringify(tickets));
}

// 예시 티켓 파일을 불러와 저장된 목록에 없는 것만 추가
// 추가한 뒤 "demoAdded"에 표시를 남겨, 삭제한 예시가 다시 들어오지 않도록 함
function loadDemoTickets() {
  return requestJson("data/demo-tickets.json").then(function (list) {
    const tickets = loadTickets();
    list.forEach(function (demo) {
      const same = tickets.filter(function (t) {
        return t.id === demo.id;
      });
      if (same.length === 0) {
        tickets.push(demo);
      }
    });
    saveTickets(tickets);
    localStorage.setItem("demoAdded", "yes");
  });
}

// ---------- 날짜 ----------

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

// Date를 "2026-11-20" 형식의 글로 변환, 사용자 컴퓨터의 날짜 기준
function toDateText(date) {
  let month = date.getMonth() + 1;
  let day = date.getDate();
  month = (month < 10) ? "0" + month : month;
  day = (day < 10) ? "0" + day : day;
  return date.getFullYear() + "-" + month + "-" + day;
}

// "2026.11.20"(공연 데이터) 또는 "2026-11-20"(티켓) 형식의 글을 Date로 변환
// 시간 "T00:00:00"을 붙여 사용자 컴퓨터 기준의 그날 0시로 해석
function parseDate(text) {
  return new Date(text.split(".").join("-") + "T00:00:00");
}

// "2026-11-20" → "2026.11.20 (금)"
function formatDate(dateText) {
  return dateText.split("-").join(".") + " (" + WEEKDAYS[parseDate(dateText).getDay()] + ")";
}

// 관람일까지 남은 날수, 오늘이면 0, 지났으면 음수
function daysUntil(dateText) {
  const today = parseDate(toDateText(new Date())); // 오늘 0시
  return Math.round((parseDate(dateText).getTime() - today.getTime()) / 86400000);
}

// 공연 당일까지 "예정", 다음 날부터 "관람 완료", 저장하지 않고 열 때마다 계산
function isUpcoming(ticket) {
  return daysUntil(ticket.date) >= 0;
}

// "D-3", "D-day", "D+5"처럼 티켓의 상태 글 생성
function statusText(ticket) {
  const days = daysUntil(ticket.date);
  if (days === 0) {
    return "D-day";
  }
  if (days > 0) {
    return "D-" + days;
  }
  return "D+" + -days;
}

// ---------- 가격 ----------

// 55000 → "55,000"
function formatPrice(price) {
  const text = String(price);
  let result = "";
  for (let i = 0; i < text.length; i++) {
    if (i > 0 && (text.length - i) % 3 === 0) {
      result += ",";
    }
    result += text.charAt(i);
  }
  return result;
}

// "R석 150,000원, S석 110,000원" 같은 가격 안내 글을 [{ name, price }] 목록으로 변환
function parsePrices(guidance) {
  // "전석무료", "전석 무료"는 0원
  if (guidance.split(" ").join("") === "전석무료") {
    return [{ name: "전석", price: 0 }];
  }

  const result = [];
  const pieces = guidance.split("원"); // "R석 150,000", ", S석 110,000", ""
  pieces.forEach(function (piece) {
    let text = piece.trim();
    if (text.startsWith(",")) {
      text = text.slice(1).trim(); // 앞의 쉼표 제거
    }
    const words = text.split(" "); // 마지막 단어는 가격, 앞의 단어들은 등급 이름
    const price = Number(words[words.length - 1].split(",").join(""));
    // 가격이 숫자가 아니면 제외 (숫자가 아닌 값은 0과 비교하면 거짓)
    if (words.length > 1 && price >= 0) {
      result.push({
        name: words.slice(0, words.length - 1).join(" ").trim(),
        price: price,
      });
    }
  });
  return result;
}

// ---------- 티켓 입력 칸(공연 찾기의 추가 창, 티켓 상세의 수정 창이 공용) ----------

// 공연 기간의 날짜를 하루씩 관람일 선택 목록으로 생성, selected는 미리 선택할 날짜
function fillDateOptions(select, concert, selected) {
  select.innerHTML = "";

  const first = document.createElement("option");
  first.value = "";
  first.innerText = "관람일";
  select.appendChild(first);

  const last = parseDate(concert.prfpdto);
  for (let day = parseDate(concert.prfpdfrom); day <= last; day.setDate(day.getDate() + 1)) {
    const option = document.createElement("option");
    option.value = toDateText(day);
    option.innerText = formatDate(option.value);
    select.appendChild(option);
  }
  select.value = selected;
}

// 공연의 가격 안내에서 좌석 등급 선택 목록을 생성하고 등급 목록(grades) 반환
// selected는 미리 선택할 등급
function fillGradeOptions(select, priceEl, concert, selected) {
  const grades = parsePrices(concert.pcseguidance || "");
  select.innerHTML = "";

  const first = document.createElement("option");
  first.value = "";
  first.innerText = "좌석 등급";
  select.appendChild(first);

  grades.forEach(function (grade) {
    const option = document.createElement("option");
    option.value = grade.name;
    option.innerText = grade.name;
    select.appendChild(option);
  });
  select.value = selected;

  if (grades.length === 0) {
    priceEl.innerText = "가격 안내가 없는 공연입니다.";
  } else {
    showPrice(select, priceEl, grades);
  }
  return grades;
}

// 선택한 좌석 등급의 가격(숫자) 반환, 등급을 선택하지 않았으면 null
// select.options의 0번은 "좌석 등급" 안내이므로 등급 목록은 selectedIndex - 1번
function getSelectedPrice(select, grades) {
  if (select.selectedIndex < 1) {
    return null;
  }
  return grades[select.selectedIndex - 1].price;
}

// 선택한 좌석 등급의 가격 표시
function showPrice(select, priceEl, grades) {
  const price = getSelectedPrice(select, grades);
  if (price === null) {
    priceEl.innerText = "";
  } else {
    priceEl.innerText = "가격 " + formatPrice(price) + "원";
  }
}
