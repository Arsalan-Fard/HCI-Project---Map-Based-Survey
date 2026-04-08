function ensureSelectedQuestion() {
  if (!draftSurvey.questions.length) {
    selectedQuestionIndex = -1;
    return;
  }

  if (selectedQuestionIndex < 0 || selectedQuestionIndex >= draftSurvey.questions.length) {
    selectedQuestionIndex = 0;
  }
}

function createButton(className, text, onClick, disabled) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  button.disabled = Boolean(disabled);
  button.addEventListener('click', onClick);
  return button;
}

function renderNavDots(container, total, activeIndex, onSelect) {
  container.innerHTML = '';

  for (let index = 0; index < total; index += 1) {
    const dot = createButton('', '', function() {
      onSelect(index);
    });

    if (index === activeIndex) {
      dot.classList.add('on');
    }

    container.appendChild(dot);
  }
}

function getSurveyBySlug(shareSlug) {
  if (draftSurvey.shareSlug === shareSlug) {
    return draftSurvey;
  }

  return surveys.find(survey => survey.shareSlug === shareSlug) || null;
}

function getRespondContext() {
  const survey = getSurveyBySlug(currentRespondSurveySlug);
  const question = survey && survey.questions[currentRespondQuestionIndex];
  const tools = question ? normalizeTools(question.tools, question.type).filter(tool => MAP_TOOLS.includes(tool)) : [];
  return { survey, question, tools };
}

function questionSupportsTool(question, toolId) {
  return normalizeTools(question.tools, question.type).includes(toolId);
}

function questionUsesChoices(question) {
  return questionSupportsTool(question, 'single_choice') || questionSupportsTool(question, 'multi_choice');
}

function ensureQuestionChoices(question) {
  if (!questionUsesChoices(question)) return;
  if (Array.isArray(question.choices) && question.choices.length) return;

  question.choices = [
    createChoice('Option 1'),
    createChoice('Option 2')
  ];
}

function getChoiceMode(question) {
  if (questionSupportsTool(question, 'multi_choice')) return 'multi';
  if (questionSupportsTool(question, 'single_choice')) return 'single';
  return null;
}

function getRespondSelection(questionId) {
  if (!respondSelections[questionId]) {
    respondSelections[questionId] = { single: '', multi: [] };
  }

  return respondSelections[questionId];
}

function getQuestionInstruction(question) {
  const toolInstructions = normalizeTools(question.tools, question.type)
    .map(toolId => getToolDefinition(toolId))
    .filter(Boolean)
    .map(tool => tool.instruction.replace('Respondents can ', '').replace('.', ''));

  if (!toolInstructions.length) {
    return 'Respondents can answer this question on the map.';
  }

  if (toolInstructions.length === 1) {
    return 'Respondents can ' + toolInstructions[0] + '.';
  }

  return 'Respondents can ' + toolInstructions.join(', ') + '.';
}

function getAnswerPlaceholder(question) {
  if (questionSupportsTool(question, 'annotation')) {
    return getToolDefinition('annotation').answerPlaceholder;
  }

  const primaryTool = getToolDefinition(normalizeTools(question.tools, question.type)[0]);
  return primaryTool ? primaryTool.answerPlaceholder : 'Type your answer...';
}

function setCurrentMode(mode) {
  if (currentMode !== mode) {
    cancelMapDraft();
  }

  currentMode = mode;
  renderRespondToolbar();
}

function setDrawInputMode(mode) {
  if (currentDrawInputMode !== mode) {
    cancelMapDraft();
  }

  currentDrawInputMode = mode;
  renderRespondToolbar();
}

function renderQuestionTabs() {
  if (!questionTabs) return;

  ensureSelectedQuestion();
  questionTabs.innerHTML = '';

  draftSurvey.questions.forEach((question, index) => {
    questionTabs.appendChild(createButton(
      'question-tab' + (index === selectedQuestionIndex ? ' active' : ''),
      'Q' + (index + 1),
      function() {
        selectedQuestionIndex = index;
        renderQuestionEditor();
      }
    ));
  });

  questionTabs.appendChild(createButton('question-tab question-tab-add', '+', function() {
    draftSurvey.questions.push(createEmptyQuestion());
    selectedQuestionIndex = draftSurvey.questions.length - 1;
    renderQuestionEditor();
  }));
}

