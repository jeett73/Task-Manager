var tasksData = {};
var currentMonth = new Date().toISOString().substring(0, 7);

async function loadData() {
    try {
        var r = await fetch('/api/data');
        tasksData = await r.json();
        if (!tasksData.tasks) { tasksData.tasks = []; }
        renderTasks();
    } catch (e) {
        console.error('Load failed', e);
        tasksData = { tasks: [] };
        renderTasks();
    }
}

function renderTasks() {
    var taskList = document.getElementById('taskList');
    var taskCount = document.getElementById('taskCount');
    
    var activeTasks = tasksData.tasks.filter(function(t) { return t.active !== false; });
    
    taskCount.textContent = activeTasks.length + ' tasks';
    
    if (activeTasks.length === 0) {
        taskList.innerHTML = '<div style="text-align:center;color:#666;padding:20px;">No tasks yet. Add one above!</div>';
        return;
    }
    
    taskList.innerHTML = activeTasks.map(function(t) {
        var active = t.active !== false;
        var name = t.name || 'Unnamed task';
        var id = t.id || 'task_' + Date.now();
        
        return '<div class="task-item">' +
            '<span class="task-name" title="' + name + '">' + (name.substring(0, 20) + (name.length > 20 ? '...' : '')) + '</span>' +
            '<span class="task-remove" onclick="removeTask(\'' + id + '\')" title="Remove">×</span>' +
            '</div>';
    }).join('');
}

function addTask() {
    var input = document.getElementById('taskInput');
    var name = input.value.trim();
    
    if (!name) {
        alert('Please enter a task name.');
        return;
    }
    
    if (name.length > 30) {
        alert('Task name too long (max 30 characters).');
        return;
    }
    
    // Add to tasksData
    if (!tasksData.tasks) { tasksData.tasks = []; }
    
    var newTask = {
        id: 'quick_' + Date.now(),
        name: name,
        active: true
    };
    
    tasksData.tasks.push(newTask);
    saveData();
    renderTasks();
    input.value = '';
}

function removeTask(taskId) {
    if (!confirm('Remove this task?')) return;
    
    tasksData.tasks = tasksData.tasks.filter(function(t) { return t.id !== taskId; });
    saveData();
    renderTasks();
}

async function saveData() {
    try {
        await fetch('/api/data', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(tasksData)
        });
    } catch (e) {
        console.error('Save failed', e);
    }
}

document.addEventListener('DOMContentLoaded', loadTasks);