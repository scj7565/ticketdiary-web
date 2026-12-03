// 서버: public 폴더의 페이지 제공, KOPIS 공연 정보 중계

const express = require('express'); // Express 모듈 가져오기
const XMLParser = require('fast-xml-parser').XMLParser; // KOPIS의 XML 응답 변환용
const fs = require('fs');
const path = require('path');

// .env 파일이 있으면 환경 변수로 불러오기, Render에는 파일이 없고 환경 변수를 직접 입력
const ENV_FILE = path.join(__dirname, '.env');
if (fs.existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

const app = express();
const PORT = process.env.PORT || 3000; // Render가 정해 주는 포트, 없으면 3000
const KOPIS_URL = 'https://kopis.or.kr/openApi/restful';
const DAY = 86400000; // 하루(밀리초)
const RETRY_COUNT = 2; // KOPIS가 400으로 막았을 때 다시 시도하는 횟수
const RETRY_DELAY = 500; // 다시 시도하기 전에 쉬는 시간(밀리초)
const TIMEOUT = 10000; // KOPIS 응답을 기다리는 최대 시간(밀리초)

// 값을 숫자나 참, 거짓으로 바꾸지 않고 글자 그대로 사용, 공연(db)은 1건이어도 배열
const parser = new XMLParser({
  parseTagValue: false,
  isArray: (name) => name === 'db',
});

// Date를 KOPIS 형식 "20261201"로 변환
const toKopisDate = (date) => {
  let month = date.getMonth() + 1;
  let day = date.getDate();
  month = (month < 10) ? `0${month}` : month;
  day = (day < 10) ? `0${day}` : day;
  return `${date.getFullYear()}${month}${day}`;
};

// 포스터 주소를 https로 통일, https 페이지에서 http 이미지가 막히는 것 방지
// 주소가 "http://", "//", 도메인 중 어느 것으로 시작해도 변환, 없으면 빈 글
const toHttps = (url) => {
  if (!url) {
    return '';
  }
  if (url.startsWith('https://')) {
    return url;
  }
  if (url.startsWith('http://')) {
    return `https://${url.slice(7)}`; // 앞의 "http://" 7글자 제외
  }
  if (url.startsWith('//')) {
    return `https:${url}`;
  }
  return `https://${url}`;
};

// 지정한 시간만큼 대기
const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

// KOPIS 주소를 요청해 XML 글 받기
// KOPIS 방화벽이 정상 요청도 무작위로 400으로 막으므로 잠깐 쉬고 다시 시도
const fetchXml = (url, retries) => {
  return fetch(url, { signal: AbortSignal.timeout(TIMEOUT) }).then((response) => {
    if (response.status === 400 && retries > 0) {
      console.log(`KOPIS 400 응답, 다시 시도 (남은 횟수 ${retries})`);
      return wait(RETRY_DELAY).then(() => fetchXml(url, retries - 1));
    }
    if (response.status !== 200) {
      throw new Error(`KOPIS 응답 코드 ${response.status}`);
    }
    return response.text();
  });
};

// KOPIS에 요청해 XML 응답을 공연 객체 배열로 변환
const requestKopis = (apiPath, query) => {
  const key = process.env.KOPIS_API_KEY;
  if (!key) {
    return new Promise((resolve, reject) => reject(new Error('KOPIS_API_KEY가 없음')));
  }

  const url = `${KOPIS_URL}/${apiPath}?service=${encodeURIComponent(key)}&${query}`;
  return fetchXml(url, RETRY_COUNT).then((xml) => {
    const result = parser.parse(xml);
    if (result.dbs === undefined) {
      throw new Error('KOPIS 응답 형식 오류');
    }
    const list = result.dbs.db || []; // 결과가 없으면 빈 배열

    // 키 오류 등은 응답 코드 200에 returncode로 전달
    if (list.length > 0 && !list[0].mt20id) {
      const error = new Error(`KOPIS 오류 코드 ${list[0].returncode}`);
      error.returncode = list[0].returncode;
      throw error;
    }
    return list;
  });
};

// public 폴더의 페이지 파일 제공
app.use(express.static(path.join(__dirname, 'public')));

// 공연 목록: 대중음악 장르
// keyword가 없으면 오늘부터 180일 뒤까지, 있으면 공연명 검색(지난 공연도 찾도록 730일 전부터 365일 뒤까지)
app.get('/api/concerts', (req, res) => {
  const keyword = String(req.query.keyword || '').trim();
  let pastDays = 0; // 오늘부터 며칠 전까지
  let nextDays = 180; // 오늘부터 며칠 뒤까지
  if (keyword !== '') {
    pastDays = 730;
    nextDays = 365;
  }
  const now = new Date().getTime();
  const stdate = toKopisDate(new Date(now - pastDays * DAY));
  const eddate = toKopisDate(new Date(now + nextDays * DAY));

  let query = `stdate=${stdate}&eddate=${eddate}&cpage=1&rows=50&shcate=CCCD`;
  if (keyword !== '') {
    query += `&shprfnm=${encodeURIComponent(keyword)}`;
  }

  requestKopis('pblprfr', query)
    .then((list) => {
      list.forEach((concert) => {
        concert.poster = toHttps(concert.poster);
      });
      res.json(list);
    })
    .catch((error) => {
      console.log(`공연 목록 실패: ${error.message}`);
      res.status(502).json({ error: '공연 정보를 불러오지 못했습니다.' });
    });
});

// 공연 상세: 좌석 가격 안내(pcseguidance)는 상세 응답에만 있음
app.get('/api/concerts/:id', (req, res) => {
  const id = req.params.id;
  // 공연 번호는 "PF"와 숫자, 다른 글자는 KOPIS에 보내지 않음
  if (!/^PF[0-9]+$/.test(id)) {
    res.status(400).json({ error: '공연 번호가 올바르지 않습니다.' });
    return;
  }

  const notFound = () => res.status(404).json({ error: '공연을 찾을 수 없습니다.' });

  requestKopis(`pblprfr/${id}`, '')
    .then((list) => {
      if (list.length === 0) {
        notFound();
        return;
      }
      const concert = list[0];
      // 필요한 항목만 전달, 화면에서는 목록의 공연 정보에 pcseguidance만 더해 사용
      // 상세의 fcltynm은 "시설 (공연장)" 형식이라 목록의 값과 다름
      res.json({
        mt20id: concert.mt20id,
        prfnm: concert.prfnm,
        prfpdfrom: concert.prfpdfrom,
        prfpdto: concert.prfpdto,
        fcltynm: concert.fcltynm,
        poster: toHttps(concert.poster),
        genrenm: concert.genrenm,
        pcseguidance: concert.pcseguidance || '',
      });
    })
    .catch((error) => {
      console.log(`공연 상세 실패(${id}): ${error.message}`);
      if (error.returncode === '04') { // 04: 데이터 없음
        notFound();
        return;
      }
      res.status(502).json({ error: '공연 정보를 불러오지 못했습니다.' });
    });
});

// 서버 시작
app.listen(PORT, () => {
  console.log(`서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
});
