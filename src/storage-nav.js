function saveSurveys() {
  localStorage.setItem(SURVEY_STORAGE_KEY, JSON.stringify(surveys));
}

function saveResponses() {
  localStorage.setItem(RESPONSE_STORAGE_KEY, JSON.stringify(surveyResponses));
}

function loadResponses() {
  try {
    const raw = localStorage.getItem(RESPONSE_STORAGE_KEY);
    surveyResponses = raw ? JSON.parse(raw) : {};
  } catch (e) {
    surveyResponses = {};
  }
}

async function loadSurveys() {
  let seeded = [];
  try {
    const res = await fetch(SURVEY_DATA_URL);
    const data = await res.json();
    seeded = Array.isArray(data) ? data : (data.surveys || []);
  } catch (e) { /* no seed file */ }

  try {
    const raw = localStorage.getItem(SURVEY_STORAGE_KEY);
    const stored = raw ? JSON.parse(raw) : null;
    surveys = Array.isArray(stored) ? stored : seeded;
  } catch (e) {
    surveys = seeded;
  }

  // Normalize any missing fields
  surveys = surveys.map(s => ({
    id: s.id || ('survey-' + nextSurveyId++),
    title: s.title || '',
    description: s.description || '',
    status: s.status || 'draft',
    responses: s.responses || 0,
    createdAt: s.createdAt || Date.now(),
    questions: (s.questions || []).map(q => ({
      id: q.id || ('question-' + nextQuestionId++),
      tools: q.tools || ['draw'],
      choices: q.choices || [],
      text: q.text || '',
      helper: q.helper || ''
    }))
  }));

  initializeIdCounters();
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');

  if (id === 'dashboard') renderDashboard();
  if (id === 'builder') renderBuilder();
  if (id === 'results') renderResults();

  // Maps need a resize after becoming visible
  requestAnimationFrame(resizeMaps);
}