function renderQuestionEditor() {
  renderQuestionTabs();

  const selectedQuestion = draftSurvey.questions[selectedQuestionIndex] || null;
  const hasQuestion = Boolean(selectedQuestion);

  questionEmptyState.textContent = hasQuestion ? '' : 'Click + to add your first question.';
  questionTextInput.disabled = !hasQuestion;
  questionHelperInput.disabled = !hasQuestion;
  questionsNextButton.disabled = draftSurvey.questions.length === 0;
  questionTextInput.value = hasQuestion ? selectedQuestion.text : '';
  questionHelperInput.value = hasQuestion ? selectedQuestion.helper : '';

  renderQuestionToolChoices(selectedQuestion);
  renderQuestionChoicesEditor(selectedQuestion);
  renderPreview();
  renderRespondView();
}

function renderPreview() {
  const surveyTitle = draftSurvey.title.trim() || 'Untitled Survey';
  const surveyDescription = draftSurvey.description.trim() || 'Add a title, description, and questions to preview the survey.';
  const previewIndex = selectedQuestionIndex >= 0 ? selectedQuestionIndex : 0;
  const previewQuestion = draftSurvey.questions[previewIndex] || null;

  previewSurveyTitle.textContent = surveyTitle;
  previewSurveyDescription.textContent = surveyDescription;
  previewShareLink.href = '#respond/' + draftSurvey.shareSlug;
  previewShareLink.textContent = getSurveyShareUrl(draftSurvey);

  if (!previewQuestion) {
    previewQuestionProgress.textContent = 'Question 0 of 0';
    previewQuestionText.textContent = 'No question added yet.';
    previewQuestionHelp.textContent = 'Add a question from the Questions step.';
    previewAnswerBox.placeholder = 'Type your answer...';
    previewAnswerBox.parentElement.classList.add('is-hidden');
    previewChoiceOptions.classList.add('is-hidden');
    previewChoiceOptions.innerHTML = '';
    previewNavDots.innerHTML = '';
    previewPrevButton.disabled = true;
    previewNextButton.disabled = true;
    publishSurveyButton.disabled = true;
    return;
  }

  previewQuestionProgress.textContent = 'Question ' + (previewIndex + 1) + ' of ' + draftSurvey.questions.length;
  previewQuestionText.textContent = previewQuestion.text.trim() || 'Untitled question';
  previewQuestionHelp.textContent = previewQuestion.helper.trim() || getQuestionInstruction(previewQuestion);
  previewAnswerBox.placeholder = getAnswerPlaceholder(previewQuestion);
  previewAnswerBox.parentElement.classList.toggle('is-hidden', !questionSupportsTool(previewQuestion, 'annotation'));
  renderChoiceResponseOptions(previewChoiceOptions, previewQuestion, 'preview');
  previewPrevButton.disabled = previewIndex === 0;
  previewNextButton.disabled = previewIndex === draftSurvey.questions.length - 1;
  publishSurveyButton.disabled = false;

  renderNavDots(previewNavDots, draftSurvey.questions.length, previewIndex, function(index) {
    selectedQuestionIndex = index;
    renderPreview();
  });
}

function movePreviewQuestion(direction) {
  if (!draftSurvey.questions.length) return;

  const nextIndex = selectedQuestionIndex + direction;
  if (nextIndex < 0 || nextIndex >= draftSurvey.questions.length) return;

  selectedQuestionIndex = nextIndex;
  renderPreview();
}

