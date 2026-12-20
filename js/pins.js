// 지도 위 번호 핀과 역 표시. 네이버 지도와 평면 지도 그림이 같은 모양을 쓴다.
export function pinElement(spot, onSelect) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pin-at';
  b.dataset.no = String(spot.no);
  b.setAttribute('aria-label', `${spot.no}. ${spot.name_ja}`);
  b.innerHTML = `<span class="pin"><span>${spot.no}</span></span>`;
  b.addEventListener('click', () => onSelect(spot.no));
  return b;
}

export function stationElement(station) {
  const s = document.createElement('span');
  s.className = 'station-at';
  s.innerHTML = `<span class="station"></span>`;
  s.firstChild.textContent = station.name_ja;
  return s;
}

export function markFocused(root, no) {
  root.querySelectorAll('.pin-at').forEach((el) => {
    const on = el.dataset.no === String(no);
    el.querySelector('.pin').classList.toggle('is-on', on);
    el.style.zIndex = on ? '3' : '2';
  });
}
