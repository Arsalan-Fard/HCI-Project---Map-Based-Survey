function startNewSurvey() {
  editingSurveyId = null;
  draftSurvey = createEmptySurvey();
  showScreen('builder');
}

function editSurvey(surveyId) {
  const survey = surveys.find(s => s.id === surveyId);
  if (!survey) return;
  editingSurveyId = surveyId;
  // Deep copy so edits don't affect saved data until Save is clicked
  draftSurvey = JSON.parse(JSON.stringify(survey));
  showScreen('builder');
}

function deleteSurvey(surveyId) {
  const survey = surveys.find(s => s.id === surveyId);
  if (!survey) return;
  if (!confirm('Delete "' + (survey.title || 'Untitled Survey') + '"?')) return;
  surveys = surveys.filter(s => s.id !== surveyId);
  delete surveyResponses[surveyId];
  saveSurveys();
  saveResponses();
  renderDashboard();
}

function saveSurvey() {
  if (!draftSurvey) return;
  if (!draftSurvey.questions.length) {
    alert('Please add at least one question before saving.');
    return;
  }

  const title = document.getElementById('builderTitle').value.trim();
  const desc = document.getElementById('builderDesc').value.trim();
  draftSurvey.title = title || 'Untitled Survey';
  draftSurvey.description = desc;
  draftSurvey.status = 'active';

  if (editingSurveyId) {
    const idx = surveys.findIndex(s => s.id === editingSurveyId);
    if (idx >= 0) {
      draftSurvey.id = editingSurveyId;
      surveys[idx] = draftSurvey;
    }
  } else {
    draftSurvey.id = 'survey-' + nextSurveyId++;
    surveys.unshift(draftSurvey);
  }

  saveSurveys();
  editingSurveyId = null;
  draftSurvey = null;
  showScreen('dashboard');
}