function renderRespondMapControls() {
  if (!respondMapControls) return;

  const context = getRespondContext();
  const shouldShowDrawModes = currentMode === 'draw';
  const shouldShowDraftActions = (currentMode === 'area' || (currentMode === 'draw' && currentDrawInputMode === 'point')) && currentDraftKind;

  respondMapControls.innerHTML = '';

  if (currentRespondFinished || !context.tools.length || (!shouldShowDrawModes && !shouldShowDraftActions)) {
    respondMapControls.classList.add('is-hidden');
    return;
  }

  respondMapControls.classList.remove('is-hidden');

  if (shouldShowDrawModes) {
    const drawModeGroup = document.createElement('div');
    drawModeGroup.className = 'respond-tool-subgroup';

    [
      { id: 'freehand', label: 'Freehand' },
      { id: 'point', label: 'Point by Point' }
    ].forEach(option => {
      drawModeGroup.appendChild(createButton(
        'btn-soft respond-tool-subbtn' + (currentDrawInputMode === option.id ? ' active' : ''),
        option.label,
        function() {
          setDrawInputMode(option.id);
        }
      ));
    });

    respondMapControls.appendChild(drawModeGroup);
  }

  if (shouldShowDraftActions) {
    const draftActions = document.createElement('div');
    draftActions.className = 'respond-tool-subgroup';
    draftActions.appendChild(createButton(
      'btn-soft respond-tool-subbtn',
      currentDraftKind === 'area' ? 'Finish Area' : 'Finish Line',
      function() {
        finalizeMapDraft();
      },
      !canFinalizeMapDraft()
    ));
    draftActions.appendChild(createButton('btn-soft respond-tool-subbtn', 'Cancel', function() {
      cancelMapDraft();
      renderRespondToolbar();
    }));
    respondMapControls.appendChild(draftActions);
  }
}

function renderRespondToolbar() {
  if (!respondToolbarTools) return;

  const context = getRespondContext();
  respondToolbarTools.innerHTML = '';

  if (currentRespondFinished) {
    respondToolbarTools.classList.add('is-hidden');
    renderRespondMapControls();
    return;
  }

  respondToolbarTools.classList.remove('is-hidden');

  if (!context.tools.length) {
    currentMode = '';
    const emptyText = document.createElement('div');
    emptyText.className = 'toolbar-note';
    emptyText.textContent = 'No map tools for this question';
    respondToolbarTools.appendChild(emptyText);
    renderRespondMapControls();
    return;
  }

  if (currentMode !== 'erase' && !context.tools.includes(currentMode)) {
    currentMode = context.tools[0];
  }

  context.tools.forEach(toolId => {
    const tool = getToolDefinition(toolId);
    respondToolbarTools.appendChild(createButton(
      'btn-soft respond-tool-btn' + (currentMode === toolId ? ' active' : ''),
      tool.respondentLabel,
      function() {
        setCurrentMode(toolId);
      }
    ));
  });

  respondToolbarTools.appendChild(createButton(
    'btn-soft respond-tool-btn' + (currentMode === 'erase' ? ' active' : ''),
    'Eraser',
    function() {
      setCurrentMode('erase');
    }
  ));

  renderRespondMapControls();
}

