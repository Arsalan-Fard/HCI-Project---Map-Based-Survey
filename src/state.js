let currentMode = 'pin';
let currentDrawInputMode = 'freehand';
let drawing = false;
let erasing = false;
let currentPath = null;
let currentStrokePoints = null;
let currentDraftKind = '';
let currentDraftPoints = [];
let currentDraftPath = null;
let editingSurveyId = null;
let selectedQuestionIndex = -1;
let currentRespondQuestionIndex = 0;
let currentRespondSurveySlug = null;
let currentRespondFinished = false;
let currentResponseDraft = null;
let currentAnalysisSurveyId = null;
let currentAnalysisQuestionId = null;
let nextSurveyId = 1;
let nextQuestionId = 1;
let nextChoiceId = 1;
let nextResponseId = 1;

const mapInstances = [];
const navButtons = [...document.querySelectorAll('[data-nav-screen]')];
const workflowSteps = [...document.querySelectorAll('.step[data-step-screen]')];
const dashboardFilters = [...document.querySelectorAll('.dashboard-filter[data-filter]')];
const dashboardSearchInput = document.querySelector('.dashboard-search');
const dashboardSort = document.querySelector('.dashboard-sort');
const appShell = document.querySelector('.app');
const topbar = document.getElementById('topbar');
const exportResponsesButton = document.getElementById('exportResponsesButton');
const analysisSurveyTitle = document.getElementById('analysisSurveyTitle');
const analysisSurveySubtitle = document.getElementById('analysisSurveySubtitle');
const analysisResponsesCollected = document.getElementById('analysisResponsesCollected');
const analysisQuestionList = document.getElementById('analysisQuestionList');
const analysisPinsLayer = document.getElementById('analysisPinsLayer');
const analysisDrawLayer = document.getElementById('analysisDrawLayer');
const surveyList = document.getElementById('surveyList');
const newSurveyButton = document.getElementById('newSurveyButton');
const builderSurveyTitle = document.getElementById('builderSurveyTitle');
const builderSurveyDescription = document.getElementById('builderSurveyDescription');
const builderBaseLayer = document.getElementById('builderBaseLayer');
const builderLocation = document.getElementById('builderLocation');
const builderNextButton = document.getElementById('builderNextButton');
const questionTabs = document.getElementById('questionTabs');
const questionEmptyState = document.getElementById('questionEmptyState');
const questionToolChoices = document.getElementById('questionToolChoices');
const questionTextInput = document.getElementById('questionTextInput');
const questionHelperInput = document.getElementById('questionHelperInput');
const questionChoicesField = document.getElementById('questionChoicesField');
const questionChoicesEditor = document.getElementById('questionChoicesEditor');
const addChoiceButton = document.getElementById('addChoiceButton');
const questionsNextButton = document.getElementById('questionsNextButton');
const previewSurveyTitle = document.getElementById('previewSurveyTitle');
const previewSurveyDescription = document.getElementById('previewSurveyDescription');
const previewQuestionProgress = document.getElementById('previewQuestionProgress');
const previewQuestionText = document.getElementById('previewQuestionText');
const previewQuestionHelp = document.getElementById('previewQuestionHelp');
const previewAnswerBox = document.getElementById('previewAnswerBox');
const previewNavDots = document.getElementById('previewNavDots');
const previewPrevButton = document.getElementById('previewPrevButton');
const previewNextButton = document.getElementById('previewNextButton');
const previewShareLink = document.getElementById('previewShareLink');
const previewChoiceOptions = document.getElementById('previewChoiceOptions');
const publishSurveyButton = document.getElementById('publishSurveyButton');
const publishModal = document.getElementById('publishModal');
const publishModalLink = document.getElementById('publishModalLink');
const publishCopyButton = document.getElementById('publishCopyButton');
const publishFinishButton = document.getElementById('publishFinishButton');
const respondToolbarTools = document.getElementById('respondToolbarTools');
const respondPageTitle = document.getElementById('respondPageTitle');
const respondSurveyTitle = document.getElementById('respondSurveyTitle');
const respondQuestionProgress = document.getElementById('respondQuestionProgress');
const respondQuestionText = document.getElementById('respondQuestionText');
const respondQuestionHelp = document.getElementById('respondQuestionHelp');
const respondChoiceOptions = document.getElementById('respondChoiceOptions');
const respondAnnotationField = document.getElementById('respondAnnotationField');
const answerBox = document.getElementById('answerBox');
const respondPrevButton = document.getElementById('respondPrevButton');
const respondNextButton = document.getElementById('respondNextButton');
const respondNavDots = document.getElementById('respondNavDots');
const interactiveMap = document.getElementById('interactiveMap');
const respondMapControls = document.getElementById('respondMapControls');
const svg = document.getElementById('drawLayer');
const SURVEY_DATA_URL = 'surveys.json';
const SURVEY_STORAGE_KEY = 'map-survey-surveys';
const RESPONSE_STORAGE_KEY = 'map-survey-responses';

let activeDashboardFilter = 'all';

const baseMapView = {
  center: [2.2086, 48.7111],
  zoom: 15.4,
  pitch: 45,
  bearing: -15
};

const ERASE_RADIUS = 18;

