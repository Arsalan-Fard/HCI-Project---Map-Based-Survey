function placePinMode() {
  currentMode = 'pin';
}

function drawMode() {
  currentMode = 'draw';
}

function eraseMap() {
  document.querySelectorAll('.user-pin').forEach(pin => pin.remove());
  document.querySelectorAll('.user-stroke').forEach(path => path.remove());
  document.querySelectorAll('.user-area').forEach(path => path.remove());
  if (svg) {
    svg.innerHTML = '';
  }
  cancelMapDraft();
}

function clearRespondSelections() {
  Object.keys(respondSelections).forEach(key => {
    delete respondSelections[key];
  });
}

function getResponseSurveyKey(survey) {
  if (!survey) return 'unknown';
  if (survey.id) return survey.id;
  return 'draft-' + survey.shareSlug;
}

function getCurrentMapState() {
  const pins = [...document.querySelectorAll('.user-pin')].map(pin => ({
    left: parseFloat(pin.style.left) || 0,
    top: parseFloat(pin.style.top) || 0
  }));

  const strokes = [...document.querySelectorAll('.user-stroke:not(.draft-shape)')].map(path => getStrokePoints(path));
  const areas = [...document.querySelectorAll('.user-area:not(.draft-shape)')].map(path => getAreaPoints(path));
  return { pins, strokes, areas };
}

function restoreMapState(mapState) {
  eraseMap();

  if (!mapState || !interactiveMap) return;

  (mapState.pins || []).forEach(pinData => {
    const pin = document.createElement('div');
    pin.className = 'marker user-pin';
    pin.style.left = pinData.left + 'px';
    pin.style.top = pinData.top + 'px';
    interactiveMap.appendChild(pin);
  });

  (mapState.strokes || []).forEach(points => {
    if (!Array.isArray(points)) return;

    const path = createStrokeElement();
    if (svg) {
      svg.appendChild(path);
      setStrokePoints(path, points);
    }
  });

  (mapState.areas || []).forEach(points => {
    if (!Array.isArray(points)) return;

    const path = createAreaElement();
    if (svg) {
      svg.appendChild(path);
      setAreaPoints(path, points);
    }
  });
}

function getCurrentAnswerRecord(questionId) {
  if (!currentResponseDraft) return null;
  if (!currentResponseDraft.answers[questionId]) {
    currentResponseDraft.answers[questionId] = {
      annotationText: '',
      singleChoiceId: '',
      multiChoiceIds: [],
      mapState: { pins: [], strokes: [], areas: [] }
    };
  }

  return currentResponseDraft.answers[questionId];
}

function startResponseSession(survey) {
  clearRespondSelections();
  eraseMap();

  currentResponseDraft = {
    id: 'response-' + nextResponseId++,
    surveyId: getResponseSurveyKey(survey),
    surveyTitle: survey.title || 'Untitled Survey',
    shareSlug: survey.shareSlug,
    startedAt: Date.now(),
    submittedAt: null,
    answers: {}
  };
}

function persistCurrentQuestionAnswer() {
  if (!currentResponseDraft) return;

  const survey = getSurveyBySlug(currentRespondSurveySlug);
  if (!survey) return;
  const question = survey.questions[currentRespondQuestionIndex];
  if (!question) return;

  const answerRecord = getCurrentAnswerRecord(question.id);
  const selection = getRespondSelection(question.id);

  answerRecord.annotationText = answerBox.value || '';
  answerRecord.singleChoiceId = selection.single || '';
  answerRecord.multiChoiceIds = [...(selection.multi || [])];
  answerRecord.mapState = getCurrentMapState();
}

function completeResponseSession() {
  const survey = getSurveyBySlug(currentRespondSurveySlug);
  if (!survey || !currentResponseDraft) return;

  currentResponseDraft.submittedAt = Date.now();
  const surveyKey = getResponseSurveyKey(survey);

  if (!Array.isArray(surveyResponses[surveyKey])) {
    surveyResponses[surveyKey] = [];
  }

  surveyResponses[surveyKey].push(JSON.parse(JSON.stringify(currentResponseDraft)));
  saveResponsesToStorage();

  survey.responses = (survey.responses || 0) + 1;
  saveSurveysToStorage();
  renderDashboard();
}

