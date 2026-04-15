// Global state
let surveys = [];
let surveyResponses = {};
let draftSurvey = null;
let editingSurveyId = null;
let selectedQuestionIndex = -1;
let nextSurveyId = 1;
let nextQuestionId = 1;
let nextChoiceId = 1;

const SURVEY_STORAGE_KEY = 'map-survey-surveys';
const RESPONSE_STORAGE_KEY = 'map-survey-responses';
const SURVEY_DATA_URL = 'surveys.json';

const baseMapView = {
  center: [2.2086, 48.7111],
  zoom: 15
};

function createEmptySurvey() {
  return {
    id: null,
    title: '',
    description: '',
    status: 'draft',
    responses: 0,
    createdAt: Date.now(),
    questions: []
  };
}

function createEmptyQuestion() {
  return {
    id: 'question-' + nextQuestionId++,
    tools: ['draw'],
    choices: [],
    text: '',
    helper: ''
  };
}

function createChoice(defaultText) {
  return {
    id: 'choice-' + nextChoiceId++,
    text: defaultText || ''
  };
}

function initializeIdCounters() {
  let maxSurveyId = 0;
  let maxQuestionId = 0;
  let maxChoiceId = 0;

  surveys.forEach(survey => {
    const sNum = parseInt((survey.id || '').replace('survey-', ''), 10);
    if (!isNaN(sNum)) maxSurveyId = Math.max(maxSurveyId, sNum);

    (survey.questions || []).forEach(q => {
      const qNum = parseInt((q.id || '').replace('question-', ''), 10);
      if (!isNaN(qNum)) maxQuestionId = Math.max(maxQuestionId, qNum);

      (q.choices || []).forEach(c => {
        const cNum = parseInt((c.id || '').replace('choice-', ''), 10);
        if (!isNaN(cNum)) maxChoiceId = Math.max(maxChoiceId, cNum);
      });
    });
  });

  nextSurveyId = maxSurveyId + 1;
  nextQuestionId = maxQuestionId + 1;
  nextChoiceId = maxChoiceId + 1;
}
