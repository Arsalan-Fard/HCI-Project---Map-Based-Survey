function saveSurveysToStorage() {
  try {
    localStorage.setItem(SURVEY_STORAGE_KEY, JSON.stringify(surveys));
  } catch (error) {
    console.warn('Could not persist surveys to localStorage.', error);
  }
}

function saveResponsesToStorage() {
  try {
    localStorage.setItem(RESPONSE_STORAGE_KEY, JSON.stringify(surveyResponses));
  } catch (error) {
    console.warn('Could not persist responses to localStorage.', error);
  }
}

function initializeResponseCounter() {
  let maxResponseId = 0;

  Object.values(surveyResponses).forEach(responseList => {
    if (!Array.isArray(responseList)) return;
    responseList.forEach(response => {
      maxResponseId = Math.max(maxResponseId, extractNumericSuffix(response.id, 'response-'));
    });
  });

  nextResponseId = maxResponseId + 1;
}

function loadResponses() {
  surveyResponses = {};

  try {
    const raw = localStorage.getItem(RESPONSE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    surveyResponses = parsed && typeof parsed === 'object' ? parsed : {};
  } catch (error) {
    console.warn('Could not read saved responses from localStorage.', error);
  }

  initializeResponseCounter();
}

async function loadSurveys() {
  let seededSurveys = [];

  try {
    const response = await fetch(SURVEY_DATA_URL);
    if (!response.ok) {
      throw new Error('Could not load ' + SURVEY_DATA_URL);
    }

    const payload = await response.json();
    const surveyItems = Array.isArray(payload) ? payload : payload.surveys;
    seededSurveys = Array.isArray(surveyItems) ? surveyItems : [];
  } catch (error) {
    console.warn('Could not load seeded surveys from JSON.', error);
  }

  let storedSurveys = null;

  try {
    const raw = localStorage.getItem(SURVEY_STORAGE_KEY);
    storedSurveys = raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn('Could not read saved surveys from localStorage.', error);
  }

  const sourceSurveys = Array.isArray(storedSurveys) ? storedSurveys : seededSurveys;
  surveys = sourceSurveys.map(normalizeSurvey);
  initializeIdCounters();
}

function resizeMaps() {
  mapInstances.forEach(instance => instance.resize());
}

function updateNavState(activeScreen) {
  navButtons.forEach(button => {
    button.classList.toggle('active', button.dataset.navScreen === activeScreen);
  });
}

function updateDashboardRows() {
  const searchQuery = dashboardSearchInput ? dashboardSearchInput.value.trim().toLowerCase() : '';
  const surveyRows = [...document.querySelectorAll('.survey-row[data-status]')];

  surveyRows.forEach(row => {
    const matchesFilter = activeDashboardFilter === 'all' || row.dataset.status === activeDashboardFilter;
    const matchesSearch = !searchQuery || row.textContent.toLowerCase().includes(searchQuery);
    row.classList.toggle('is-hidden', !(matchesFilter && matchesSearch));
  });
}

function applyDashboardFilter(filter) {
  activeDashboardFilter = filter;

  dashboardFilters.forEach(button => {
    button.classList.toggle('active', button.dataset.filter === filter);
  });

  updateDashboardRows();
}

function showScreen(id) {
  const screens = document.querySelectorAll('.screen');
  screens.forEach(screen => screen.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  topbar.classList.toggle('is-hidden', id === 'respond');
  const isWorkflowScreen = id === 'builder' || id === 'questions' || id === 'preview' || id === 'respond';
  appShell.classList.toggle('wide-workflow', isWorkflowScreen);
  updateNavState(id);

  if (id === 'questions') {
    renderQuestionEditor();
  }

  if (id === 'preview') {
    renderPreview();
  }

  if (id === 'respond') {
    renderRespondView();
  }

  if (id === 'analysis') {
    renderAnalysisView();
  }

  requestAnimationFrame(resizeMaps);
}

function getShareBaseUrl() {
  if (window.location.protocol === 'file:') {
    return 'https://mapsurvey.local/app';
  }

  return window.location.origin + window.location.pathname;
}

function getSurveyShareUrl(survey) {
  return getShareBaseUrl() + '#respond/' + survey.shareSlug;
}

function openPublishModal(survey) {
  const shareUrl = getSurveyShareUrl(survey);
  publishModalLink.href = '#respond/' + survey.shareSlug;
  publishModalLink.textContent = shareUrl;
  publishCopyButton.textContent = 'Copy Link';
  publishModal.classList.remove('is-hidden');
}

function closePublishModal() {
  publishModal.classList.add('is-hidden');
}

async function copyPublishedLink() {
  const shareUrl = publishModalLink.textContent;

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareUrl);
    } else {
      const tempInput = document.createElement('textarea');
      tempInput.value = shareUrl;
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      tempInput.remove();
    }

    publishCopyButton.textContent = 'Copied';
  } catch (error) {
    publishCopyButton.textContent = 'Copy failed';
  }
}

function sanitizeFileName(value) {
  return String(value || '')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportResponsesZip() {
  const exportEntries = Object.entries(surveyResponses)
    .filter(([surveyKey, responses]) => {
      if (!Array.isArray(responses) || !responses.length) return false;
      if (!currentAnalysisSurveyId) return true;
      const currentSurvey = surveys.find(item => item.id === currentAnalysisSurveyId);
      return currentSurvey ? surveyKey === getResponseSurveyKey(currentSurvey) : true;
    });

  if (!exportEntries.length) {
    alert('No responses available to export yet.');
    return;
  }

  if (typeof window.JSZip === 'undefined') {
    const fallbackPayload = Object.fromEntries(exportEntries);
    const fallbackBlob = new Blob([JSON.stringify(fallbackPayload, null, 2)], { type: 'application/json' });
    downloadBlob(fallbackBlob, 'survey-responses.json');
    return;
  }

  const zip = new window.JSZip();

  exportEntries.forEach(([surveyKey, responses]) => {
    const survey = surveys.find(item => getResponseSurveyKey(item) === surveyKey);
    const folderName = sanitizeFileName((survey ? survey.title : 'survey') + '-' + surveyKey);
    const folder = zip.folder(folderName);

    responses.forEach((response, index) => {
      const fileName = sanitizeFileName((response.id || ('response-' + (index + 1))) + '.json');
      folder.file(fileName, JSON.stringify(response, null, 2));
    });
  });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  downloadBlob(zipBlob, 'survey-responses-' + timestamp + '.zip');
}