function createStrokeElement() {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.classList.add('user-stroke');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#ef4444');
  path.setAttribute('stroke-width', '5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  return path;
}

function createAreaElement() {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.classList.add('user-area');
  path.setAttribute('fill', 'rgba(59, 130, 246, 0.24)');
  path.setAttribute('stroke', '#2563eb');
  path.setAttribute('stroke-width', '3');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  return path;
}

function setStrokePoints(path, points) {
  path.dataset.points = JSON.stringify(points);

  const pathData = buildStrokePathData(points);
  if (!pathData) {
    path.remove();
    return;
  }

  path.setAttribute('d', pathData);
}

function setAreaPoints(path, points) {
  path.dataset.points = JSON.stringify(points);

  const pathData = buildAreaPathData(points);
  if (!pathData) {
    path.remove();
    return;
  }

  path.setAttribute('d', pathData);
}

function buildStrokePathData(points) {
  const commands = [];
  let segment = [];

  points.forEach(point => {
    if (!point) {
      if (segment.length === 1) {
        commands.push(`M ${segment[0].x} ${segment[0].y} L ${segment[0].x} ${segment[0].y}`);
      } else if (segment.length > 1) {
        commands.push(`M ${segment[0].x} ${segment[0].y}`);
        for (let index = 1; index < segment.length; index += 1) {
          commands.push(`L ${segment[index].x} ${segment[index].y}`);
        }
      }
      segment = [];
      return;
    }

    segment.push(point);
  });

  if (segment.length === 1) {
    commands.push(`M ${segment[0].x} ${segment[0].y} L ${segment[0].x} ${segment[0].y}`);
  } else if (segment.length > 1) {
    commands.push(`M ${segment[0].x} ${segment[0].y}`);
    for (let index = 1; index < segment.length; index += 1) {
      commands.push(`L ${segment[index].x} ${segment[index].y}`);
    }
  }

  return commands.join(' ');
}

function buildAreaPathData(points) {
  if (!Array.isArray(points) || !points.length) {
    return '';
  }

  const filtered = points.filter(Boolean);
  if (!filtered.length) {
    return '';
  }

  if (filtered.length === 1) {
    return `M ${filtered[0].x} ${filtered[0].y} L ${filtered[0].x} ${filtered[0].y}`;
  }

  let pathData = `M ${filtered[0].x} ${filtered[0].y}`;
  for (let index = 1; index < filtered.length; index += 1) {
    pathData += ` L ${filtered[index].x} ${filtered[index].y}`;
  }

  if (filtered.length >= 3) {
    pathData += ' Z';
  }

  return pathData;
}

function getStrokePoints(path) {
  try {
    const points = JSON.parse(path.dataset.points || '[]');
    return Array.isArray(points) ? points : [];
  } catch (error) {
    return [];
  }
}

function getAreaPoints(path) {
  try {
    const points = JSON.parse(path.dataset.points || '[]');
    return Array.isArray(points) ? points : [];
  } catch (error) {
    return [];
  }
}

function normalizeStrokePoints(points) {
  const normalized = [];

  points.forEach(point => {
    if (!point) {
      if (normalized.length && normalized[normalized.length - 1] !== null) {
        normalized.push(null);
      }
      return;
    }

    normalized.push(point);
  });

  while (normalized[0] === null) {
    normalized.shift();
  }

  while (normalized[normalized.length - 1] === null) {
    normalized.pop();
  }

  return normalized;
}

function distanceBetweenPoints(firstPoint, secondPoint) {
  const deltaX = firstPoint.x - secondPoint.x;
  const deltaY = firstPoint.y - secondPoint.y;
  return Math.sqrt((deltaX * deltaX) + (deltaY * deltaY));
}

function distancePointToSegment(point, start, end) {
  const segmentX = end.x - start.x;
  const segmentY = end.y - start.y;
  const segmentLengthSquared = (segmentX * segmentX) + (segmentY * segmentY);

  if (!segmentLengthSquared) {
    return distanceBetweenPoints(point, start);
  }

  const projection = ((point.x - start.x) * segmentX + (point.y - start.y) * segmentY) / segmentLengthSquared;
  const clamped = Math.max(0, Math.min(1, projection));
  const closest = {
    x: start.x + (segmentX * clamped),
    y: start.y + (segmentY * clamped)
  };

  return distanceBetweenPoints(point, closest);
}

function isPointInsidePolygon(point, polygonPoints) {
  if (!Array.isArray(polygonPoints) || polygonPoints.length < 3) {
    return false;
  }

  let inside = false;
  for (let currentIndex = 0, previousIndex = polygonPoints.length - 1; currentIndex < polygonPoints.length; previousIndex = currentIndex, currentIndex += 1) {
    const currentPoint = polygonPoints[currentIndex];
    const previousPoint = polygonPoints[previousIndex];
    const intersects = ((currentPoint.y > point.y) !== (previousPoint.y > point.y))
      && (point.x < ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y) / ((previousPoint.y - currentPoint.y) || 1e-6)) + currentPoint.x);

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}

function cancelMapDraft() {
  drawing = false;
  currentPath = null;
  currentStrokePoints = null;
  currentDraftKind = '';
  currentDraftPoints = [];
  if (currentDraftPath) {
    currentDraftPath.remove();
    currentDraftPath = null;
  }
}

function canFinalizeMapDraft() {
  if (currentDraftKind === 'draw') {
    return currentDraftPoints.length >= 2;
  }

  if (currentDraftKind === 'area') {
    return currentDraftPoints.length >= 3;
  }

  return false;
}