function renderRespondView() {
  if (!respondSurveyTitle) return;

  const survey = getSurveyBySlug(currentRespondSurveySlug);
  if (!survey) {
    respondPageTitle.textContent = 'Survey not found';
    respondSurveyTitle.textContent = 'Survey not found';
    respondQuestionProgress.textContent = 'Question 0 of 0';
    respondQuestionText.textContent = 'This survey link does not match any draft or published survey.';
    respondQuestionHelp.textContent = 'Open the survey from the preview link again.';
    respondAnnotationField.classList.add('is-hidden');
    respondChoiceOptions.classList.add('is-hidden');
    respondChoiceOptions.innerHTML = '';
    respondNavDots.innerHTML = '';
    respondPrevButton.disabled = true;
    respondNextButton.disabled = true;
    renderRespondToolbar();
    return;
  }

  if (!currentResponseDraft || currentResponseDraft.shareSlug !== survey.shareSlug) {
    startResponseSession(survey);
  }

  if (currentRespondQuestionIndex < 0 || currentRespondQuestionIndex >= survey.questions.length) {
    currentRespondQuestionIndex = 0;
  }

  if (currentRespondFinished) {
    respondPageTitle.textContent = survey.title || 'Untitled Survey';
    respondSurveyTitle.textContent = 'Thank you';
    respondQuestionProgress.textContent = 'Response submitted';
    respondQuestionText.textContent = 'Thanks for completing this survey.';
    respondQuestionHelp.textContent = 'Your feedback has been recorded. You can now close this page.';
    respondAnnotationField.classList.add('is-hidden');
    respondChoiceOptions.classList.add('is-hidden');
    respondChoiceOptions.innerHTML = '';
    respondPrevButton.parentElement.classList.add('is-hidden');
    respondNavDots.classList.add('is-hidden');
    renderRespondToolbar();
    return;
  }

  const question = survey.questions[currentRespondQuestionIndex];
  const selection = getRespondSelection(question.id);
  const answerRecord = getCurrentAnswerRecord(question.id);

  selection.single = answerRecord.singleChoiceId || '';
  selection.multi = [...(answerRecord.multiChoiceIds || [])];

  cancelMapDraft();
  respondPageTitle.textContent = survey.title || 'Untitled Survey';
  respondSurveyTitle.textContent = survey.title || 'Untitled Survey';
  respondQuestionProgress.textContent = 'Question ' + (currentRespondQuestionIndex + 1) + ' of ' + survey.questions.length;
  respondQuestionText.textContent = question.text.trim() || 'Untitled question';
  respondQuestionHelp.textContent = question.helper.trim() || getQuestionInstruction(question);
  respondAnnotationField.classList.toggle('is-hidden', !questionSupportsTool(question, 'annotation'));
  answerBox.value = answerRecord.annotationText || '';
  answerBox.placeholder = getAnswerPlaceholder(question);
  restoreMapState(answerRecord.mapState);
  renderChoiceResponseOptions(respondChoiceOptions, question, 'respond');
  respondPrevButton.parentElement.classList.remove('is-hidden');
  respondNavDots.classList.remove('is-hidden');
  respondPrevButton.disabled = currentRespondQuestionIndex === 0;
  respondNextButton.disabled = false;
  respondNextButton.textContent = currentRespondQuestionIndex === survey.questions.length - 1 ? 'Finish' : 'Next >';

  renderNavDots(respondNavDots, survey.questions.length, currentRespondQuestionIndex, function(index) {
    persistCurrentQuestionAnswer();
    currentRespondFinished = false;
    currentRespondQuestionIndex = index;
    renderRespondView();
  });

  renderRespondToolbar();
}

function syncScreenWithHash() {
  if (window.location.hash.startsWith('#respond/')) {
    const nextSlug = window.location.hash.slice('#respond/'.length);
    if (currentRespondSurveySlug !== nextSlug) {
      currentResponseDraft = null;
    }

    currentRespondSurveySlug = nextSlug;
    currentRespondQuestionIndex = 0;
    currentRespondFinished = false;
    renderRespondView();
    showScreen('respond');
  }
}

function moveChoice(question, fromIndex, toIndex) {
  if (fromIndex === toIndex) return;
  if (fromIndex < 0 || toIndex < 0) return;
  if (fromIndex >= question.choices.length || toIndex >= question.choices.length) return;

  const moved = question.choices.splice(fromIndex, 1)[0];
  question.choices.splice(toIndex, 0, moved);
}

