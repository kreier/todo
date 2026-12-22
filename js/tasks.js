/**
 * Tasks, Projects, People & Notes Module
 * Handles active tasks, email inbox tracker, layered project tracking
 * (Project -> optional Stages / Branches / Versions -> Tasks),
 * People directory with linked message history, and historical notes.
 */

class TasksManager {
  constructor() {
    this.currentFilter = 'all'; // 'all', 'active', 'done'
    this.notesSearch = '';
  }

  getDefaultData() {
    const today = '2026-12-22';
    return {
      version: '2.0',
      last_sync: new Date().toISOString(),
      email_inbox: {
        waiting_count: 0,
        urgent_count: 0,
        last_reviewed: today,
        notes: ''
      },
      people: [
        {
          id: 'person-birgit',
          name: 'Birgit',
          notes: '',
          history: []
        },
        {
          id: 'person-herfried',
          name: 'Herfried',
          notes: '',
          history: []
        }
      ],
      projects: [
        {
          id: 'proj-timeline',
          name: 'kreier/timeline',
          repo: 'kreier/timeline',
          url: 'https://github.com/kreier/timeline',
          stage_label: 'Version',
          needs_update: false,
          last_update: '2026-12-11',
          notes: 'v6.12 finished (33 GitHub releases). Planning v7.01 language-specific local version.',
          status: 'active',
          tasks: [],
          stages: [
            {
              id: 'stg-timeline-7-01',
              name: '7.01 — Language-specific local version',
              kind: 'version',
              status: 'active',
              tasks: [
                {
                  id: 'tl-701-1',
                  title: 'Design and build language-specific local version',
                  done: false,
                  created_at: today
                }
              ]
            },
            {
              id: 'stg-timeline-6-12',
              name: '6.12 — Released history (v0.1 – v6.12)',
              kind: 'version',
              status: 'done',
              finished_at: '2026-12-11',
              collapsed: true,
              tasks: [
                { id: 'tl-r-v6.12', title: 'v6.12 Dictionary Audit & Quality Fixes (All 56 Languages) plus Multi-Provider Translation Coverage', done: true, created_at: '2026-12-11' },
                { id: 'tl-r-v6.11', title: 'v6.11 Improved translation service and interface, updated googletrans-curl', done: true, created_at: '2026-11-01' },
                { id: 'tl-r-v6.08', title: 'v6.08 Simplified translation support', done: true, created_at: '2026-08-26' },
                { id: 'tl-r-v6.06', title: 'v6.06 Include "Peace and Security"', done: true, created_at: '2026-06-30' },
                { id: 'tl-r-v6.05', title: 'v6.05 License change, add two contemporary pictures, bug fixes', done: true, created_at: '2026-05-30' },
                { id: 'tl-r-v6.02', title: 'v6.02 Updated backbone for translations', done: true, created_at: '2026-02-12' },
                { id: 'tl-r-v6.01', title: 'v6.01 Update backbone for easier translation, include Abel and Cain', done: true, created_at: '2026-01-16' },
                { id: 'tl-r-v0.1', title: 'v0.1 A digital timeline as html files in August 2006', done: true, created_at: '2025-11-18' },
                { id: 'tl-r-v5.11', title: "v5.11 Vandals, Franks, Seljuks, Black Death, Hundred Years' War and more", done: true, created_at: '2025-11-09' },
                { id: 'tl-r-v5.10', title: 'v5.10 Auto-generation of QR codes', done: true, created_at: '2025-10-06' },
                { id: 'tl-r-v5.9', title: "v5.9 Extend Terah's family to Noah, more related nations, Vietnamese Dynasties", done: true, created_at: '2025-09-24' },
                { id: 'tl-r-v5.3', title: 'v5.3 New Daniel 2 images, reorganize Ghenghis Khan', done: true, created_at: '2025-03-28' },
                { id: 'tl-r-v5.2', title: 'v5.2 Time around last days reorganized, faded times for Daniels prophecies', done: true, created_at: '2025-02-05' },
                { id: 'tl-r-v5.1', title: 'v5.1 Include 430 years time period', done: true, created_at: '2025-01-01' },
                { id: 'tl-r-v4.9', title: "v4.9 Abraham's family extended, relation to 6 nations included", done: true, created_at: '2024-11-29' },
                { id: 'tl-r-v4.7', title: 'v4.7 Switch to fpdf2, support for font shape engine harfbuzz', done: true, created_at: '2024-07-25' },
                { id: 'tl-r-v4.6', title: 'v4.6 Extension for Empires in Umayyad, Teotihuacan, Mongol, Inca and more; extended font support', done: true, created_at: '2024-05-30' },
                { id: 'tl-r-v4.5', title: 'v4.5 Included Great Tribulation', done: true, created_at: '2024-04-13' },
                { id: 'tl-r-v4.4', title: 'v4.4 Inclusion of more pictures, new repository for PDFs', done: true, created_at: '2024-03-29' },
                { id: 'tl-r-v4.3', title: 'v4.3 More space for events, Central point for latest version of pdf', done: true, created_at: '2024-03-16' },
                { id: 'tl-r-v4.2', title: "v4.2 Image from Daniel 2 and Terah's family included", done: true, created_at: '2024-03-08' },
                { id: 'tl-r-v4.1', title: 'v4.1 Refinements in Japanese and Iloko, added Sinhalese', done: true, created_at: '2024-02-27' },
                { id: 'tl-r-v4.0', title: 'v4.0 Extended language and script support', done: true, created_at: '2024-01-30' },
                { id: 'tl-r-v3.6', title: 'v3.6 Refined details', done: true, created_at: '2024-01-04' },
                { id: 'tl-r-v3.5', title: 'v3.5 Expansion and Translation to Vietnamese', done: true, created_at: '2023-11-29' },
                { id: 'tl-r-v3.4', title: 'v3.4 Foundation for translations, first translation to German', done: true, created_at: '2023-11-06' },
                { id: 'tl-r-v3.3', title: 'v3.3 First century and 6 ancient people', done: true, created_at: '2023-11-04' },
                { id: 'tl-r-v3.2', title: 'v3.2 Text elements and Colors separated from key events and persons.', done: true, created_at: '2023-10-24' },
                { id: 'tl-r-v3.1', title: 'v3.1 Timebase changed, font size adjusted for nicer overview', done: true, created_at: '2023-10-23' },
                { id: 'tl-r-v3.0', title: 'v3.0 One page created with Python', done: true, created_at: '2023-10-22' },
                { id: 'tl-r-v2.0', title: 'v2.0 One vector graphics file with more precision', done: true, created_at: '2023-10-20' },
                { id: 'tl-r-v1.1', title: 'v1.1 Translation to English', done: true, created_at: '2023-10-18' },
                { id: 'tl-r-v1.0', title: 'v1.0 OpenOffice document', done: true, created_at: '2023-10-17' }
              ]
            }
          ]
        }
      ],
      active_tasks: [
        {
          id: 't-birgit',
          title: 'Write Birgit',
          priority: 'medium',
          category: 'People',
          person_id: 'person-birgit',
          status: 'todo',
          due_date: today,
          created_at: today
        },
        {
          id: 't-herfried',
          title: 'Write Herfried',
          priority: 'medium',
          category: 'People',
          person_id: 'person-herfried',
          status: 'todo',
          due_date: today,
          created_at: today
        }
      ],
      historical_notes: [
        {
          id: 'note-20180307',
          date: '2018-03-07',
          title: 'Origin of To-Do Tracking',
          content: 'First tracked to-do entries started on 2018-03-07.',
          tags: ['origin', 'milestone']
        }
      ]
    };
  }

