function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatStatus(status) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function getBadgeClass(status) {
  if (status === 'active') return 'active-badge';
  if (status === 'closed') return 'closed-badge';
  return 'draft-badge';
}

function getQuestionToolLabels(question) {
  return normalizeTools(question.tools, question.type)
    .map(toolId => getToolDefinition(toolId))
    .filter(Boolean)
    .map(tool => tool.summaryLabel);
}

function summarizeSurvey(survey) {
  const questionTypes = [...new Set(survey.questions.flatMap(question => getQuestionToolLabels(question)))];

  if (!questionTypes.length) {
    return survey.description.trim() || 'No questions yet';
  }

  const shortList = questionTypes.slice(0, 2).join(' + ');
  return questionTypes.length > 2 ? shortList + ' +' : shortList;
}

function getSortedSurveys() {
  const sorted = [...surveys];
  const sortMode = dashboardSort ? dashboardSort.value : 'Sort';

  if (sortMode === 'Newest') {
    sorted.sort((a, b) => b.createdAt - a.createdAt);
  } else if (sortMode === 'Most Responses') {
    sorted.sort((a, b) => b.responses - a.responses);
  } else if (sortMode === 'Status') {
    const order = { active: 0, draft: 1, closed: 2 };
    sorted.sort((a, b) => order[a.status] - order[b.status] || a.title.localeCompare(b.title));
  }

  return sorted;
}

function getStoredResponsesForSurvey(survey) {
  if (!survey) return [];
  const surveyKey = getResponseSurveyKey(survey);
  const stored = surveyResponses[surveyKey];
  return Array.isArray(stored) ? stored : [];
}

function countAnsweredResponses(responses, questionId) {
  return responses.filter(response => {
    const answer = response && response.answers ? response.answers[questionId] : null;
    if (!answer) return false;

    const hasAnnotation = Boolean((answer.annotationText || '').trim());
    const hasSingle = Boolean(answer.singleChoiceId);
    const hasMulti = Array.isArray(answer.multiChoiceIds) && answer.multiChoiceIds.length > 0;
    const mapState = answer.mapState || {};
    const hasPins = Array.isArray(mapState.pins) && mapState.pins.length > 0;
    const hasStrokes = Array.isArray(mapState.strokes) && mapState.strokes.some(points => Array.isArray(points) && points.length > 0);
    const hasAreas = Array.isArray(mapState.areas) && mapState.areas.some(points => Array.isArray(points) && points.length >= 3);

    return hasAnnotation || hasSingle || hasMulti || hasPins || hasStrokes || hasAreas;
  }).length;
}

function clearAnalysisMapOverlay() {
  if (analysisPinsLayer) {
    analysisPinsLayer.innerHTML = '';
  }

  if (analysisDrawLayer) {
    analysisDrawLayer.innerHTML = '';
  }
}

function getAnswerForQuestion(response, questionId) {
  if (!response || !response.answers) return null;
  return response.answers[questionId] || null;
}

function collectQuestionAggregates(question, responses) {
  const mapPins = [];
  const mapStrokes = [];
  const mapAreas = [];

  responses.forEach(response => {
    const answer = getAnswerForQuestion(response, question.id);
    if (!answer) return;

    const mapState = answer.mapState || {};
    const pins = Array.isArray(mapState.pins) ? mapState.pins : [];
    const strokes = Array.isArray(mapState.strokes)
      ? mapState.strokes.filter(points => Array.isArray(points) && points.length > 0)
      : [];
    const areas = Array.isArray(mapState.areas)
      ? mapState.areas.filter(points => Array.isArray(points) && points.length >= 3)
      : [];
    mapPins.push(...pins);
    mapStrokes.push(...strokes);
    mapAreas.push(...areas);
  });

  return {
    mapPins,
    mapStrokes,
    mapAreas
  };
}

function renderAnalysisMapAggregate(aggregate) {
  clearAnalysisMapOverlay();

  if (!analysisPinsLayer || !analysisDrawLayer || !aggregate) {
    return;
  }

  aggregate.mapAreas.forEach(points => {
    const pathData = buildAreaPathData(points);
    if (!pathData) return;

    const path = createAreaElement();
    path.setAttribute('d', pathData);
    analysisDrawLayer.appendChild(path);
  });

  aggregate.mapStrokes.forEach(points => {
    const pathData = buildStrokePathData(points);
    if (!pathData) return;

    const path = createStrokeElement();
    path.setAttribute('d', pathData);
    analysisDrawLayer.appendChild(path);
  });

  aggregate.mapPins.forEach(pinData => {
    const pin = document.createElement('div');
    pin.className = 'marker';
    pin.style.left = (parseFloat(pinData.left) || 0) + 'px';
    pin.style.top = (parseFloat(pinData.top) || 0) + 'px';
    analysisPinsLayer.appendChild(pin);
  });
}

