if (interactiveMap) {
  interactiveMap.addEventListener('click', function(event) {
    const rect = interactiveMap.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (currentMode === 'erase') {
      eraseAtPosition(x, y);
      persistCurrentQuestionAnswer();
      return;
    }

    if (currentMode === 'draw' && currentDrawInputMode === 'point') {
      event.preventDefault();
      addDraftPoint('draw', { x, y });
      return;
    }

    if (currentMode === 'area') {
      event.preventDefault();
      addDraftPoint('area', { x, y });
      return;
    }

    if (currentMode !== 'pin') return;
    if (event.target.closest('.user-pin')) return;

    const pin = document.createElement('div');
    pin.className = 'marker user-pin';
    pin.style.left = (x - 12) + 'px';
    pin.style.top = (y - 24) + 'px';
    interactiveMap.appendChild(pin);
    persistCurrentQuestionAnswer();
  });

  interactiveMap.addEventListener('mousedown', function(event) {
    const rect = interactiveMap.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (currentMode === 'area' || (currentMode === 'draw' && currentDrawInputMode === 'point')) {
      event.preventDefault();
      return;
    }

    if (currentMode === 'erase') {
      event.preventDefault();
      erasing = true;
      eraseAtPosition(x, y);
      return;
    }

    if (currentMode !== 'draw' || currentDrawInputMode !== 'freehand') return;
    event.preventDefault();
    drawing = true;
    currentStrokePoints = [{ x, y }];

    currentPath = createStrokeElement();
    currentPath.setAttribute('d', `M ${x} ${y}`);
    if (svg) {
      svg.appendChild(currentPath);
    }
    setStrokePoints(currentPath, currentStrokePoints);
  });

  interactiveMap.addEventListener('mousemove', function(event) {
    const rect = interactiveMap.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (erasing && currentMode === 'erase') {
      eraseAtPosition(x, y);
      return;
    }

    if (!drawing || currentMode !== 'draw' || currentDrawInputMode !== 'freehand' || !currentPath || !currentStrokePoints) return;

    const previousPoint = currentStrokePoints[currentStrokePoints.length - 1];
    if (previousPoint && distanceBetweenPoints(previousPoint, { x, y }) < 4) {
      return;
    }

    currentStrokePoints.push({ x, y });
    setStrokePoints(currentPath, currentStrokePoints);
  });

  interactiveMap.addEventListener('dblclick', function(event) {
    if ((currentMode !== 'area' && !(currentMode === 'draw' && currentDrawInputMode === 'point')) || !currentDraftKind) {
      return;
    }

    event.preventDefault();
    finalizeMapDraft();
  });
}

window.addEventListener('resize', resizeMaps);
window.addEventListener('hashchange', syncScreenWithHash);
window.addEventListener('mouseup', function() {
  const didInteract = drawing || erasing;
  drawing = false;
  erasing = false;
  currentPath = null;
  currentStrokePoints = null;
  if (didInteract) {
    persistCurrentQuestionAnswer();
  }
});

dashboardFilters.forEach(button => {
  button.addEventListener('click', function(event) {
    event.preventDefault();
    applyDashboardFilter(button.dataset.filter);
  });
});

workflowSteps.forEach(step => {
  step.addEventListener('click', function() {
    showScreen(step.dataset.stepScreen);
  });

  step.addEventListener('keydown', function(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    showScreen(step.dataset.stepScreen);
  });
});

if (dashboardSearchInput) {
  dashboardSearchInput.addEventListener('input', updateDashboardRows);
}

if (dashboardSort) {
  dashboardSort.addEventListener('change', renderDashboard);
}

if (surveyList) {
  surveyList.addEventListener('click', function(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const row = button.closest('.survey-row[data-survey-id]');
    if (!row) return;

    const surveyId = row.dataset.surveyId;
    if (button.dataset.action === 'edit') {
      editSurvey(surveyId);
      return;
    }

    if (button.dataset.action === 'delete') {
      deleteSurvey(surveyId);
      return;
    }

    if (button.dataset.action === 'results') {
      openAnalysisSurvey(surveyId);
    }
  });
}

if (analysisQuestionList) {
  analysisQuestionList.addEventListener('click', function(event) {
    const button = event.target.closest('button[data-question-id]');
    if (!button) return;
    currentAnalysisQuestionId = button.dataset.questionId;
    renderAnalysisView();
  });
}

