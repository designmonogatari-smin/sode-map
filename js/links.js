// 길찾기를 여행자에게 익숙한 지도 앱으로 넘기는 주소.
// 네이버: https://guide.ncloud-docs.com/docs/ko/application-maps-url-scheme-vpc
// 구글: https://developers.google.com/maps/documentation/urls/get-started

function routeQuery(spot, appname) {
  return new URLSearchParams({
    dlat: String(spot.lat),
    dlng: String(spot.lng),
    dname: spot.name_ja,
    appname,
  }).toString();
}

export function naverRouteUrl(spot, appname) {
  return `nmap://route/walk?${routeQuery(spot, appname)}`;
}

export function naverIntentUrl(spot, appname) {
  return `intent://route/walk?${routeQuery(spot, appname)}`
    + '#Intent;scheme=nmap;action=android.intent.action.VIEW;'
    + 'category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;end';
}

export function googleRouteUrl(spot) {
  const q = new URLSearchParams({ api: '1', destination: `${spot.lat},${spot.lng}`, travelmode: 'walking' });
  return `https://www.google.com/maps/dir/?${q}`;
}

// iOS는 앱이 없으면 nmap:// 이 조용히 실패하므로 잠시 뒤 App Store로 보낸다.
export const NAVER_APP_STORE = 'https://apps.apple.com/app/id311867728';