  ensureCollections(data) {
    if (!data) return null;
    if (!Array.isArray(data.projects)) data.projects = [];
    if (!Array.isArray(data.active_tasks)) data.active_tasks = [];
    if (!Array.isArray(data.people)) data.people = [];
    if (!Array.isArray(data.historical_notes)) data.historical_notes = [];
    if (!data.email_inbox) {
      data.email_inbox = {
        waiting_count: 0,
        urgent_count: 0,
        last_reviewed: new Date().toISOString().split('T')[0],
        notes: ''
      };
    }
    return data;
  }

  renderAll() {
    this.ensureCollections(window.App?.getPrivateData());
    this.renderEmailInboxWidget();
    this.renderProjectsWidget();
    this.renderPeopleWidget();
    this.renderTaskPersonSelect();
    this.renderActiveTasks();
    this.renderHistoricalNotes();
  }

  // --- Email Inbox Tracker ---
  renderEmailInboxWidget() {
    const data = window.App?.getPrivateData()?.email_inbox;
    if (!data) return;

    const countEl = document.getElementById('email-waiting-count');
    const urgentEl = document.getElementById('email-urgent-count');
    const notesEl = document.getElementById('email-tracker-notes');
    const reviewedEl = document.getElementById('email-last-reviewed');

    if (countEl) countEl.textContent = data.waiting_count ?? 0;
    if (urgentEl) urgentEl.textContent = data.urgent_count ?? 0;
    if (notesEl) notesEl.value = data.notes || '';
    if (reviewedEl) reviewedEl.textContent = data.last_reviewed || 'Today';
  }