function renderAnalysisView() {
  if (!analysisSurveyTitle || !analysisSurveySubtitle || !analysisResponsesCollected || !analysisQuestionList) return;

  const survey = surveys.find(item => item.id === currentAnalysisSurveyId) || surveys[0] || null;

  if (!survey) {
    currentAnalysisSurveyId = null;
    currentAnalysisQuestionId = null;
    analysisSurveyTitle.textContent = 'Survey Results';
    analysisSurveySubtitle.textContent = 'No survey available.';
    analysisResponsesCollected.textContent = '0';
    analysisQuestionList.innerHTML = '<div class="survey-empty-state">No survey selected.</div>';
    clearAnalysisMapOverlay();
    return;
  }

  currentAnalysisSurveyId = survey.id;
  const responses = getStoredResponsesForSurvey(survey);

  if (!survey.questions.length) {
    currentAnalysisQuestionId = null;
  } else if (!survey.questions.some(question => question.id === currentAnalysisQuestionId)) {
    currentAnalysisQuestionId = survey.questions[0].id;
  }

  analysisSurveyTitle.textContent = survey.title || 'Untitled Survey';
  analysisSurveySubtitle.textContent = survey.description || 'Select a question from this survey.';
  analysisResponsesCollected.textContent = String(responses.length);

  if (!survey.questions.length) {
    analysisQuestionList.innerHTML = '<div class="survey-empty-state">This survey has no questions yet.</div>';
    clearAnalysisMapOverlay();
    return;
  }

  analysisQuestionList.innerHTML = survey.questions.map((question, index) => {
    const isActive = question.id === currentAnalysisQuestionId;
    const typeLabel = getQuestionToolLabels(question).join(' + ') || 'Question';
    const answeredCount = countAnsweredResponses(responses, question.id);
    return `
      <button class="question-item analysis-question-btn${isActive ? ' active' : ''}" type="button" data-question-id="${escapeHtml(question.id)}">
        <strong>Q${index + 1}: ${escapeHtml(question.text || 'Untitled question')}</strong>
        <div class="section-sub" style="margin: 6px 0 0;">Type: ${escapeHtml(typeLabel)} - ${answeredCount} responses</div>
      </button>
    `;
  }).join('');

  const selectedQuestionIndex = survey.questions.findIndex(question => question.id === currentAnalysisQuestionId);
  const selectedQuestion = selectedQuestionIndex >= 0 ? survey.questions[selectedQuestionIndex] : null;
  const aggregate = selectedQuestion ? collectQuestionAggregates(selectedQuestion, responses) : null;
  renderAnalysisMapAggregate(aggregate);
}

function openAnalysisSurvey(surveyId) {
  currentAnalysisSurveyId = surveyId;
  currentAnalysisQuestionId = null;
  renderAnalysisView();
  showScreen('analysis');
}

function renderDashboard() {
  if (!surveyList) return;

  const sortedSurveys = getSortedSurveys();

  if (!sortedSurveys.length) {
    surveyList.innerHTML = '<div class="survey-empty-state">No surveys yet. Create one from the dashboard.</div>';
    return;
  }

  surveyList.innerHTML = sortedSurveys.map(survey => {
    const status = escapeHtml(survey.status);
    const title = escapeHtml(survey.title || 'Untitled Survey');
    const summary = escapeHtml(summarizeSurvey(survey));
    const badgeClass = getBadgeClass(survey.status);
    const primaryButtons = survey.status === 'closed'
      ? '<button class="link-btn" type="button" data-action="results">Results</button>'
      : [
          survey.status === 'active' ? '<button class="link-btn" type="button" data-action="results">Results</button>' : '',
          '<button class="link-btn" type="button" data-action="edit">Edit</button>'
        ].join('');
    const actionButtons = `
      <div class="survey-action-buttons">${primaryButtons}</div>
      <button class="survey-delete-btn" type="button" data-action="delete" aria-label="Delete survey">x</button>
    `;

    return `
      <div class="survey-row" data-status="${status}" data-survey-id="${escapeHtml(survey.id)}">
        <div>
          <strong>${title}</strong>
          <div class="section-sub" style="margin: 4px 0 0;">${summary}</div>
        </div>
        <div><span class="badge ${badgeClass}">${formatStatus(survey.status)}</span></div>
        <div><strong>${survey.responses}</strong> <span style="color:#6b7280;">responses</span></div>
        <div class="survey-actions">${actionButtons}</div>
      </div>
    `;
  }).join('');

  updateDashboardRows();
}

function renderBuilder() {
  builderSurveyTitle.value = draftSurvey.title;
  builderSurveyDescription.value = draftSurvey.description;
  builderBaseLayer.value = draftSurvey.baseLayer;
  builderLocation.value = draftSurvey.location;
}
