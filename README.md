# Map Survey

<img width="1270" height="848" alt="image" src="https://github.com/user-attachments/assets/e730a5d5-b6fc-4625-b806-57da792eaa34" />

Map Survey is a browser-based prototype for creating and testing map-centered surveys. Survey creators can define questions, choose how respondents interact with the map, preview the survey flow, publish a shareable link, collect responses in the browser, and export saved response data.

The project is implemented as a static front-end app with no backend. Survey definitions are seeded from `surveys.json`, while edits and collected responses are stored in `localStorage`.

## What It Does

- Create surveys from a dashboard
- Add map-based and text-based questions
- Support multiple response tools per question:
  - draw on the map
  - drop pins
  - outline areas
  - write annotations
  - answer single-choice questions
  - answer multi-choice questions
- Preview the respondent experience before publishing
- Open published surveys through a hash-based share link
- Save responses locally in the browser
- Review a lightweight analysis view with per-question response counts
- Export collected responses as JSON files in a ZIP archive

## Current Scope

This repository is a front-end prototype. A few interface elements are visual only at the moment:

- signup does not create real accounts
- base map layer and location fields are stored with the survey, but are not yet applied to the map
- some builder and analysis controls are UI placeholders rather than full features

## Tech Stack

- HTML
- Tailwind CSS via CDN
- Vanilla JavaScript split across `src/`
- Mapbox GL JS for map rendering
- JSZip for response export
- Browser `localStorage` for persistence

## Project Structure

```text
.
|-- index.html           # Main single-page interface
|-- styles.css           # Additional layout and interaction styles
|-- surveys.json         # Seed survey data loaded on startup
|-- token.txt            # Mapbox access token (gitignored)
`-- src/
    |-- state.js         # Global state, constants, normalization helpers
    |-- storage-nav.js   # Persistence, navigation, export helpers
    |-- map.js           # Map setup and drawing / erase behavior
    |-- dashboard-ui.js  # Dashboard and analysis rendering
    |-- survey-ui.js     # Question editor, preview, and respondent UI
    |-- actions.js       # Survey create/edit/delete/publish actions
    `-- events-init.js   # Event listeners and app bootstrapping
```

## Getting Started

### 1. Add a Mapbox token

Create a `token.txt` file in the project root and place your Mapbox public access token in it as plain text.

`token.txt` is already ignored by Git through `.gitignore`.

### 2. Serve the project locally

Because the app loads `surveys.json` and `token.txt` with `fetch(...)`, open it through a local HTTP server rather than double-clicking `index.html`.

Example with Python:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## How to Use

### Create a survey

1. Open the dashboard.
2. Click `+ New Survey`.
3. Enter the survey title, description, base layer, and location.
4. Move to the `Questions` step.

### Add questions

1. Click `+` to create a question.
2. Select one or more response tools.
3. Enter the question text and helper note.
4. If you choose single-choice or multi-choice, add and reorder answer options.

### Preview and publish

1. Move to `Preview`.
2. Step through the questions to review the respondent flow.
3. Click `Publish Survey`.
4. Copy the generated `#respond/<slug>` link.

### Respond to a survey

1. Open a published share link.
2. Answer each question using the enabled tools.
3. Finish the survey to store the response in the browser.

### Review and export responses

1. Open `Results` from the dashboard.
2. Select a question in the analysis panel to inspect response counts.
3. Click `Export` to download saved responses as a ZIP of JSON files.

## Data and Persistence

- Seed surveys are loaded from `surveys.json`.
- Once surveys are edited or published, browser storage takes precedence over the seed file.
- Responses are stored locally under browser `localStorage`.
- Clearing browser storage resets saved surveys and responses for that browser.

## Notes for Development

- Share links use the URL hash format `#respond/<survey-slug>`.
- If the app is opened directly from the filesystem, it falls back to a placeholder base URL for display purposes, but local serving is still the expected workflow.
- The codebase is organized by UI responsibility instead of using a framework or bundler.

## Future Improvements

- Backend persistence and authentication
- Real survey/user management
- Applied map styles and geocoded location search
- Richer analysis and visualization of spatial responses
- Multi-user sharing beyond local browser storage