function renderQuestionChoicesEditor(question) {
  const usesChoices = Boolean(question) && questionUsesChoices(question);

  questionChoicesField.classList.toggle('is-hidden', !usesChoices);
  questionChoicesEditor.innerHTML = '';
  addChoiceButton.disabled = !usesChoices;

  if (!usesChoices) return;

  ensureQuestionChoices(question);
  let draggedChoiceIndex = -1;

  question.choices.forEach((choice, index) => {
    const row = document.createElement('div');
    row.className = 'choice-editor-row';
    row.addEventListener('dragover', function(event) {
      if (draggedChoiceIndex < 0 || draggedChoiceIndex === index) return;
      event.preventDefault();
      row.classList.add('is-drag-over');
    });
    row.addEventListener('dragleave', function() {
      row.classList.remove('is-drag-over');
    });
    row.addEventListener('drop', function(event) {
      event.preventDefault();
      row.classList.remove('is-drag-over');
      if (draggedChoiceIndex < 0 || draggedChoiceIndex === index) return;
      moveChoice(question, draggedChoiceIndex, index);
      renderQuestionEditor();
    });

    const dragHandle = document.createElement('div');
    dragHandle.className = 'choice-drag-handle';
    dragHandle.textContent = '::';
    dragHandle.draggable = true;
    dragHandle.title = 'Drag to reorder';
    dragHandle.addEventListener('dragstart', function(event) {
      draggedChoiceIndex = index;
      row.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(index));
    });
    dragHandle.addEventListener('dragend', function() {
      draggedChoiceIndex = -1;
      questionChoicesEditor.querySelectorAll('.choice-editor-row').forEach(item => {
        item.classList.remove('is-drag-over');
        item.classList.remove('is-dragging');
      });
    });

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'choice-editor-input';
    input.placeholder = 'Option ' + (index + 1);
    input.value = choice.text || '';
    input.addEventListener('input', function() {
      choice.text = input.value;
      renderPreview();
      renderRespondView();
    });

    row.appendChild(dragHandle);
    row.appendChild(input);
    row.appendChild(createButton(
      'btn-soft choice-remove-btn',
      'Remove',
      function() {
        question.choices.splice(index, 1);
        renderQuestionEditor();
      },
      question.choices.length === 1
    ));
    questionChoicesEditor.appendChild(row);
  });
}

function renderChoiceResponseOptions(container, question, mode) {
  const choiceMode = getChoiceMode(question);
  container.innerHTML = '';
  container.classList.toggle('is-hidden', !choiceMode);

  if (!choiceMode) return;

  ensureQuestionChoices(question);
  const selection = getRespondSelection(question.id);

  question.choices.forEach((choice, index) => {
    const optionRow = document.createElement('label');
    const input = document.createElement('input');
    const optionText = document.createElement('span');

    optionRow.className = 'choice-response-row';
    input.type = choiceMode === 'multi' ? 'checkbox' : 'radio';
    input.name = mode === 'respond' ? ('respond-choice-' + question.id) : ('preview-choice-' + question.id);
    input.value = choice.id;
    input.checked = choiceMode === 'multi'
      ? selection.multi.includes(choice.id)
      : selection.single === choice.id;

    if (mode !== 'respond') {
      input.disabled = true;
    } else {
      input.addEventListener('change', function() {
        if (choiceMode === 'multi') {
          selection.multi = input.checked
            ? [...new Set([...selection.multi, choice.id])]
            : selection.multi.filter(value => value !== choice.id);
        } else {
          selection.single = input.checked ? choice.id : '';
        }

        persistCurrentQuestionAnswer();
      });
    }

    optionText.textContent = choice.text || ('Option ' + (index + 1));
    optionRow.appendChild(input);
    optionRow.appendChild(optionText);
    container.appendChild(optionRow);
  });
}

function renderQuestionToolChoices(question) {
  if (!questionToolChoices) return;

  questionToolChoices.innerHTML = '';

  TOOL_OPTIONS.forEach(option => {
    const button = createButton('tool-choice-button', option.editorLabel, function() {
      if (!question) return;

      let nextTools = questionSupportsTool(question, option.id)
        ? question.tools.filter(tool => tool !== option.id)
        : [...question.tools, option.id];

      if (option.id === 'single_choice' && !questionSupportsTool(question, option.id)) {
        nextTools = nextTools.filter(tool => tool !== 'multi_choice');
      }

      if (option.id === 'multi_choice' && !questionSupportsTool(question, option.id)) {
        nextTools = nextTools.filter(tool => tool !== 'single_choice');
      }

      question.tools = nextTools.length ? nextTools : [option.id];
      ensureQuestionChoices(question);
      renderQuestionEditor();
    }, !question);

    if (question && questionSupportsTool(question, option.id)) {
      button.classList.add('active');
    }

    questionToolChoices.appendChild(button);
  });
}