const TOOL_OPTIONS = [
  { id: 'draw', editorLabel: 'Draw', respondentLabel: 'Draw', summaryLabel: 'Draw', instruction: 'Respondents can draw directly on the map.', answerPlaceholder: 'Describe the path or route...' },
  { id: 'pin', editorLabel: 'Pin', respondentLabel: 'Pin', summaryLabel: 'Pin', instruction: 'Respondents can place a pin on the map.', answerPlaceholder: 'Explain why you placed the pin there...' },
  { id: 'area', editorLabel: 'Area', respondentLabel: 'Area', summaryLabel: 'Area', instruction: 'Respondents can highlight an area on the map.', answerPlaceholder: 'Explain why this area matters...' },
  { id: 'annotation', editorLabel: 'Annotation', respondentLabel: 'Annotation', summaryLabel: 'Text', instruction: 'Respondents can leave a short written note.', answerPlaceholder: 'Type your answer...' },
  { id: 'single_choice', editorLabel: 'Single Choice', respondentLabel: 'Single Choice', summaryLabel: 'Single Choice', instruction: 'Respondents can select one option.', answerPlaceholder: 'Select one option.' },
  { id: 'multi_choice', editorLabel: 'Multi Choice', respondentLabel: 'Multi Choice', summaryLabel: 'Multi Choice', instruction: 'Respondents can select multiple options.', answerPlaceholder: 'Select one or more options.' }
];

const MAP_TOOLS = ['draw', 'pin', 'area'];

const respondSelections = {};

let surveys = [];
let surveyResponses = {};

function createEmptySurvey() {
  return {
    id: null,
    shareSlug: generateShareSlug(),
    title: '',
    description: '',
    baseLayer: 'Street Map',
    location: '',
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

function cloneQuestion(question) {
  return {
    id: question.id,
    tools: [...question.tools],
    choices: (question.choices || []).map(choice => ({ id: choice.id, text: choice.text })),
    text: question.text,
    helper: question.helper
  };
}

function cloneSurvey(survey) {
  return {
    id: survey.id,
    shareSlug: survey.shareSlug,
    title: survey.title,
    description: survey.description,
    baseLayer: survey.baseLayer,
    location: survey.location,
    status: survey.status,
    responses: survey.responses,
    createdAt: survey.createdAt,
    questions: survey.questions.map(cloneQuestion)
  };
}

function generateShareSlug() {
  return Math.random().toString(36).slice(2, 10);
}

function mapLegacyTypeToTools(type) {
  if (type === 'Mark with Pin') return ['pin'];
  if (type === 'Select an Area') return ['area'];
  if (type === 'Annotation') return ['annotation'];
  return ['draw'];
}

function normalizeChoices(choices) {
  if (!Array.isArray(choices)) return [];

  return choices.map((choice, index) => {
    if (typeof choice === 'string') {
      return {
        id: 'choice-' + nextChoiceId++,
        text: choice
      };
    }

    return {
      id: choice && choice.id ? choice.id : 'choice-' + nextChoiceId++,
      text: choice && typeof choice.text === 'string' ? choice.text : ('Option ' + (index + 1))
    };
  });
}

function normalizeTools(tools, legacyType) {
  const sourceTools = Array.isArray(tools) && tools.length ? tools : mapLegacyTypeToTools(legacyType);
  const normalized = sourceTools.filter(tool => TOOL_OPTIONS.some(option => option.id === tool));
  return normalized.length ? [...new Set(normalized)] : ['draw'];
}

function getToolDefinition(toolId) {
  return TOOL_OPTIONS.find(option => option.id === toolId);
}

function extractNumericSuffix(value, prefix) {
  if (typeof value !== 'string' || !value.startsWith(prefix)) {
    return 0;
  }

  const suffix = Number.parseInt(value.slice(prefix.length), 10);
  return Number.isFinite(suffix) ? suffix : 0;
}

function initializeIdCounters() {
  let maxSurveyId = 0;
  let maxQuestionId = 0;
  let maxChoiceId = 0;

  surveys.forEach(survey => {
    maxSurveyId = Math.max(maxSurveyId, extractNumericSuffix(survey.id, 'survey-'));
    survey.questions.forEach(question => {
      maxQuestionId = Math.max(maxQuestionId, extractNumericSuffix(question.id, 'question-'));
      (question.choices || []).forEach(choice => {
        maxChoiceId = Math.max(maxChoiceId, extractNumericSuffix(choice.id, 'choice-'));
      });
    });
  });

  nextSurveyId = maxSurveyId + 1;
  nextQuestionId = maxQuestionId + 1;
  nextChoiceId = maxChoiceId + 1;
}

function normalizeQuestion(question) {
  return {
    id: question.id || 'question-' + nextQuestionId++,
    tools: normalizeTools(question.tools, question.type),
    choices: normalizeChoices(question.choices),
    text: question.text || '',
    helper: question.helper || ''
  };
}

function normalizeSurvey(survey) {
  return {
    id: survey.id || 'survey-' + nextSurveyId++,
    shareSlug: survey.shareSlug || generateShareSlug(),
    title: survey.title || '',
    description: survey.description || '',
    baseLayer: survey.baseLayer || 'Street Map',
    location: survey.location || '',
    status: survey.status || 'draft',
    responses: Number.isFinite(survey.responses) ? survey.responses : 0,
    createdAt: Number.isFinite(survey.createdAt) ? survey.createdAt : Date.now(),
    questions: Array.isArray(survey.questions) ? survey.questions.map(normalizeQuestion) : []
  };
}

let draftSurvey = createEmptySurvey();
