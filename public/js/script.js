var FIXED_TASKS = [];
var dateSelect = document.getElementById('dateSelect');
var taskList = document.getElementById('taskList');
var taskProgressList = document.getElementById('taskProgressList');
var monthDisplay = document.getElementById('monthDisplay');
var streakDays = document.getElementById('streakDays');
var todayCompletion = document.getElementById('todayCompletion');
var currentDate = new Date().toISOString().split('T')[0];
if (dateSelect) { dateSelect.value = currentDate; }
var tasksData = {};

async function loadData() {
    try {
        var r = await fetch('/api/data');
        var data = await r.json();
        FIXED_TASKS = data.tasks || FIXED_TASKS;
        tasksData = data;
        delete tasksData.tasks;
        init();
    } catch (e) {
        console.error('Load failed', e);
        init();
    }
}

function init() {
    renderTasks();
    updateMonthlyProgress();
    updateStats();
}

function generateSleepHourOptions() {
    var o = '';
    for (var h = 1; h <= 12; h++) { o += '<option value="' + h + '">' + h + ' PM</option>'; }
    return o;
}

function renderTasks() {
    if (!dateSelect || !taskList) { return; }
    var sd = dateSelect.value;
    var dd = tasksData[sd] || { tasks: {}, sleepTime: '', focusInput: '' };
    taskList.innerHTML = '';
    FIXED_TASKS.forEach(function(t) {
        var ic = dd.tasks[t.id] === true;
        var cc = ic ? 'completed' : '';
        var ca = ic ? 'checked' : '';
        var sh = '';
        if (t.hasTimeInput) {
            sh = '<div class="sleep-input-wrapper"><label for="sleepTime_' + t.id + '">Sleep Time (PM):</label><select id="sleepTime_' + t.id + '" onchange="saveSleepTime(\'' + t.id + '\',this.value)">'+generateSleepHourOptions()+'</select></div>';
        }
        var fi = '';
        if (t.id === 'work') {
            fi = '<div class="focus-input-wrapper"><label for="focusInput_'+t.id+'">Focus Input:</label><input type="text" id="focusInput_'+t.id+'" class="focus-input-text" placeholder="Write something..." onchange="saveFocusInput(\''+t.id+'\',this.value)"></div>';
        }
        taskList.innerHTML += '<div class="task-item '+cc+'" data-task-id="'+t.id+'"><input type="checkbox" class="task-checkbox" '+ca+' onchange="toggleTask(\''+t.id+'\')"><span class="task-label">'+escapeHtml(t.name)+'</span>'+sh+fi+'</div>';
    });
    if (dd.sleepTime) {
        var ss = document.getElementById('sleepTime_sleep');
        if (ss) { ss.value = dd.sleepTime; }
    }
    if (dd.focusInput) {
        var fs = document.getElementById('focusInput_work');
        if (fs) { fs.value = dd.focusInput; }
    }
    updateTodayCompletion();
}

function toggleTask(tid) {
    if (!dateSelect) { return; }
    var sd = dateSelect.value;
    var cb = document.querySelector('[data-task-id="'+tid+'"] .task-checkbox');
    if (!cb) { return; }
    var ic = cb.checked;
    if (!tasksData[sd]) { tasksData[sd] = { tasks: {}, sleepTime: '', focusInput: '' }; }
    tasksData[sd].tasks[tid] = ic;
    saveData();
    renderTasks();
    updateMonthlyProgress();
    updateStats();
}

function saveSleepTime(tid, v) {
    if (!dateSelect) { return; }
    var sd = dateSelect.value;
    if (!tasksData[sd]) { tasksData[sd] = { tasks: {}, sleepTime: '', focusInput: '' }; }
    tasksData[sd].sleepTime = v;
    saveData();
}

function saveFocusInput(tid, v) {
    if (!dateSelect) { return; }
    var sd = dateSelect.value;
    if (!tasksData[sd]) { tasksData[sd] = { tasks: {}, sleepTime: '', focusInput: '' }; }
    tasksData[sd].focusInput = v;
    saveData();
}

function saveData() {
    try {
        var saveObj = { tasks: FIXED_TASKS };
        for (var k in tasksData) { saveObj[k] = tasksData[k]; }
        fetch('/api/data', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(saveObj) });
    } catch (e) { console.error('Save failed', e); }
}

function updateMonthlyProgress() {
    if (!dateSelect || !monthDisplay || !taskProgressList) { return; }
    var sd = dateSelect.value;
    var ym = sd.substring(0, 7);
    var mn = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    var yr = ym.substring(0, 4);
    var mo = parseInt(ym.substring(5, 7)) - 1;
    monthDisplay.textContent = mn[mo] + ' ' + yr;
    taskProgressList.innerHTML = '';
    FIXED_TASKS.forEach(function(t) {
        var td = 0, cd = 0;
        Object.keys(tasksData).forEach(function(d) {
            if (d.startsWith(ym)) {
                var dd = tasksData[d];
                if (dd.tasks) {
                    td++;
                    if (dd.tasks[t.id] === true) { cd++; }
                }
            }
        });
        var pct = td > 0 ? Math.round(cd / td * 100) : 0;
        var full = pct === 100;
        taskProgressList.innerHTML += '<div class="task-progress-item"><div class="task-progress-header"><span class="task-name">'+escapeHtml(t.name)+'</span><span class="task-percent">'+pct+'%</span></div><div class="task-progress-bar-container"><div class="task-progress-bar '+(full?'completed':'')+'" style="width:'+pct+'%"></div></div><div style="font-size:0.85rem;color:#666;margin-top:4px;text-align:right;">'+cd+' of '+td+' days</div></div>';
    });
}

function updateTodayCompletion() {
    if (!dateSelect || !todayCompletion) { return; }
    var sd = dateSelect.value;
    var dd = tasksData[sd];
    if (dd && dd.tasks) {
        var total = FIXED_TASKS.length;
        var completed = Object.values(dd.tasks).filter(Boolean).length;
        todayCompletion.textContent = Math.round(completed / total * 100) + '%';
    } else {
        todayCompletion.textContent = '0%';
    }
    calculateStreak();
}

function calculateStreak() {
    if (!streakDays) { return; }
    var today = new Date(), streak = 0, cd = new Date(today);
    while (true) {
        var ds = cd.toISOString().split('T')[0];
        var dd = tasksData[ds];
        if (dd && dd.tasks) {
            var ac = FIXED_TASKS.every(function(t) { return dd.tasks[t.id] === true; });
            if (ac) { streak++; cd.setDate(cd.getDate() - 1); } else { break; }
        } else { break; }
    }
    streakDays.textContent = streak;
}

function escapeHtml(t) {
    if (!t) return '';
    var d = document.createElement('div');
    d.textContent = t;
    return d.innerHTML;
}

if (dateSelect) {
    dateSelect.addEventListener('change', function() {
        renderTasks();
        updateMonthlyProgress();
        updateStats();
    });
}
function updateStats() { updateMonthlyProgress(); updateTodayCompletion(); }
document.addEventListener('DOMContentLoaded', function() {
    if (dateSelect) { loadData(); }
});