if (newSurveyButton) {
  newSurveyButton.addEventListener('click', startNewSurvey);
}

if (builderSurveyTitle) {
  builderSurveyTitle.addEventListener('input', function() {
    draftSurvey.title = builderSurveyTitle.value;
    renderPreview();
  });
}

if (builderSurveyDescription) {
  builderSurveyDescription.addEventListener('input', function() {
    draftSurvey.description = builderSurveyDescription.value;
    renderPreview();
  });
}

if (builderBaseLayer) {
  builderBaseLayer.addEventListener('change', function() {
    draftSurvey.baseLayer = builderBaseLayer.value;
  });
}

if (builderLocation) {
  builderLocation.addEventListener('input', function() {
    draftSurvey.location = builderLocation.value;
  });
}

if (builderNextButton) {
  builderNextButton.addEventListener('click', function() {
    showScreen('questions');
  });
}

if (questionTextInput) {
  questionTextInput.addEventListener('input', function() {
    const selectedQuestion = draftSurvey.questions[selectedQuestionIndex];
    if (!selectedQuestion) return;
    selectedQuestion.text = questionTextInput.value;
    renderPreview();
  });
}

if (questionHelperInput) {
  questionHelperInput.addEventListener('input', function() {
    const selectedQuestion = draftSurvey.questions[selectedQuestionIndex];
    if (!selectedQuestion) return;
    selectedQuestion.helper = questionHelperInput.value;
    renderPreview();
  });
}

if (answerBox) {
  answerBox.addEventListener('input', function() {
    persistCurrentQuestionAnswer();
  });
}

if (addChoiceButton) {
  addChoiceButton.addEventListener('click', function() {
    const selectedQuestion = draftSurvey.questions[selectedQuestionIndex];
    if (!selectedQuestion || !questionUsesChoices(selectedQuestion)) return;

    const nextLabel = 'Option ' + ((selectedQuestion.choices || []).length + 1);
    selectedQuestion.choices = [...(selectedQuestion.choices || []), createChoice(nextLabel)];
    renderQuestionEditor();
  });
}

if (questionsNextButton) {
  questionsNextButton.addEventListener('click', function() {
    if (!draftSurvey.questions.length) {
      alert('Use + to add at least one question.');
      return;
    }

    renderPreview();
    showScreen('preview');
  });
}

if (publishSurveyButton) {
  publishSurveyButton.addEventListener('click', publishSurvey);
}

if (publishCopyButton) {
  publishCopyButton.addEventListener('click', function() {
    copyPublishedLink();
  });
}

if (publishFinishButton) {
  publishFinishButton.addEventListener('click', function() {
    closePublishModal();
    showScreen('dashboard');
  });
}

if (exportResponsesButton) {
  exportResponsesButton.addEventListener('click', function() {
    exportResponsesZip();
  });
}

if (previewPrevButton) {
  previewPrevButton.addEventListener('click', function() {
    movePreviewQuestion(-1);
  });
}

if (previewNextButton) {
  previewNextButton.addEventListener('click', function() {
    movePreviewQuestion(1);
  });
}

if (respondPrevButton) {
  respondPrevButton.addEventListener('click', function() {
    const survey = getSurveyBySlug(currentRespondSurveySlug);
    if (!survey || currentRespondQuestionIndex === 0) return;
    persistCurrentQuestionAnswer();
    currentRespondFinished = false;
    currentRespondQuestionIndex -= 1;
    renderRespondView();
  });
}

if (respondNextButton) {
  respondNextButton.addEventListener('click', function() {
    const survey = getSurveyBySlug(currentRespondSurveySlug);
    if (!survey) return;
    persistCurrentQuestionAnswer();

    if (currentRespondQuestionIndex >= survey.questions.length - 1) {
      completeResponseSession();
      currentRespondFinished = true;
      renderRespondView();
      return;
    }

    currentRespondFinished = false;
    currentRespondQuestionIndex += 1;
    renderRespondView();
  });
}

async function initializeApp() {
  updateNavState('dashboard');
  await loadSurveys();
  loadResponses();
  currentAnalysisSurveyId = surveys[0] ? surveys[0].id : null;
  renderDashboard();
  renderBuilder();
  renderQuestionEditor();
  renderPreview();
  renderRespondView();
  renderAnalysisView();
  applyDashboardFilter('all');
  initializeMaps();
  syncScreenWithHash();
}

window.showScreen = showScreen;
initializeApp();
