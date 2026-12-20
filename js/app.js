import { NAVER_CLIENT_ID, NAVER_KEY_PARAM, DEFAULT_COURSE, INSTAGRAM_URL } from '../config.js';
import { normalizeCourse, courseIdFromSearch, formatSession } from './course.js';
import { naverRouteUrl, naverIntentUrl, googleRouteUrl, NAVER_APP_STORE } from './links.js';

const TBD = '決まり次第このページでお知らせします';
const app = document.getElementById('app');
const sheet = document.getElementById('sheet');
const sheetBody = sheet.querySelector('.sheet-body');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isAndroid = /Android/i.test(navigator.userAgent);
const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

function showNotice(title, body) {
  app.innerHTML = `
    <section class="notice">
      <p class="overline">SODE MAP</p>
      <h1>${esc(title)}</h1>
      <p>${esc(body)}</p>
      <a class="btn btn-primary" href="${INSTAGRAM_URL}">@sode.jpの投稿を見る</a>
    </section>`;
}

async function fetchCourse(id) {
  const res = await fetch(`courses/${id}.json`, { cache: 'no-cache' });
  if (!res.ok) throw Object.assign(new Error(`course ${id}: ${res.status}`), { notFound: res.status === 404 });
  return res.json();
}

function spotInfo(spot) {
  return [spot.note_ja, spot.closed_ja].filter(Boolean).join(' · ');
}

function renderCourse(course) {
  const session = course.sessions[0];
  app.innerHTML = `
    <p class="overline">@sode.jp の投稿から</p>
    <h1>${esc(course.title_ja)}</h1>
    <p class="meta num">情報確認日 ${esc(course.checked_at ?? '確認中')}</p>
    ${course.example ? '<span class="example">例：説明用のサンプルです</span>' : ''}

    <div class="map-wrap">
      <div class="map" id="map"></div>
    </div>

    <ol class="spots">
      ${course.spots.map((s) => `
        <li><button type="button" class="spot" data-no="${s.no}">
          <span class="badge">${s.no}</span>
          <span class="spot-text">
            <span class="spot-name">${esc(s.name_ja)}</span>
            ${spotInfo(s) ? `<span class="spot-info">${esc(spotInfo(s))}</span>` : ''}
          </span>
          <span class="chev" aria-hidden="true">›</span>
        </button></li>`).join('')}
    </ol>

    ${session ? `
    <section class="session" aria-labelledby="session-title">
      <p class="overline">SODE おまかせ</p>
      <h2 id="session-title">韓国人バディと回る</h2>
      <p class="when num">${esc(formatSession(session))}</p>
      <p class="tbd">参加費：${TBD}</p>
      <button type="button" class="btn btn-primary" id="session-more">詳しく見る</button>
    </section>` : ''}
  `;
}

function openSpot(spot) {
  const page = location.href;
  const naverHref = isAndroid ? naverIntentUrl(spot, page) : naverRouteUrl(spot, page);
  sheetBody.innerHTML = `
    <div class="sheet-head">
      <span class="badge">${spot.no}</span>
      <div>
        <h2 id="sheet-title">${esc(spot.name_ja)}</h2>
        ${spot.name_ko ? `<p class="ko" lang="ko">${esc(spot.name_ko)}</p>` : ''}
      </div>
      <button type="button" class="close" aria-label="閉じる">×</button>
    </div>
    <dl>
      ${spot.note_ja ? `<dt>アクセス</dt><dd>${esc(spot.note_ja)}</dd>` : ''}
      <dt>定休日</dt><dd>${esc(spot.closed_ja ?? '確認中')}</dd>
      <dt>情報確認日</dt><dd class="num">${esc(spot.checked_at ?? '確認中')}</dd>
    </dl>
    <a class="btn btn-primary" id="naver-go" href="${esc(naverHref)}">NAVER Mapで道案内</a>
    <a class="btn btn-line" href="${esc(googleRouteUrl(spot))}" target="_blank" rel="noopener">Googleマップで道案内</a>
    <p class="hint">NAVER Mapアプリが入っていない場合は、アプリストアが開きます。</p>`;
  if (isIOS) {
    // iOS: 앱이 없으면 nmap:// 가 실패하므로 화면이 그대로면 App Store로 보낸다.
    sheetBody.querySelector('#naver-go').addEventListener('click', () => {
      const t = setTimeout(() => { if (!document.hidden) location.href = NAVER_APP_STORE; }, 1500);
      document.addEventListener('visibilitychange', () => clearTimeout(t), { once: true });
    });
  }
  showSheet();
}

