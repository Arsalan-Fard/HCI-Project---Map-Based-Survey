function wireMapToolbar(pinBtnId, drawBtnId, clearBtnId, containerId) {
  const pinBtn  = document.getElementById(pinBtnId);
  const drawBtn = document.getElementById(drawBtnId);
  const clearBtn = document.getElementById(clearBtnId);

  if (pinBtn) pinBtn.addEventListener('click', function() {
    setDrawMode(containerId, false);
    pinBtn.classList.add('active');
    if (drawBtn) drawBtn.classList.remove('active');
  });

  if (drawBtn) drawBtn.addEventListener('click', function() {
    setDrawMode(containerId, true);
    drawBtn.classList.add('active');
    if (pinBtn) pinBtn.classList.remove('active');
  });

  if (clearBtn) clearBtn.addEventListener('click', function() {
    clearMap(containerId);
  });
}

async function initializeApp() {
  await loadSurveys();
  loadResponses();
  renderDashboard();

  initializeMaps();
  attachMapEvents('builderMapContainer');
  attachMapEvents('builderMapContainer2');
  attachMapEvents('builderMapContainer3');

  wireMapToolbar('mapPinBtn',  'mapDrawBtn',  'mapClearBtn',  'builderMapContainer');
  wireMapToolbar('mapPinBtn2', 'mapDrawBtn2', 'mapClearBtn2', 'builderMapContainer2');
  wireMapToolbar('mapPinBtn3', 'mapDrawBtn3', 'mapClearBtn3', 'builderMapContainer3');

  // New survey button
  document.getElementById('newSurveyButton').addEventListener('click', startNewSurvey);

  // Add question
  document.getElementById('addQuestionButton').addEventListener('click', function() {
    if (!draftSurvey) return;
    draftSurvey.questions.push(createEmptyQuestion());
    renderQuestionList();
  });

  // Save survey
  document.getElementById('saveSurveyButton').addEventListener('click', saveSurvey);

  // Survey list delegation (dashboard)
  document.getElementById('surveyList').addEventListener('click', function(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const row = btn.closest('[data-survey-id]');
    if (!row) return;
    const surveyId = row.dataset.surveyId;
    if (btn.dataset.action === 'edit')    editSurvey(surveyId);
    if (btn.dataset.action === 'delete')  deleteSurvey(surveyId);
    if (btn.dataset.action === 'results') openResults(surveyId);
  });

  // Expose showScreen globally for inline onclick in topbar / cancel buttons
  window.showScreen = showScreen;
}

initializeApp();
