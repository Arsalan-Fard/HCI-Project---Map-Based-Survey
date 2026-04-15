function renderDashboard() {
  const list = document.getElementById('surveyList');
  if (!list) return;

  if (!surveys.length) {
    list.innerHTML = '<div class="empty-state">No surveys yet. Click &ldquo;+ New Survey&rdquo; to get started.</div>';
    return;
  }

  list.innerHTML = surveys.map(survey => {
    const title = escapeHtml(survey.title || 'Untitled Survey');
    const status = survey.status || 'draft';
    const badge = `<span class="badge badge-${status}">${status}</span>`;
    return `
      <div class="survey-row" data-survey-id="${escapeHtml(survey.id)}">
        <div class="survey-row-info">
          ${badge}<strong>${title}</strong>
          <br><span>${survey.responses} response(s) &mdash; ${survey.questions.length} question(s)</span>
        </div>
        <div class="survey-row-actions">
          <button data-action="edit">Edit</button>
          <button data-action="results">Results</button>
          <button data-action="delete" style="color:#c00;">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
