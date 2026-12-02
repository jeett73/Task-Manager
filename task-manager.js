let allTasks = [];
const taskListContainer = document.getElementById('taskListContainer');
const taskCount = document.getElementById('taskCount');
const newTaskName = document.getElementById('newTaskName');
const newTaskType = document.getElementById('newTaskType');

async function loadTasks() {
    try {
        const response = await fetch('/api/data');
        const data = await response.json();
        allTasks = data.tasks || [];
        renderTasks();
    } catch (e) {
        console.error('Load failed', e);
        taskListContainer.innerHTML = '<div style="text-align:center;color:#888;padding:40px;">Error loading tasks.</div>';
    }
}

function renderTasks() {
    if (!taskListContainer) return;
    taskListContainer.innerHTML = '';
    taskCount.textContent = allTasks.length + ' task' + (allTasks.length !== 1 ? 's' : '');

    allTasks.forEach(function(task) {
        const isFixed = task.fixed === true;
        const hasTimeInput = task.hasTimeInput === true;
        const itemHtml =
            '<div class="task-item ' + (isFixed ? 'fixed' : 'custom') + '">' +
            '<div class="task-info">' +
            '<span class="task-icon">' + (hasTimeInput ? '🌙' : '📋') + '</span>' +
            '<span class="task-name">' + escapeHtml(task.name) + '</span>' +
            (isFixed ? '<span class="task-fixed-badge">🔒 Fixed</span>' : '') +
            '</div>' +
            '<div class="task-actions">' +
            (isFixed
                ? '<button class="btn-delete btn-delete-fixed" disabled>Cannot Delete</button>'
                : '<button class="btn-delete" onclick="deleteTask(\'' + task.id + '\')">Delete</button>') +
            '</div>' +
            '</div>';
        taskListContainer.innerHTML += itemHtml;
    });
}

async function addTask() {
    const name = newTaskName.value.trim();
    if (!name) {
        alert('Please enter a task name.');
        return;
    }
    if (name.length > 50) {
        alert('Task name is too long (max 50 characters).');
        return;
    }
    const type = newTaskType.value;
    const hasTimeInput = type === 'sleep';
    const id = 'custom_' + Date.now();

    const newTask = {
        id: id,
        name: name,
        fixed: false,
        hasTimeInput: hasTimeInput
    };

    try {
        allTasks.push(newTask);
        await saveAllData();
        renderTasks();
        newTaskName.value = '';
        newTaskName.focus();
    } catch (e) {
        console.error('Add failed', e);
        alert('Failed to add task.');
    }
}

async function deleteTask(taskId) {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
        allTasks = allTasks.filter(function(t) { return t.id !== taskId; });
        await saveAllData();
        renderTasks();
    } catch (e) {
        console.error('Delete failed', e);
        alert('Failed to delete task.');
    }
}

async function saveAllData() {
    try {
        // Fetch current server data first to preserve non-tasks keys
        // (date-specific completion data from index.html / monthly-view.html)
        const resp = await fetch('/api/data');
        const currentData = await resp.json();

        // Merge: keep all existing keys, only update the tasks array
        const saveObj = { ...currentData, tasks: allTasks };

        await fetch('/api/data', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(saveObj)
        });
    } catch (e) {
        console.error('Save failed', e);
    }
}

function escapeHtml(text) {
    if (!text) return '';
    var div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Also expose FIXED_TASKS globally for other pages
window.FIXED_TASKS = allTasks;

// Allow pressing Enter in input to add
newTaskName.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') addTask();
});

document.addEventListener('DOMContentLoaded', loadTasks);