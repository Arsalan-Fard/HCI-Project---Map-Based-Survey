// One map instance per screen
const mapInstances = {};

// Per-map drawing state
const mapState = {};

function initializeMap(canvasId, containerId) {
  fetch('token.txt')
    .then(r => r.text())
    .then(token => {
      mapboxgl.accessToken = token.trim();

      const map = new mapboxgl.Map({
        container: canvasId,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: baseMapView.center,
        zoom: baseMapView.zoom,
        attributionControl: false
      });

      map.doubleClickZoom.disable();
      mapInstances[containerId] = map;

      mapState[containerId] = {
        drawMode: false,
        drawing: false,
        currentPath: null,
        currentPoints: []
      };
    })
    .catch(() => {
      console.warn('Could not load token.txt — map will not display.');
    });
}

function initializeMaps() {
  initializeMap('builderMapCanvas',  'builderMapContainer');
  initializeMap('builderMapCanvas2', 'builderMapContainer2');
  initializeMap('builderMapCanvas3', 'builderMapContainer3');
}

function resizeMaps() {
  Object.values(mapInstances).forEach(m => m.resize());
}

function setDrawMode(containerId, enabled) {
  if (!mapState[containerId]) return;
  mapState[containerId].drawMode = enabled;
  const container = document.getElementById(containerId);
  if (container) container.style.cursor = enabled ? 'crosshair' : '';
}

function getSvg(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return null;
  let svg = container.querySelector('svg.map-draw-layer');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('map-draw-layer');
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;';
    container.appendChild(svg);
  }
  return svg;
}

function createStroke() {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#e03030');
  path.setAttribute('stroke-width', '4');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  return path;
}

function buildPathData(points) {
  if (!points.length) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x} ${points[i].y}`;
  }
  return d;
}

function placePin(containerId, x, y) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const pin = document.createElement('div');
  pin.className = 'map-pin';
  pin.style.cssText = `
    position:absolute;
    left:${x - 10}px;
    top:${y - 24}px;
    width:20px;
    height:20px;
    background:#e03030;
    border-radius:50% 50% 50% 0;
    transform:rotate(-45deg);
    z-index:3;
    pointer-events:none;
  `;
  container.appendChild(pin);
}

function clearMap(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.querySelectorAll('.map-pin').forEach(p => p.remove());
  const svg = container.querySelector('svg.map-draw-layer');
  if (svg) svg.innerHTML = '';
}

function attachMapEvents(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.addEventListener('mousedown', function(e) {
    const state = mapState[containerId];
    if (!state || !state.drawMode) return;
    e.preventDefault();
    state.drawing = true;
    state.currentPoints = [];
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    state.currentPoints.push({ x, y });
    state.currentPath = createStroke();
    state.currentPath.setAttribute('d', buildPathData(state.currentPoints));
    const svg = getSvg(containerId);
    if (svg) svg.appendChild(state.currentPath);
  });

  container.addEventListener('mousemove', function(e) {
    const state = mapState[containerId];
    if (!state || !state.drawing || !state.currentPath) return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const last = state.currentPoints[state.currentPoints.length - 1];
    const dx = x - last.x, dy = y - last.y;
    if (dx * dx + dy * dy < 16) return;
    state.currentPoints.push({ x, y });
    state.currentPath.setAttribute('d', buildPathData(state.currentPoints));
  });

  container.addEventListener('click', function(e) {
    const state = mapState[containerId];
    if (!state || state.drawMode) return;
    const rect = container.getBoundingClientRect();
    placePin(containerId, e.clientX - rect.left, e.clientY - rect.top);
  });
}

window.addEventListener('mouseup', function() {
  Object.keys(mapState).forEach(id => {
    mapState[id].drawing = false;
    mapState[id].currentPath = null;
    mapState[id].currentPoints = [];
  });
});

window.addEventListener('resize', resizeMaps);
