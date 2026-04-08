function startNewSurvey() {
  editingSurveyId = null;
  draftSurvey = createEmptySurvey();
  selectedQuestionIndex = -1;
  renderBuilder();
  renderQuestionEditor();
  renderPreview();
  showScreen('builder');
}

function editSurvey(surveyId) {
  const survey = surveys.find(entry => entry.id === surveyId);
  if (!survey) return;

  editingSurveyId = surveyId;
  draftSurvey = cloneSurvey(survey);
  selectedQuestionIndex = draftSurvey.questions.length ? 0 : -1;
  renderBuilder();
  renderQuestionEditor();
  renderPreview();
  showScreen('builder');
}

function deleteSurvey(surveyId) {
  const survey = surveys.find(entry => entry.id === surveyId);
  if (!survey) return;

  const shouldDelete = confirm('Delete "' + (survey.title || 'Untitled Survey') + '"?');
  if (!shouldDelete) return;

  surveys = surveys.filter(entry => entry.id !== surveyId);
  saveSurveysToStorage();

  if (editingSurveyId === surveyId) {
    editingSurveyId = null;
    draftSurvey = createEmptySurvey();
    selectedQuestionIndex = -1;
    renderBuilder();
    renderQuestionEditor();
    renderPreview();
  }

  renderDashboard();
}

function publishSurvey() {
  if (!draftSurvey.questions.length) {
    alert('Add at least one question before publishing the survey.');
    showScreen('questions');
    return;
  }

  const normalizedSurvey = {
    id: editingSurveyId || 'survey-' + nextSurveyId++,
    shareSlug: draftSurvey.shareSlug || generateShareSlug(),
    title: draftSurvey.title.trim() || 'Untitled Survey',
    description: draftSurvey.description.trim() || 'No description provided.',
    baseLayer: draftSurvey.baseLayer,
    location: draftSurvey.location.trim(),
    status: 'active',
    responses: editingSurveyId
      ? (surveys.find(entry => entry.id === editingSurveyId) || draftSurvey).responses
      : 0,
    createdAt: editingSurveyId
      ? (surveys.find(entry => entry.id === editingSurveyId) || draftSurvey).createdAt
      : Date.now(),
    questions: draftSurvey.questions.map((question, index) => ({
      id: question.id,
      tools: normalizeTools(question.tools, question.type),
      choices: (question.choices || []).map((choice, choiceIndex) => ({
        id: choice.id || ('choice-' + nextChoiceId++),
        text: (choice.text || '').trim() || ('Option ' + (choiceIndex + 1))
      })),
      text: question.text.trim() || 'Question ' + (index + 1),
      helper: question.helper.trim()
    }))
  };

  const existingIndex = surveys.findIndex(entry => entry.id === normalizedSurvey.id);

  if (existingIndex >= 0) {
    surveys[existingIndex] = normalizedSurvey;
  } else {
    surveys.unshift(normalizedSurvey);
  }

  saveSurveysToStorage();

  editingSurveyId = normalizedSurvey.id;
  draftSurvey = cloneSurvey(normalizedSurvey);
  selectedQuestionIndex = draftSurvey.questions.length ? 0 : -1;
  renderDashboard();
  renderBuilder();
  renderQuestionEditor();
  renderPreview();
  openPublishModal(normalizedSurvey);
}
