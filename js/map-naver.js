// 네이버 지도 JS API v3. 키가 없거나 인증·로딩에 실패하면 reject 해서 평면 지도 그림으로 넘긴다.
// 문서: https://navermaps.github.io/maps.js.ncp/docs/
import { pinElement, stationElement, markFocused } from './pins.js';

const TIMEOUT_MS = 8000;

// 키가 틀려도 스크립트는 불러와지고, 인증 실패는 지도를 만든 뒤에 navermap_authFailure로 알려진다.
// 그래서 실패 알림은 로딩 중이든 지도 생성 후든 onAuthFailure 한 곳으로 모은다.
export function loadNaver(clientId, keyParam = 'ncpKeyId', onAuthFailure = () => {}) {
  if (window.naver?.maps) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('naver maps timeout')), TIMEOUT_MS);
    window.navermap_authFailure = () => {
      clearTimeout(timer);
      reject(new Error('naver maps auth failure'));
      onAuthFailure();
    };
    const s = document.createElement('script');
    s.src = `https://oapi.map.naver.com/openapi/v3/maps.js?${keyParam}=${encodeURIComponent(clientId)}`;
    s.onload = () => { clearTimeout(timer); window.naver?.maps ? resolve() : reject(new Error('naver maps missing')); };
    s.onerror = () => { clearTimeout(timer); reject(new Error('naver maps script error')); };
    document.head.append(s);
  });
}

export async function createMap(container, course, { onSelect }) {
  const { maps } = window.naver;
  const ll = (p) => new maps.LatLng(p.lat, p.lng);
  container.innerHTML = '';

  const map = new maps.Map(container, {
    center: ll(course.spots[0]),
    zoom: 16,
    // 지도 라벨을 일본어로 (bg: 배경, ol: 도로, lja: 일본어 라벨)
    mapTypes: new maps.MapTypeRegistry({
      normal: maps.NaverStyleMapTypeOptions.getNormalMap({ overlayType: 'bg.ol.lja' }),
    }),
    mapTypeId: 'normal',
    zoomControl: false,
    scaleControl: false,
    logoControlOptions: { position: maps.Position.BOTTOM_LEFT },
  });

  const bounds = new maps.LatLngBounds(ll(course.spots[0]), ll(course.spots[0]));
  course.spots.forEach((s) => bounds.extend(ll(s)));
  if (course.station) bounds.extend(ll(course.station));

  if (course.station) {
    new maps.Polyline({ map, path: [ll(course.station), ll(course.spots[0])], strokeColor: '#1F2B44', strokeWeight: 2, strokeStyle: 'shortdash' });
    new maps.Marker({ map, position: ll(course.station), icon: { content: stationElement(course.station), anchor: new maps.Point(0, 0) }, zIndex: 1 });
  }
  new maps.Polyline({ map, path: course.spots.map(ll), strokeColor: '#1F2B44', strokeWeight: 2, strokeLineJoin: 'round' });

  const markers = new Map();
  course.spots.forEach((spot) => {
    const marker = new maps.Marker({
      map,
      position: ll(spot),
      title: spot.name_ja,
      icon: { content: pinElement(spot, onSelect), anchor: new maps.Point(0, 0) },
      zIndex: 2,
    });
    markers.set(spot.no, marker);
  });

  map.fitBounds(bounds, { top: 72, right: 40, bottom: 40, left: 40 });

  return {
    kind: 'naver',
    focus(no) {
      const m = markers.get(no);
      if (m) map.panTo(m.getPosition());
      markFocused(container, no);
    },
  };
}
