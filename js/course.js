// 코스 자료(courses/*.json)를 화면이 믿고 쓸 수 있는 형태로 정리한다.
export const MAX_SPOTS = 5; // 브랜드 가이드: 한 화면에 번호 핀 5개 이하

const WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];

function clean(v) {
  if (typeof v !== 'string') return v ?? null;
  const t = v.trim();
  return t === '' ? null : t;
}

function need(cond, field) {
  if (!cond) throw new Error(`invalid course: ${field}`);
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function normalizeCourse(raw) {
  need(raw && typeof raw === 'object', 'root');
  need(clean(raw.id), 'id');
  need(clean(raw.title_ja), 'title_ja');
  need(Array.isArray(raw.spots) && raw.spots.length > 0, 'spots');

  const warnings = [];
  raw.spots.forEach((s, i) => {
    need(clean(s?.name_ja), `spots[${i}].name_ja`);
    need(isNum(s.lat), `spots[${i}].lat`);
    need(isNum(s.lng), `spots[${i}].lng`);
  });

  let spots = raw.spots
    .map((s, i) => ({
      no: isNum(s.no) ? s.no : i + 1,
      name_ja: clean(s.name_ja),
      name_ko: clean(s.name_ko),
      lat: s.lat,
      lng: s.lng,
      note_ja: clean(s.note_ja),
      closed_ja: clean(s.closed_ja),
      checked_at: clean(s.checked_at),
    }))
    .sort((a, b) => a.no - b.no);

  if (spots.length > MAX_SPOTS) {
    warnings.push(`spots: ${spots.length}개 중 앞 ${MAX_SPOTS}개만 표시합니다`);
    spots = spots.slice(0, MAX_SPOTS);
  }

  const st = raw.station;
  const station = st && isNum(st.lat) && isNum(st.lng) && clean(st.name_ja)
    ? { name_ja: clean(st.name_ja), lat: st.lat, lng: st.lng }
    : null;

  const sessions = (Array.isArray(raw.sessions) ? raw.sessions : [])
    .filter((s) => clean(s?.date) && clean(s?.start) && (s.status ?? 'open') === 'open');

  return {
    course: {
      id: clean(raw.id),
      title_ja: clean(raw.title_ja),
      post: clean(raw.post),
      checked_at: clean(raw.checked_at),
      station,
      spots,
      sessions,
      example: raw.example === true,
    },
    warnings,
  };
}

export function courseIdFromSearch(search) {
  const id = new URLSearchParams(search || '').get('c');
  return id && /^[a-z0-9-]{1,64}$/.test(id) ? id : null;
}

export function formatSession(s) {
  const [y, m, d] = s.date.split('-').map(Number);
  const wd = WEEKDAY_JA[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const head = `${m}/${d}(${wd}) ${s.start}`;
  return isNum(s.seats_left) ? `${head} · 残り${s.seats_left}席` : head;
}