function updateDraftPath() {
  if (!svg || !currentDraftKind) return;

  if (!currentDraftPath) {
    currentDraftPath = currentDraftKind === 'area' ? createAreaElement() : createStrokeElement();
    currentDraftPath.classList.add('draft-shape');
    currentDraftPath.setAttribute('stroke-dasharray', currentDraftKind === 'area' ? '10 6' : '8 6');
    if (currentDraftKind === 'area') {
      currentDraftPath.setAttribute('fill', 'rgba(59, 130, 246, 0.16)');
    }
    svg.appendChild(currentDraftPath);
  }

  if (currentDraftKind === 'area') {
    setAreaPoints(currentDraftPath, currentDraftPoints);
  } else {
    setStrokePoints(currentDraftPath, currentDraftPoints);
  }
}

function addDraftPoint(kind, point) {
  if (currentDraftKind && currentDraftKind !== kind) {
    cancelMapDraft();
  }

  currentDraftKind = kind;
  currentDraftPoints = [...currentDraftPoints, point];
  updateDraftPath();
  renderRespondToolbar();
}

function finalizeMapDraft() {
  if (!svg || !canFinalizeMapDraft()) return false;

  const finalPath = currentDraftKind === 'area' ? createAreaElement() : createStrokeElement();
  svg.appendChild(finalPath);

  if (currentDraftKind === 'area') {
    setAreaPoints(finalPath, currentDraftPoints);
  } else {
    setStrokePoints(finalPath, currentDraftPoints);
  }

  cancelMapDraft();
  renderRespondToolbar();
  persistCurrentQuestionAnswer();
  return true;
}

function removeClosestPin(x, y) {
  const pins = [...document.querySelectorAll('.user-pin')];
  let closestPin = null;
  let closestDistance = Infinity;

  pins.forEach(pin => {
    const pinX = parseFloat(pin.style.left) + 12;
    const pinY = parseFloat(pin.style.top) + 24;
    const distance = distanceBetweenPoints({ x, y }, { x: pinX, y: pinY });

    if (distance < closestDistance) {
      closestDistance = distance;
      closestPin = pin;
    }
  });

  if (closestPin && closestDistance <= ERASE_RADIUS + 8) {
    closestPin.remove();
    return true;
  }

  return false;
}

function eraseStrokesNear(x, y) {
  const strokes = [...document.querySelectorAll('.user-stroke:not(.draft-shape)')];
  let didErase = false;

  strokes.forEach(path => {
    const points = getStrokePoints(path);
    const erasedPoints = normalizeStrokePoints(points.map(point => {
      if (!point) return null;
      return distanceBetweenPoints({ x, y }, point) <= ERASE_RADIUS ? null : point;
    }));

    if (JSON.stringify(points) === JSON.stringify(erasedPoints)) {
      return;
    }

    didErase = true;
    setStrokePoints(path, erasedPoints);
  });

  return didErase;
}

function removeAreasNear(x, y) {
  const point = { x, y };
  const areas = [...document.querySelectorAll('.user-area:not(.draft-shape)')];
  let didErase = false;

  areas.forEach(path => {
    const points = getAreaPoints(path);
    if (!Array.isArray(points) || points.length < 3) {
      return;
    }

    const onEdge = points.some((currentPoint, index) => {
      const nextPoint = points[(index + 1) % points.length];
      return distancePointToSegment(point, currentPoint, nextPoint) <= ERASE_RADIUS;
    });

    if (onEdge || isPointInsidePolygon(point, points)) {
      path.remove();
      didErase = true;
    }
  });

  return didErase;
}

function eraseAtPosition(x, y) {
  const removedPin = removeClosestPin(x, y);
  const removedStroke = eraseStrokesNear(x, y);
  const removedArea = removeAreasNear(x, y);
  return removedPin || removedStroke || removedArea;
}

function initializeMaps() {
  const mapTargets = [
    'builderMapCanvas',
    'questionsMapCanvas',
    'previewMapCanvas',
    'respondMapCanvas',
    'analysisMapCanvas'
  ];

  fetch('token.txt')
    .then(response => response.text())
    .then(token => {
      mapboxgl.accessToken = token.trim();

      mapTargets.forEach(id => {
        const container = document.getElementById(id);
        if (!container) return;

        const instance = new mapboxgl.Map({
          container,
          style: 'mapbox://styles/mapbox/standard',
          center: baseMapView.center,
          zoom: baseMapView.zoom,
          pitch: baseMapView.pitch,
          bearing: baseMapView.bearing,
          attributionControl: false,
          config: { basemap: { lightPreset: 'dawn', show3dObjects: true } }
        });

        if (instance.doubleClickZoom) {
          instance.doubleClickZoom.disable();
        }

        mapInstances.push(instance);
      });

      resizeMaps();
    })
    .catch(error => {
      console.error('Could not initialize Mapbox maps.', error);
      alert('Could not read token.txt');
    });
}