function openSession(session) {
  sheetBody.innerHTML = `
    <div class="sheet-head">
      <div>
        <p class="overline">SODE おまかせ</p>
        <h2 id="sheet-title">韓国人バディと回る</h2>
      </div>
      <button type="button" class="close" aria-label="閉じる">×</button>
    </div>
    <dl>
      <dt>日時</dt><dd class="num">${esc(formatSession(session))}</dd>
      <dt>集合</dt><dd>${esc(state.course.station?.name_ja ?? '確認中')}</dd>
      <dt>参加費</dt><dd>${TBD}</dd>
      <dt>申し込み</dt><dd>${TBD}</dd>
    </dl>
    <a class="btn btn-primary" href="${INSTAGRAM_URL}">@sode.jpにDMで問い合わせる</a>`;
  showSheet();
}

function showSheet() {
  sheetBody.querySelector('.close').addEventListener('click', () => sheet.close());
  sheet.showModal();
}
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

const state = { course: null, map: null };

function select(no) {
  state.map?.focus(no);
  app.querySelectorAll('.spot').forEach((b) => b.setAttribute('aria-current', String(b.dataset.no === String(no))));
}

async function mountMap(course) {
  const el = document.getElementById('map');
  const opts = { onSelect: (no) => { select(no); openSpot(course.spots.find((s) => s.no === no)); } };
  if (NAVER_CLIENT_ID) {
    let usingNaver = false;
    const swapToFallback = async () => {
      if (!usingNaver) return; // 로딩 중 실패는 아래 catch가 처리한다
      usingNaver = false;
      console.warn('[map] 네이버 지도 인증에 실패해 지도 그림으로 바꿉니다. 웹 서비스 URL 등록을 확인하세요.');
      state.map = await mountFallback(el, course, opts);
    };
    try {
      const naver = await import('./map-naver.js');
      await naver.loadNaver(NAVER_CLIENT_ID, NAVER_KEY_PARAM, swapToFallback);
      usingNaver = true; // 지도를 만드는 사이에 인증 실패가 와도 바꿀 수 있게 먼저 켠다
      return await naver.createMap(el, course, opts);
    } catch (err) {
      usingNaver = false;
      console.warn('[map] 네이버 지도를 불러오지 못해 지도 그림으로 바꿉니다:', err.message);
    }
  }
  return mountFallback(el, course, opts);
}

async function mountFallback(el, course, opts) {
  const fb = await import('./map-fallback.js');
  const map = await fb.createMap(el, course, opts);
  if (!el.parentElement.querySelector('.map-note')) {
    el.parentElement.insertAdjacentHTML('beforeend', '<p class="map-note">地図イメージ</p>');
  }
  return map;
}

async function main() {
  const id = courseIdFromSearch(location.search) ?? (new URLSearchParams(location.search).has('c') ? null : DEFAULT_COURSE);
  if (!id) return showNotice('コースが見つかりません', 'リンクが正しいかご確認ください。最新のコースは@sode.jpの投稿からご覧いただけます。');

  let course;
  try {
    const { course: c, warnings } = normalizeCourse(await fetchCourse(id));
    warnings.forEach((w) => console.warn('[course]', w));
    course = c;
  } catch (err) {
    console.error('[course]', err);
    return err.notFound
      ? showNotice('コースが見つかりません', 'リンクが正しいかご確認ください。最新のコースは@sode.jpの投稿からご覧いただけます。')
      : showNotice('地図を表示できませんでした', '時間をおいて、もう一度お試しください。');
  }

  state.course = course;
  document.title = `${course.title_ja} · SODE ソデ`;
  renderCourse(course);
  app.querySelectorAll('.spot').forEach((b) => b.addEventListener('click', () => {
    const no = Number(b.dataset.no);
    select(no);
    openSpot(course.spots.find((s) => s.no === no));
  }));
  document.getElementById('session-more')?.addEventListener('click', () => openSession(course.sessions[0]));
  state.map = await mountMap(course);
}

main();
