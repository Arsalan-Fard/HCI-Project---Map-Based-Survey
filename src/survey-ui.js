const TOOL_OPTIONS = [
  { id: 'draw', label: 'Draw on Map' },
  { id: 'pin', label: 'Place Pin' },
  { id: 'single_choice', label: 'Single Choice' },
  { id: 'multi_choice', label: 'Multi Choice' }
];

function renderBuilder() {
  const heading = document.getElementById('builderHeading');
  const titleInput = document.getElementById('builderTitle');
  const descInput = document.getElementById('builderDesc');

  if (heading) heading.textContent = editingSurveyId ? 'Edit Survey' : 'New Survey';
  if (titleInput) titleInput.value = draftSurvey ? draftSurvey.title : '';
  if (descInput) descInput.value = draftSurvey ? draftSurvey.description : '';

  renderQuestionList();
}

function renderQuestionList() {
  const container = document.getElementById('questionList');
  if (!container || !draftSurvey) return;

  if (!draftSurvey.questions.length) {
    container.innerHTML = '<p style="color:#888; font-size:13px;">No questions yet. Click &ldquo;+ Add Question&rdquo;.</p>';
    return;
  }

  container.innerHTML = '';
  draftSurvey.questions.forEach((q, i) => {
    const block = document.createElement('div');
    block.className = 'question-block';

    const header = document.createElement('div');
    header.className = 'question-block-header';
    header.innerHTML = `<span>Q${i + 1}</span>`;

    const removeBtn = document.createElement('button');
    removeBtn.textContent = 'Remove';
    removeBtn.style.color = '#c00';
    removeBtn.addEventListener('click', function() {
      draftSurvey.questions.splice(i, 1);
      renderQuestionList();
    });
    header.appendChild(removeBtn);
    block.appendChild(header);

    // Question text
    const textField = document.createElement('div');
    textField.className = 'field';
    textField.innerHTML = '<label>Question Text</label>';
    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.placeholder = 'e.g. Where do you feel unsafe?';
    textInput.value = q.text;
    textInput.addEventListener('input', function() { q.text = textInput.value; });
    textField.appendChild(textInput);
    block.appendChild(textField);

    // Tool selector
    const toolField = document.createElement('div');
    toolField.className = 'field';
    toolField.innerHTML = '<label>Response Type</label>';
    const toolRow = document.createElement('div');
    toolRow.className = 'tool-options';
    TOOL_OPTIONS.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'tool-btn' + (q.tools.includes(opt.id) ? ' active' : '');
      btn.textContent = opt.label;
      btn.type = 'button';
      btn.addEventListener('click', function() {
        if (opt.id === 'single_choice') {
          q.tools = ['single_choice'];
          ensureChoices(q);
        } else if (opt.id === 'multi_choice') {
          q.tools = ['multi_choice'];
          ensureChoices(q);
        } else {
          q.tools = [opt.id];
          q.choices = [];
        }
        renderQuestionList();
      });
      toolRow.appendChild(btn);
    });
    toolField.appendChild(toolRow);
    block.appendChild(toolField);

    // Choices editor (shown only for choice types)
    const usesChoices = q.tools.includes('single_choice') || q.tools.includes('multi_choice');
    if (usesChoices) {
      ensureChoices(q);
      const choiceField = document.createElement('div');
      choiceField.className = 'field';
      choiceField.innerHTML = '<label>Choices</label>';
      const choiceList = document.createElement('div');
      choiceList.className = 'choice-list';

      q.choices.forEach((choice, ci) => {
        const row = document.createElement('div');
        row.className = 'choice-row';
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.placeholder = 'Option ' + (ci + 1);
        inp.value = choice.text;
        inp.addEventListener('input', function() { choice.text = inp.value; });
        const delBtn = document.createElement('button');
        delBtn.textContent = 'x';
        delBtn.type = 'button';
        delBtn.disabled = q.choices.length <= 1;
        delBtn.addEventListener('click', function() {
          q.choices.splice(ci, 1);
          renderQuestionList();
        });
        row.appendChild(inp);
        row.appendChild(delBtn);
        choiceList.appendChild(row);
      });

      const addChoiceBtn = document.createElement('button');
      addChoiceBtn.type = 'button';
      addChoiceBtn.textContent = '+ Add Option';
      addChoiceBtn.style.marginTop = '6px';
      addChoiceBtn.addEventListener('click', function() {
        q.choices.push(createChoice('Option ' + (q.choices.length + 1)));
        renderQuestionList();
      });

      choiceField.appendChild(choiceList);
      choiceField.appendChild(addChoiceBtn);
      block.appendChild(choiceField);
    }

    container.appendChild(block);
  });
}

function ensureChoices(question) {
  if (!question.choices || !question.choices.length) {
    question.choices = [createChoice('Option 1'), createChoice('Option 2')];
  }
}

// Results screen
let currentResultsSurveyId = null;

function openResults(surveyId) {
  currentResultsSurveyId = surveyId;
  showScreen('results');
}

function renderResults() {
  const survey = surveys.find(s => s.id === currentResultsSurveyId);
  const titleEl = document.getElementById('resultsSurveyTitle');
  const summaryEl = document.getElementById('resultsSummary');
  const qList = document.getElementById('resultsQuestionList');

  if (!survey) {
    if (titleEl) titleEl.textContent = 'Survey not found';
    if (summaryEl) summaryEl.textContent = '';
    if (qList) qList.innerHTML = '';
    return;
  }

  if (titleEl) titleEl.textContent = survey.title || 'Untitled Survey';

  const responses = (surveyResponses[survey.id] || []);
  if (summaryEl) summaryEl.textContent = responses.length + ' response(s) collected';

  if (!qList) return;

  if (!survey.questions.length) {
    qList.innerHTML = '<p style="color:#888;">This survey has no questions.</p>';
    return;
  }

  qList.innerHTML = survey.questions.map((q, i) => {
    const answers = responses.map(r => {
      const a = r.answers && r.answers[q.id];
      if (!a) return null;
      if (a.annotationText) return escapeHtml(a.annotationText);
      if (a.singleChoiceId) {
        const choice = (q.choices || []).find(c => c.id === a.singleChoiceId);
        return choice ? escapeHtml(choice.text) : '(choice)';
      }
      if (a.multiChoiceIds && a.multiChoiceIds.length) {
        return a.multiChoiceIds.map(cid => {
          const c = (q.choices || []).find(ch => ch.id === cid);
          return c ? escapeHtml(c.text) : cid;
        }).join(', ');
      }
      if (a.mapState && (
        (a.mapState.pins && a.mapState.pins.length) ||
        (a.mapState.strokes && a.mapState.strokes.length)
      )) {
        return '[map annotation]';
      }
      return null;
    }).filter(Boolean);

    const answersHtml = answers.length
      ? answers.map(a => `<div class="result-answer">${a}</div>`).join('')
      : '<div class="result-answer" style="color:#aaa;">No answers yet</div>';

    return `
      <div class="result-question">
        <h4>Q${i + 1}: ${escapeHtml(q.text || 'Untitled question')}</h4>
        ${answersHtml}
      </div>
    `;
  }).join('');
}