  adjustEmailCount(delta) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    if (!data) return;

    data.email_inbox.waiting_count = Math.max(0, (data.email_inbox.waiting_count || 0) + delta);
    data.email_inbox.last_reviewed = new Date().toISOString().split('T')[0];
    window.App?.savePrivateData();
    this.renderEmailInboxWidget();
  }

  saveEmailNotes() {
    const data = this.ensureCollections(window.App?.getPrivateData());
    if (!data) return;

    const notesEl = document.getElementById('email-tracker-notes');
    if (notesEl) {
      data.email_inbox.notes = notesEl.value.trim();
      data.email_inbox.last_reviewed = new Date().toISOString().split('T')[0];
      window.App?.savePrivateData();
      window.App?.showToast('Email notes updated.', 'info');
    }
  }

  // --- Projects Tracking (Project -> optional Stages / Branches / Versions -> Tasks) ---
  getProjectProgress(proj) {
    const directTasks = Array.isArray(proj.tasks) ? proj.tasks : [];
    const stages = Array.isArray(proj.stages) ? proj.stages : [];
    let total = directTasks.length;
    let done = directTasks.filter(t => t.done).length;
    for (const st of stages) {
      const stTasks = Array.isArray(st.tasks) ? st.tasks : [];
      total += stTasks.length;
      done += stTasks.filter(t => t.done).length;
    }
    return { done, total };
  }

  renderProjectsWidget() {
    const container = document.getElementById('projects-list-container');
    if (!container) return;

    const data = this.ensureCollections(window.App?.getPrivateData());
    const projects = data?.projects || [];

    if (projects.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No projects registered yet.</p></div>`;
      return;
    }

    container.innerHTML = projects.map(p => {
      const directTasks = Array.isArray(p.tasks) ? p.tasks : [];
      const stages = Array.isArray(p.stages) ? p.stages : [];
      const { done, total } = this.getProjectProgress(p);
      const safeUrl = p.url ? this.sanitizeUrl(p.url) : '';
      const kindLabels = {
        stage: 'Stage',
        branch: 'Branch',
        version: 'Version',
        milestone: 'Milestone',
        edition: 'Edition'
      };
      const addStageLabel = p.stage_label || 'Stage';

      const directTasksHtml = directTasks.length > 0
        ? `<div class="project-tasks-list">
            ${directTasks.map(t => `
              <div class="project-task-row ${t.done ? 'is-done' : ''}">
                <label class="project-task-label">
                  <input type="checkbox" class="task-checkbox-sm" ${t.done ? 'checked' : ''} onchange="Tasks.toggleProjectTask('${p.id}', '${t.id}')">
                  <span>${this.escapeHtml(t.title)}</span>
                </label>
                <button class="btn-icon-inline text-danger" onclick="Tasks.deleteProjectTask('${p.id}', '${t.id}')" title="Delete task">&times;</button>
              </div>
            `).join('')}
          </div>`
        : '';

      const stagesHtml = stages.length > 0
        ? `<div class="project-stages-list">
            ${stages.map(st => {
              const stTasks = Array.isArray(st.tasks) ? st.tasks : [];
              const stDone = stTasks.filter(t => t.done).length;
              const isStageDone = st.status === 'done';
              const kindLabel = kindLabels[st.kind] || p.stage_label || 'Stage';
              const isCollapsed = !!st.collapsed;
              return `
                <div class="project-stage-card ${isStageDone ? 'is-done' : ''}">
                  <div class="project-stage-header">
                    <div class="project-stage-title-group" style="cursor: pointer;" onclick="Tasks.toggleStageCollapsed('${p.id}', '${st.id}')" title="Click to expand/collapse">
                      <span class="badge badge-subtle stage-kind-badge">${this.escapeHtml(kindLabel)}</span>
                      <span class="project-stage-name">${this.escapeHtml(st.name)}</span>
                      ${stTasks.length > 0 ? `<span class="text-muted text-xs">${stDone}/${stTasks.length} ${isCollapsed ? '▸' : '▾'}</span>` : ''}
                    </div>
                    <div class="btn-group-sm">
                      <button class="btn btn-xs ${isStageDone ? 'btn-ghost' : 'btn-secondary'}" onclick="Tasks.toggleStageStatus('${p.id}', '${st.id}')" title="${isStageDone ? 'Reopen' : 'Mark finished'}">
                        ${isStageDone ? '↺ Reopen' : '✓ Finish'}
                      </button>
                      <button class="btn btn-xs btn-ghost" onclick="Tasks.addStageTask('${p.id}', '${st.id}')" title="Add task to ${this.escapeHtml(st.name)}">+ Task</button>
                      <button class="btn btn-xs btn-ghost text-danger" onclick="Tasks.deleteProjectStage('${p.id}', '${st.id}')" title="Delete stage">&times;</button>
                    </div>
                  </div>
                  ${stTasks.length > 0 && !isCollapsed ? `
                    <div class="project-tasks-list">
                      ${stTasks.map(t => `
                        <div class="project-task-row ${t.done ? 'is-done' : ''}">
                          <label class="project-task-label">
                            <input type="checkbox" class="task-checkbox-sm" ${t.done ? 'checked' : ''} onchange="Tasks.toggleStageTask('${p.id}', '${st.id}', '${t.id}')">
                            <span>${this.escapeHtml(t.title)}</span>
                          </label>
                          <button class="btn-icon-inline text-danger" onclick="Tasks.deleteStageTask('${p.id}', '${st.id}', '${t.id}')" title="Delete task">&times;</button>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>`
        : '';

      return `
        <div class="project-item ${p.needs_update ? 'needs-update' : ''}" data-id="${p.id}">
          <div class="project-header">
            <div class="project-title-group">
              ${safeUrl && safeUrl !== '#'
                ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="project-name project-link">${this.escapeHtml(p.name)} ↗</a>`
                : `<span class="project-name">${this.escapeHtml(p.name)}</span>`}
              ${total > 0 ? `<span class="badge badge-subtle">${done}/${total} tasks</span>` : ''}
            </div>
            <button class="badge-toggle ${p.needs_update ? 'badge-danger' : 'badge-subtle'}" 
                    onclick="Tasks.toggleProjectNeedsUpdate('${p.id}')">
              ${p.needs_update ? '⚠️ Needs Update' : '✓ Up to date'}
            </button>
          </div>
          ${p.notes ? `<p class="project-notes">${this.escapeHtml(p.notes)}</p>` : ''}
          ${directTasksHtml}
          ${stagesHtml}
          <div class="project-footer">
            <span class="text-muted">Updated: ${p.last_update || 'N/A'}</span>
            <div class="btn-group-sm">
              <button class="btn btn-xs btn-secondary" onclick="Tasks.addProjectTask('${p.id}')">+ Task</button>
              <button class="btn btn-xs btn-secondary" onclick="Tasks.addProjectStage('${p.id}')">+ ${this.escapeHtml(addStageLabel)}</button>
              <button class="btn btn-xs btn-ghost" onclick="Tasks.editProjectNotes('${p.id}')">Edit</button>
              <button class="btn btn-xs btn-ghost text-danger" onclick="Tasks.deleteProject('${p.id}')">Delete</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  touchProject(proj) {
    proj.last_update = new Date().toISOString().split('T')[0];
  }

  toggleProjectNeedsUpdate(projId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    if (!proj) return;

    proj.needs_update = !proj.needs_update;
    if (!proj.needs_update) this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  addNewProject() {
    const name = prompt('Enter project name (e.g., kreier/timeline):');
    if (!name || !name.trim()) return;

    const repoInput = prompt('Optional GitHub repo (e.g., kreier/timeline) or leave blank:', name.includes('/') ? name.trim() : '') || '';
    const notes = prompt('Short description or notes (optional):') || '';
    const data = this.ensureCollections(window.App?.getPrivateData());
    const cleanRepo = repoInput.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');

    data.projects.push({
      id: 'proj-' + Date.now(),
      name: name.trim(),
      repo: cleanRepo || '',
      url: cleanRepo ? `https://github.com/${cleanRepo}` : '',
      needs_update: true,
      last_update: new Date().toISOString().split('T')[0],
      notes: notes.trim(),
      status: 'active',
      tasks: [],
      stages: []
    });

    window.App?.savePrivateData();
    this.renderProjectsWidget();
    window.App?.showToast('Project added.', 'success');
  }

  addProjectTask(projId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    if (!proj) return;

    const title = prompt(`New task for "${proj.name}":`);
    if (!title || !title.trim()) return;

    if (!Array.isArray(proj.tasks)) proj.tasks = [];
    proj.tasks.push({
      id: 'pt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      title: title.trim(),
      done: false,
      created_at: new Date().toISOString().split('T')[0]
    });
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  toggleProjectTask(projId, taskId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    const task = proj?.tasks?.find(t => t.id === taskId);
    if (!task) return;

    task.done = !task.done;
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  deleteProjectTask(projId, taskId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    if (!proj || !Array.isArray(proj.tasks)) return;

    proj.tasks = proj.tasks.filter(t => t.id !== taskId);
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  toggleStageCollapsed(projId, stageId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    const stage = proj?.stages?.find(s => s.id === stageId);
    if (!stage) return;

    stage.collapsed = !stage.collapsed;
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  addProjectStage(projId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    if (!proj) return;

    const defaultLabel = (proj.stage_label || 'stage').toLowerCase();
    const name = prompt(`${proj.stage_label || 'Stage / branch / version / edition'} name for "${proj.name}":`);
    if (!name || !name.trim()) return;

    const kindRaw = (prompt('Type (stage, branch, version, milestone, or edition):', defaultLabel) || defaultLabel).trim().toLowerCase();
    const kind = ['stage', 'branch', 'version', 'milestone', 'edition'].includes(kindRaw) ? kindRaw : 'stage';

    if (!Array.isArray(proj.stages)) proj.stages = [];
    proj.stages.unshift({
      id: 'stg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      name: name.trim(),
      kind,
      status: 'active',
      tasks: []
    });
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
    window.App?.showToast(`Added ${kind}: ${name.trim()}`, 'success');
  }

  toggleStageStatus(projId, stageId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    const stage = proj?.stages?.find(s => s.id === stageId);
    if (!stage) return;

    stage.status = stage.status === 'done' ? 'active' : 'done';
    if (stage.status === 'done') {
      stage.finished_at = new Date().toISOString().split('T')[0];
    } else {
      delete stage.finished_at;
    }
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  deleteProjectStage(projId, stageId) {
    if (!confirm('Delete this stage and its tasks?')) return;
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    if (!proj || !Array.isArray(proj.stages)) return;

    proj.stages = proj.stages.filter(s => s.id !== stageId);
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  addStageTask(projId, stageId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    const stage = proj?.stages?.find(s => s.id === stageId);
    if (!stage) return;

    const title = prompt(`New task for "${stage.name}":`);
    if (!title || !title.trim()) return;

    if (!Array.isArray(stage.tasks)) stage.tasks = [];
    stage.tasks.push({
      id: 'st-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      title: title.trim(),
      done: false,
      created_at: new Date().toISOString().split('T')[0]
    });
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  toggleStageTask(projId, stageId, taskId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    const stage = proj?.stages?.find(s => s.id === stageId);
    const task = stage?.tasks?.find(t => t.id === taskId);
    if (!task) return;

    task.done = !task.done;
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  deleteStageTask(projId, stageId, taskId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    const stage = proj?.stages?.find(s => s.id === stageId);
    if (!stage || !Array.isArray(stage.tasks)) return;

    stage.tasks = stage.tasks.filter(t => t.id !== taskId);
    this.touchProject(proj);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  editProjectNotes(projId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const proj = data?.projects?.find(p => p.id === projId);
    if (!proj) return;

    const newNotes = prompt(`Update notes for "${proj.name}":`, proj.notes || '');
    if (newNotes !== null) {
      proj.notes = newNotes.trim();
      this.touchProject(proj);
      window.App?.savePrivateData();
      this.renderProjectsWidget();
    }
  }

  deleteProject(projId) {
    if (!confirm('Delete this project?')) return;
    const data = this.ensureCollections(window.App?.getPrivateData());
    if (!data) return;

    data.projects = data.projects.filter(p => p.id !== projId);
    window.App?.savePrivateData();
    this.renderProjectsWidget();
  }

  // --- People & Message History ---
  renderTaskPersonSelect() {
    const select = document.getElementById('new-task-person');
    if (!select) return;

    const data = this.ensureCollections(window.App?.getPrivateData());
    const current = select.value;
    const people = data?.people || [];

    select.innerHTML = `<option value="">No person</option>` +
      people.map(p => `<option value="${p.id}">👤 ${this.escapeHtml(p.name)}</option>`).join('');

    if (current && people.some(p => p.id === current)) {
      select.value = current;
    }
  }

  renderPeopleWidget() {
    const container = document.getElementById('people-list-container');
    if (!container) return;

    const data = this.ensureCollections(window.App?.getPrivateData());
    const people = data?.people || [];

    if (people.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No people added yet. Add contacts to track messages in your history.</p></div>`;
      return;
    }

    container.innerHTML = people.map(person => {
      const history = Array.isArray(person.history) ? person.history : [];
      const lastEntry = history[0] || null;
      const historyHtml = history.length > 0
        ? `<div class="person-history-list">
            ${history.slice(0, 5).map(h => `
              <div class="person-history-row">
                <span class="person-history-date">${this.escapeHtml(h.date || '')}</span>
                <span class="person-history-title">${this.escapeHtml(h.title || 'Messaged')}</span>
                <button class="btn-icon-inline text-danger" onclick="Tasks.removePersonHistoryItem('${person.id}', '${h.id}')" title="Remove history item">&times;</button>
              </div>
            `).join('')}
          </div>`
        : `<div class="text-xs text-muted" style="margin-top: 0.35rem;">No messages logged yet.</div>`;

      return `
        <div class="person-card" data-person-id="${person.id}">
          <div class="person-header">
            <div>
              <span class="person-name">👤 ${this.escapeHtml(person.name)}</span>
              ${lastEntry ? `<span class="badge badge-subtle">Last: ${this.escapeHtml(lastEntry.date)}</span>` : ''}
            </div>
            <div class="btn-group-sm">
              <button class="btn btn-xs btn-primary" onclick="Tasks.queueMessageTask('${person.id}')" title="Create a message task for today">✉️ Message</button>
              <button class="btn btn-xs btn-ghost" onclick="Tasks.editPersonNote('${person.id}')">Note</button>
              <button class="btn btn-xs btn-ghost text-danger" onclick="Tasks.deletePerson('${person.id}')">&times;</button>
            </div>
          </div>
          ${person.notes ? `<p class="person-notes">${this.escapeHtml(person.notes)}</p>` : ''}
          ${historyHtml}
        </div>
      `;
    }).join('');
  }

  addNewPerson() {
    const name = prompt('Person name:');
    if (!name || !name.trim()) return;

    const notes = prompt('Optional note (context, relationship, channel):') || '';
    const data = this.ensureCollections(window.App?.getPrivateData());
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || Date.now();

    data.people.push({
      id: `person-${slug}-${Date.now().toString(36).slice(-3)}`,
      name: name.trim(),
      notes: notes.trim(),
      history: []
    });

    window.App?.savePrivateData();
    this.renderPeopleWidget();
    this.renderTaskPersonSelect();
    window.App?.showToast(`Added ${name.trim()} to People.`, 'success');
  }

  editPersonNote(personId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const person = data?.people?.find(p => p.id === personId);
    if (!person) return;

    const notes = prompt(`Notes for ${person.name}:`, person.notes || '');
    if (notes !== null) {
      person.notes = notes.trim();
      window.App?.savePrivateData();
      this.renderPeopleWidget();
    }
  }

  deletePerson(personId) {
    if (!confirm('Remove this person from your People list?')) return;
    const data = this.ensureCollections(window.App?.getPrivateData());
    if (!data) return;

    data.people = data.people.filter(p => p.id !== personId);
    window.App?.savePrivateData();
    this.renderPeopleWidget();
    this.renderTaskPersonSelect();
    this.renderActiveTasks();
  }

  queueMessageTask(personId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const person = data?.people?.find(p => p.id === personId);
    if (!person) return;

    const today = new Date().toISOString().split('T')[0];
    const title = `Write ${person.name}`;
    data.active_tasks.unshift({
      id: 't-' + Date.now(),
      title,
      priority: 'medium',
      category: 'People',
      person_id: person.id,
      status: 'todo',
      due_date: today,
      created_at: today
    });

    window.App?.savePrivateData();
    this.renderActiveTasks();
    window.App?.showToast(`Added task: "${title}"`, 'success');
  }

  recordPersonHistory(personId, task) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const person = data?.people?.find(p => p.id === personId);
    if (!person) return;

    if (!Array.isArray(person.history)) person.history = [];
    if (task?.id && person.history.some(h => h.task_id === task.id)) return;

    const today = new Date().toISOString().split('T')[0];
    person.history.unshift({
      id: 'evt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
      date: today,
      title: task?.title || `Wrote ${person.name}`,
      task_id: task?.id || null,
      type: 'message'
    });
  }

  removePersonHistoryItem(personId, entryId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const person = data?.people?.find(p => p.id === personId);
    if (!person || !Array.isArray(person.history)) return;

    person.history = person.history.filter(h => h.id !== entryId);
    window.App?.savePrivateData();
    this.renderPeopleWidget();
  }

  focusPerson(personId) {
    const card = document.querySelector(`.person-card[data-person-id="${personId}"]`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('highlight-flash');
      setTimeout(() => card.classList.remove('highlight-flash'), 1400);
    }
  }

  // --- Active Tasks List ---
  renderActiveTasks() {
    const container = document.getElementById('active-tasks-container');
    if (!container) return;

    const data = this.ensureCollections(window.App?.getPrivateData());
    const tasks = data?.active_tasks || [];
    const people = data?.people || [];
    const personMap = new Map(people.map(p => [p.id, p]));

    const filtered = tasks.filter(t => {
      if (this.currentFilter === 'active') return t.status !== 'done';
      if (this.currentFilter === 'done') return t.status === 'done';
      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No tasks found in this view.</p></div>`;
      return;
    }

    container.innerHTML = filtered.map(t => {
      const isDone = t.status === 'done';
      const person = t.person_id ? personMap.get(t.person_id) : null;
      const links = Array.isArray(t.links) ? t.links : [];
      const linksHtml = links.length > 0
        ? `<div class="doc-links-row">
            ${links.map(l => {
              const info = window.Drive?.classifyLink?.(l.url, l.mimeType) || { icon: '🔗', label: 'Link' };
              const safeUrl = this.sanitizeUrl(l.url);
              return `<span class="doc-link-chip">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" title="${this.escapeHtml(info.label + ': ' + l.url)}">${info.icon} ${this.escapeHtml(l.title || info.label)}</a>
                <button type="button" class="doc-link-remove" onclick="Tasks.removeTaskLink('${t.id}', '${l.id}')" title="Remove link">&times;</button>
              </span>`;
            }).join('')}
          </div>`
        : '';
      return `
        <div class="task-row ${isDone ? 'is-done' : ''}" data-id="${t.id}">
          <input type="checkbox" class="task-checkbox" ${isDone ? 'checked' : ''} onchange="Tasks.toggleTaskStatus('${t.id}')">
          <div class="task-info">
            <span class="task-text">${this.escapeHtml(t.title)}</span>
            ${linksHtml}
            <div class="task-badges">
              ${person ? `<button type="button" class="badge badge-person" onclick="Tasks.focusPerson('${person.id}')">👤 ${this.escapeHtml(person.name)}</button>` : ''}
              ${t.category ? `<span class="badge badge-subtle">${this.escapeHtml(t.category)}</span>` : ''}
              ${t.priority ? `<span class="badge badge-priority-${t.priority}">${t.priority}</span>` : ''}
              ${t.due_date ? `<span class="task-due-date">📅 Due ${t.due_date}</span>` : ''}
            </div>
          </div>
          <div class="task-row-actions">
            <button class="btn btn-xs btn-ghost" onclick="App.openLinkDocModal('task', '${t.id}')" title="Link Google Drive document or URL">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
            </button>
            <button class="btn btn-xs btn-ghost text-danger" onclick="Tasks.deleteTask('${t.id}')" title="Delete">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  toggleTaskStatus(taskId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const task = data?.active_tasks?.find(t => t.id === taskId);
    if (!task) return;

    task.status = task.status === 'done' ? 'todo' : 'done';
    if (task.status === 'done') {
      task.completed_at = new Date().toISOString().split('T')[0];
      if (task.person_id) {
        this.recordPersonHistory(task.person_id, task);
        const person = data.people.find(p => p.id === task.person_id);
        if (person) {
          window.App?.showToast(`Logged to ${person.name}'s history.`, 'success');
        }
      }
    }
    window.App?.savePrivateData();
    this.renderActiveTasks();
    this.renderPeopleWidget();
  }

  addNewTaskFromForm() {
    const input = document.getElementById('new-task-input');
    const prioritySelect = document.getElementById('new-task-priority');
    const personSelect = document.getElementById('new-task-person');
    const categoryInput = document.getElementById('new-task-category');
    const dueDateInput = document.getElementById('new-task-duedate');

    if (!input || !input.value.trim()) return;

    const data = this.ensureCollections(window.App?.getPrivateData());
    const personId = personSelect?.value || null;
    const category = categoryInput?.value.trim() || (personId ? 'People' : 'General');

    data.active_tasks.unshift({
      id: 't-' + Date.now(),
      title: input.value.trim(),
      priority: prioritySelect?.value || 'medium',
      category,
      person_id: personId || null,
      status: 'todo',
      due_date: dueDateInput?.value || new Date().toISOString().split('T')[0],
      created_at: new Date().toISOString().split('T')[0]
    });

    input.value = '';
    if (personSelect) personSelect.value = '';
    window.App?.savePrivateData();
    this.renderActiveTasks();
    window.App?.showToast('Task added.', 'success');
  }

  deleteTask(taskId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    if (!data) return;

    data.active_tasks = data.active_tasks.filter(t => t.id !== taskId);
    window.App?.savePrivateData();
    this.renderActiveTasks();
  }

  addTaskLink(taskId, linkObj) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const task = data?.active_tasks?.find(t => t.id === taskId);
    if (!task || !linkObj?.url) return false;
    if (!Array.isArray(task.links)) task.links = [];
    task.links.push({
      id: linkObj.id || ('lnk-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
      title: linkObj.title || linkObj.url,
      url: linkObj.url,
      mimeType: linkObj.mimeType || '',
      source: linkObj.source || 'url',
      driveFileId: linkObj.driveFileId || null
    });
    window.App?.savePrivateData();
    this.renderActiveTasks();
    return true;
  }

  removeTaskLink(taskId, linkId) {
    const data = this.ensureCollections(window.App?.getPrivateData());
    const task = data?.active_tasks?.find(t => t.id === taskId);
    if (!task || !Array.isArray(task.links)) return;
    task.links = task.links.filter(l => l.id !== linkId);
    window.App?.savePrivateData();
    this.renderActiveTasks();
  }

  sanitizeUrl(url) {
    if (!url || typeof url !== 'string') return '#';
    const trimmed = url.trim();
    if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
      return this.escapeHtml(trimmed);
    }
    return '#';
  }

  setTaskFilter(filter) {
    this.currentFilter = filter;
    document.querySelectorAll('.task-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    this.renderActiveTasks();
  }

  // --- Historical Notes Archive (since 2018-03-07) ---
  renderHistoricalNotes() {
    const container = document.getElementById('notes-archive-container');
    if (!container) return;

    const data = this.ensureCollections(window.App?.getPrivateData());
    const notes = data?.historical_notes || [];

    const q = this.notesSearch.toLowerCase();
    const filtered = notes.filter(n => {
      if (!q) return true;
      return (n.title && n.title.toLowerCase().includes(q)) ||
             (n.content && n.content.toLowerCase().includes(q)) ||
             (n.tags && n.tags.some(t => t.toLowerCase().includes(q)));
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No notes matching "${this.escapeHtml(this.notesSearch)}".</p></div>`;
      return;
    }

    container.innerHTML = filtered.map(n => `
      <div class="note-card">
        <div class="note-header">
          <span class="note-date">🗓️ ${n.date || '2018-03-07'}</span>
          <div class="note-tags">
            ${(n.tags || []).map(t => `<span class="badge badge-subtle">#${this.escapeHtml(t)}</span>`).join('')}
          </div>
        </div>
        <h4 class="note-title">${this.escapeHtml(n.title)}</h4>
        <div class="note-content">${this.escapeHtml(n.content)}</div>
      </div>
    `).join('');
  }

  filterNotes(query) {
    this.notesSearch = query;
    this.renderHistoricalNotes();
  }

  addNewNote() {
    const title = prompt('Note title:');
    if (!title || !title.trim()) return;

    const date = prompt('Date (YYYY-MM-DD):', new Date().toISOString().split('T')[0]) || new Date().toISOString().split('T')[0];
    const content = prompt('Content / details:') || '';
    const tagsStr = prompt('Tags (comma-separated):', 'general') || 'general';

    const data = this.ensureCollections(window.App?.getPrivateData());

    const note = {
      id: 'note-' + Date.now(),
      date,
      title: title.trim(),
      content: content.trim(),
      tags: tagsStr.split(',').map(s => s.trim()).filter(Boolean)
    };
    data.historical_notes.unshift(note);

    // Save individual note doc in Firestore so large archives never hit the 1 MiB limit
    if (window.Auth?.getMode?.() === 'firebase' && window.Auth?.getUid?.() && window.Store?.isReady?.()) {
      window.Store.saveNote(window.Auth.getUid(), note).catch((e) => console.warn('Note save error:', e));
    }
    window.App?.savePrivateData();
    this.renderHistoricalNotes();
    window.App?.showToast('Note saved.', 'success');
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
}

window.Tasks = new TasksManager();
