// 네이버 지도 키가 없거나 불러오지 못했을 때 쓰는 평면 지도 그림.
// 브랜드 가이드 08·15쪽 "번호 핀이 찍힌 성수 지도": 하늘색 면, 흰 길, 남색 선, 황금 번호 핀.
import { pinElement, stationElement, markFocused } from './pins.js';

const NS = 'http://www.w3.org/2000/svg';

function project(points, w, h) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const k = Math.cos((midLat * Math.PI) / 180);
  const xs = lngs.map((v) => v * k);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...lats), maxY = Math.max(...lats);
  const padX = w * 0.18, padTop = h * 0.26, padBottom = h * 0.16;
  const spanX = Math.max(maxX - minX, 1e-4), spanY = Math.max(maxY - minY, 1e-4);
  const scale = Math.min((w - padX * 2) / spanX, (h - padTop - padBottom) / spanY);
  const offX = (w - spanX * scale) / 2, offY = padTop + (h - padTop - padBottom - spanY * scale) / 2;
  return (p) => ({ x: offX + (p.lng * k - minX) * scale, y: offY + (maxY - p.lat) * scale });
}

function el(name, attrs) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

function drawBase(svg, w, h) {
  svg.append(el('rect', { width: w, height: h, fill: '#EEF2F9' }));
  // 강(아래쪽 띠)
  svg.append(el('path', { d: `M0 ${h * 0.86} C ${w * 0.3} ${h * 0.8}, ${w * 0.6} ${h * 0.92}, ${w} ${h * 0.84} L ${w} ${h} L 0 ${h} Z`, fill: '#CED7E9' }));
  // 골목 격자: 약간 기운 큰길 + 좁은 골목 (장식이며 실제 도로가 아니다)
  const g = el('g', { stroke: '#FFFFFF', 'stroke-linecap': 'round', fill: 'none' });
  for (let i = 1; i < 5; i++) {
    const y = (h * i) / 5;
    g.append(el('line', { x1: 0, y1: y + 10, x2: w, y2: y - 10, 'stroke-width': i % 2 ? 10 : 5 }));
  }
  for (let i = 1; i < 6; i++) {
    const x = (w * i) / 6;
    g.append(el('line', { x1: x - 12, y1: 0, x2: x + 12, y2: h * 0.86, 'stroke-width': i === 3 ? 10 : 5 }));
  }
  svg.append(g);
}

export async function createMap(container, course, { onSelect }) {
  container.innerHTML = '';
  container.style.position = 'relative';
  const layer = document.createElement('div');
  layer.className = 'fallback-layer';
  container.append(layer);

  let focused = null;
  const render = () => {
    const w = container.clientWidth || 360, h = container.clientHeight || 300;
    layer.innerHTML = '';
    const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: 'img', 'aria-label': `${course.title_ja}の地図イメージ` });
    drawBase(svg, w, h);
    const pts = [...course.spots, ...(course.station ? [course.station] : [])];
    const at = project(pts, w, h);
    const route = course.spots.map(at);
    if (course.station) {
      const s = at(course.station), first = route[0];
      svg.append(el('line', { x1: s.x, y1: s.y, x2: first.x, y2: first.y, stroke: '#1F2B44', 'stroke-width': 2, 'stroke-dasharray': '4 4' }));
      svg.append(el('circle', { cx: s.x, cy: s.y, r: 5, fill: '#FFFFFF', stroke: '#1F2B44', 'stroke-width': 2 }));
    }
    svg.append(el('polyline', { points: route.map((p) => `${p.x},${p.y}`).join(' '), fill: 'none', stroke: '#1F2B44', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    layer.append(svg);

    if (course.station) {
      const s = at(course.station), st = stationElement(course.station);
      Object.assign(st.style, { left: `${s.x}px`, top: `${s.y}px` });
      layer.append(st);
    }
    course.spots.forEach((spot, i) => {
      const p = route[i], pin = pinElement(spot, onSelect);
      Object.assign(pin.style, { left: `${p.x}px`, top: `${p.y}px` });
      layer.append(pin);
    });
    if (focused != null) markFocused(layer, focused);
  };

  render();
  new ResizeObserver(() => render()).observe(container);

  return {
    kind: 'fallback',
    focus(no) { focused = no; markFocused(layer, no); },
  };
}
