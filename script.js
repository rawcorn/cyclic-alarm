let audioCtx = null;

function resetScreensToHome() {
    const editScreen = document.getElementById('screen-edit');
    const soundScreen = document.getElementById('screen-sound');
    if (editScreen) editScreen.classList.add('screen-hidden-bottom');
    if (soundScreen) soundScreen.classList.add('screen-hidden-right');
}

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

document.body.addEventListener('touchstart', initAudio, { once: true });
document.body.addEventListener('click', initAudio, { once: true });

function playTone(freq, type, duration, vol, delay = 0) {
    if(!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + delay);
    
    gain.gain.setValueAtTime(0, audioCtx.currentTime + delay);
    gain.gain.linearRampToValueAtTime(vol, audioCtx.currentTime + delay + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime + delay);
    osc.stop(audioCtx.currentTime + delay + duration);
}

const Sounds = {
    'low_beep': () => playTone(500, 'sine', 0.15, 0.6),
    'double_low_beep': () => { playTone(500, 'sine', 0.1, 0.6); playTone(500, 'sine', 0.1, 0.6, 0.15); },
    'synth': () => {
        playTone(220, 'triangle', 1.0, 0.4);
        playTone(222, 'triangle', 1.0, 0.4);
    },
    
    'deep_echo': () => playTone(280, 'sine', 0.4, 0.7), 
    'low_chime': () => {
        playTone(196.00, 'sine', 1.2, 0.3); 
        playTone(293.66, 'sine', 1.0, 0.2, 0.15); 
    },
};

const SoundLibrary = [
    { id: 'low_beep', name: 'Beep', cat: 'simple' },
    { id: 'double_low_beep', name: 'Double Beep', cat: 'simple' },
    { id: 'synth', name: 'Relaxing Synth', cat: 'melodic' },
    { id: 'deep_echo', name: 'Deep Echo', cat: 'simple' },
    { id: 'low_chime', name: 'Low Chime', cat: 'melodic' },
];

let mediaRecorder;
let audioChunks = [];
let customRecordings = JSON.parse(localStorage.getItem('custom_recordings')) || [];
let isRecording = false;

function saveCustomRecordings() {
    localStorage.setItem('custom_recordings', JSON.stringify(customRecordings));
}

function getNextVoiceNoteName() {
    let num = 1;
    while(customRecordings.some(r => r.name === `Voice Note ${num}`)) {
        num++;
    }
    return `Voice Note ${num}`;
}

async function handleRecordClick() {
    if (isRecording) {
        mediaRecorder.stop();
        isRecording = false;
        document.getElementById('record-text').innerText = "Record Voice Note";
        document.getElementById('record-text').classList.replace('text-ios-red', 'text-ios-orange');
        return;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];

        mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
        mediaRecorder.onstop = () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            const reader = new FileReader();
            reader.readAsDataURL(audioBlob);
            reader.onloadend = () => {
                const newRecording = {
                    id: 'custom_' + Date.now(),
                    name: getNextVoiceNoteName(),
                    base64: reader.result
                };
                customRecordings.push(newRecording);
                saveCustomRecordings();
                tempSelectedSound = newRecording.id;
                stream.getTracks().forEach(track => track.stop());
                renderSoundList();
                playSound(newRecording.id);
            }
        };

        mediaRecorder.start();
        isRecording = true;
        document.getElementById('record-text').innerText = "Stop Recording...";
        document.getElementById('record-text').classList.replace('text-ios-orange', 'text-ios-red');
    } catch (err) {
        const btn = document.getElementById('btn-record');
        if(btn) {
            btn.classList.add('shake');
            setTimeout(() => btn.classList.remove('shake'), 400);
        }
    }
}

window.updateCustomName = function(id, newName) {
    const rec = customRecordings.find(r => r.id === id);
    if (rec) {
        rec.name = newName.trim() || 'Voice Note';
        saveCustomRecordings();
        if (tempSelectedSound === id) {
            updateSoundLabel();
        }
        renderAlarmsList();
    }
};

window.playCustom = function(id, event) {
    event.stopPropagation();
    playSound(id);
};

window.deleteCustom = function(id, event) {
    event.stopPropagation();
    customRecordings = customRecordings.filter(r => r.id !== id);
    saveCustomRecordings();
    if (tempSelectedSound === id) {
        tempSelectedSound = 'low_beep';
    }
    renderSoundList();
    renderAlarmsList();
};

function playSound(id) {
    initAudio();
    if (id.startsWith('custom_')) {
        const rec = customRecordings.find(r => r.id === id);
        if (rec && rec.base64) {
            const audio = new Audio(rec.base64);
            audio.play();
        } else {
            Sounds['low_beep'](); 
        }
    } else if (Sounds[id]) {
        Sounds[id]();
    }
}

let alarms = JSON.parse(localStorage.getItem('alarms_data')) || [];
let isEditMode = false;
let editingId = null;
let tempSelectedSound = 'low_beep';
let alarmTimers = {}; 

window.handleEnterBlur = function(event) {
    if (event.key === 'Enter') {
        event.target.blur();
    }
};

function saveToStorage() {
    localStorage.setItem('alarms_data', JSON.stringify(alarms));
}

function update3D(container) {
    const items = container.querySelectorAll('.picker-item');
    const containerCenter = container.scrollTop + (container.clientHeight / 2);
    const itemHeight = 34;

    items.forEach(item => {
        const itemCenter = item.offsetTop + (itemHeight / 2);
        const distance = itemCenter - containerCenter;
        
        const angle = (distance / itemHeight) * -22; 
        const absDistance = Math.abs(distance);
        
        item.style.transform = `rotateX(${angle}deg)`;
        
        if (absDistance > 68) {
            item.style.opacity = '0.15';
        } else if (absDistance > 34) {
            item.style.opacity = '0.45';
        } else {
            item.style.opacity = '1';
        }
    });
}

function renderPicker(containerId, max) {
    const container = document.getElementById(containerId);
    if (!container) return;
    let html = '';
    for (let i = 0; i <= max; i++) {
        html += `<div class="picker-item">${i.toString().padStart(2, '0')}</div>`;
    }
    container.innerHTML = `<div class="picker-padding"></div>${html}<div class="picker-padding"></div>`;
    
    container.addEventListener('scroll', () => {
        window.requestAnimationFrame(() => update3D(container));
    });

    let isDown = false;
    let startY;
    let scrollTop;

    container.style.cursor = 'grab';

    container.addEventListener('mousedown', (e) => {
        isDown = true;
        container.style.cursor = 'grabbing';
        container.style.scrollSnapType = 'none';
        startY = e.pageY - container.offsetTop;
        scrollTop = container.scrollTop;
    });

    container.addEventListener('mouseleave', () => {
        if(!isDown) return;
        isDown = false;
        container.style.cursor = 'grab';
        container.style.scrollSnapType = 'y mandatory';
        update3D(container);
    });

    container.addEventListener('mouseup', () => {
        isDown = false;
        container.style.cursor = 'grab';
        container.style.scrollSnapType = 'y mandatory';
        update3D(container);
    });

    container.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        e.preventDefault();
        const y = e.pageY - container.offsetTop;
        const walk = (y - startY) * 1.5;
        container.scrollTop = scrollTop - walk;
    });

    setTimeout(() => update3D(container), 50);
}

function getPickerValue(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return 0;
    const itemHeight = 34;
    return Math.round(container.scrollTop / itemHeight);
}

function setPickerValue(containerId, value) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const itemHeight = 34; 
    container.scrollTop = value * itemHeight;
    setTimeout(() => update3D(container), 50);
}

function renderAlarmsList() {
    const list = document.getElementById('alarms-list');
    const emptyState = document.getElementById('empty-state');
    const alarmsCard = document.getElementById('alarms-card');
    
    if (!list || !alarmsCard) return;
    
    const listContainer = list.parentElement;
    if (isEditMode) {
        listContainer.classList.add('edit-mode');
    } else {
        listContainer.classList.remove('edit-mode');
    }

    if (alarms.length === 0) {
        list.innerHTML = '';
        alarmsCard.classList.add('hidden');
        if (emptyState) {
            emptyState.classList.remove('hidden');
            emptyState.classList.add('flex');
        }
        document.getElementById('btn-edit-mode').style.opacity = '0.4';
        isEditMode = false;
        return;
    }
    
    alarmsCard.classList.remove('hidden');
    if (emptyState) {
        emptyState.classList.add('hidden');
        emptyState.classList.remove('flex');
    }
    document.getElementById('btn-edit-mode').style.opacity = '1';
    list.innerHTML = '';

    alarms.forEach((alarm) => {
        const timeFormat = `${alarm.min.toString().padStart(2, '0')}:${alarm.sec.toString().padStart(2, '0')}`;
        
        let soundName = 'Sound';
        const soundObj = SoundLibrary.find(s => s.id === alarm.sound);
        if (soundObj) {
            soundName = soundObj.name;
        } else if (alarm.sound.startsWith('custom_')) {
            const customRec = customRecordings.find(r => r.id === alarm.sound);
            soundName = customRec ? customRec.name : 'Deleted Sound';
        }
        
        const item = document.createElement('div');
        item.id = `row-${alarm.id}`;
        item.className = `main-list-item px-4 py-3.5 flex items-center bg-white hover:bg-gray-50/50 transition-colors duration-200 ${alarm.active ? '' : 'opacity-40 grayscale-[40%]'}`;
        
        item.innerHTML = `
            <div class="edit-minus flex-shrink-0" onclick="deleteAlarm('${alarm.id}', event)">
                <svg class="w-5 h-5 text-ios-red/75" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4 11H8v-2h8v2z"/>
                </svg>
            </div>

            <div class="flex-1 flex flex-col cursor-pointer pl-1" onclick="handleRowClick('${alarm.id}')">
                <div class="flex items-baseline space-x-1 mb-0.5">
                    <span class="text-[16px] font-medium text-ios-text tracking-tight leading-tight">${alarm.label}</span>
                </div>
                <div class="text-[12.5px] text-ios-subtext font-medium flex items-center tracking-tight">
                    <svg class="w-3.5 h-3.5 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                    ${timeFormat} cycle • ${soundName}
                </div>
            </div>

            <div class="flex-shrink-0 pl-2 flex items-center h-full">
                <div class="chevron-right">
                    <svg class="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"></path></svg>
                </div>
                <div class="switch-container ${isEditMode ? 'hidden' : 'block'}">
                    <input type="checkbox" class="ios-switch" ${alarm.active ? 'checked' : ''} onchange="toggleAlarm('${alarm.id}', this.checked, event)">
                </div>
            </div>
        `;
        list.appendChild(item);
    });
    document.getElementById('btn-edit-mode').innerText = isEditMode ? 'Done' : 'Edit';
}

document.getElementById('btn-edit-mode').addEventListener('click', () => {
    if(alarms.length === 0) return;
    isEditMode = !isEditMode;
    renderAlarmsList();
});

window.handleRowClick = function(id) {
    openEdit(id);
};

window.toggleAlarm = function(id, state, event) {
    if(event) event.stopPropagation();
    const alarm = alarms.find(a => a.id === id);
    if (alarm) {
        alarm.active = state;
        saveToStorage();
        renderAlarmsList();
        manageTimer(alarm);
    }
};

document.getElementById('btn-add').addEventListener('click', () => {
    isEditMode = false;
    renderAlarmsList();
    openEdit(null);
});

document.getElementById('btn-cancel').addEventListener('click', () => {
    document.getElementById('screen-edit').classList.add('screen-hidden-bottom');
});

function openEdit(id) {
    editingId = id;
    const screen = document.getElementById('screen-edit');
    const title = document.getElementById('edit-title');
    const deleteBtn = document.getElementById('delete-container');
    const wrapper = document.getElementById('picker-wrapper');
    
    if (wrapper) wrapper.classList.remove('shake');

    if (id) {
        const alarm = alarms.find(a => a.id === id);
        title.innerText = "Edit Alarm";
        document.getElementById('input-label').value = alarm.label;
        setPickerValue('picker-min', alarm.min);
        setPickerValue('picker-sec', alarm.sec);
        tempSelectedSound = alarm.sound || 'low_beep';
        deleteBtn.classList.remove('hidden');
    } else {
        title.innerText = "New Alarm";
        document.getElementById('input-label').value = "Alarm";
        setPickerValue('picker-min', 0);
        setPickerValue('picker-sec', 0);
        tempSelectedSound = 'low_beep';
        deleteBtn.classList.add('hidden');
    }
    
    updateSoundLabel();
    if (screen) screen.classList.remove('screen-hidden-bottom');
}

document.getElementById('btn-save').addEventListener('click', () => {
    const min = getPickerValue('picker-min');
    const sec = getPickerValue('picker-sec');
    
    if (min === 0 && sec === 0) {
        const wrapper = document.getElementById('picker-wrapper');
        if (wrapper) {
            wrapper.classList.remove('shake');
            void wrapper.offsetWidth; 
            wrapper.classList.add('shake');
        }
        return;
    }

    let label = document.getElementById('input-label').value.trim();
    if(!label) label = "Alarm";

    if (editingId) {
        const alarm = alarms.find(a => a.id === editingId);
        alarm.min = min;
        alarm.sec = sec;
        alarm.label = label;
        alarm.sound = tempSelectedSound;
        if(alarm.active) manageTimer(alarm, true); 
    } else {
        const newAlarm = {
            id: 'al_' + Date.now(),
            min: min,
            sec: sec,
            label: label,
            sound: tempSelectedSound,
            active: true
        };
        alarms.push(newAlarm);
        manageTimer(newAlarm);
    }

    saveToStorage();
    isEditMode = false;
    renderAlarmsList();
    document.getElementById('screen-edit').classList.add('screen-hidden-bottom');
});

window.deleteAlarm = function(id, event) {
    if(event) event.stopPropagation();
    alarms = alarms.filter(a => a.id !== id);
    if(alarmTimers[id]) {
        clearInterval(alarmTimers[id].intervalId);
        delete alarmTimers[id];
    }
    saveToStorage();
    if(alarms.length === 0) isEditMode = false;
    renderAlarmsList();
    document.getElementById('screen-edit').classList.add('screen-hidden-bottom');
}
document.getElementById('btn-delete-alarm').addEventListener('click', () => {
    if(editingId) deleteAlarm(editingId);
});

document.getElementById('btn-open-sound').addEventListener('click', () => {
    renderSoundList();
    document.getElementById('screen-sound').classList.remove('screen-hidden-right');
});

document.getElementById('btn-back-sound').addEventListener('click', () => {
    updateSoundLabel();
    document.getElementById('screen-sound').classList.add('screen-hidden-right');
});

function updateSoundLabel() {
    const predefined = SoundLibrary.find(s => s.id === tempSelectedSound);
    if (predefined) {
        document.getElementById('label-current-sound').innerText = predefined.name;
    } else if (tempSelectedSound.startsWith('custom_')) {
        const custom = customRecordings.find(r => r.id === tempSelectedSound);
        document.getElementById('label-current-sound').innerText = custom ? custom.name : 'Unknown';
    }
}

function renderSoundList() {
    const simpleList = document.getElementById('sound-list-simple');
    const melodicList = document.getElementById('sound-list-melodic');
    const customList = document.getElementById('sound-list-custom');
    if (!simpleList || !melodicList || !customList) return;
    
    simpleList.innerHTML = '';
    melodicList.innerHTML = '';
    
    customList.innerHTML = `
        <div class="list-item min-h-[48px] cursor-pointer active:bg-gray-50 pr-4 ml-0 pl-4 transition-colors" id="btn-record">
            <span class="text-[15px] font-medium text-ios-orange" id="record-text">Record Voice Note</span>
        </div>
    `;
    
    customRecordings.forEach(rec => {
        const isSelected = tempSelectedSound === rec.id;
        customList.innerHTML += `
            <div class="list-item min-h-[48px] items-center justify-between pr-4 ml-0 pl-4">
                <div class="flex-shrink-0 w-6 h-full flex items-center cursor-pointer" onclick="selectSound('${rec.id}')">
                    ${isSelected ? '<svg class="w-5 h-5 text-ios-orange" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path></svg>' : '<div class="w-5 h-5"></div>'}
                </div>
                <input type="text" class="text-[15px] font-medium text-ios-text bg-transparent outline-none flex-1 truncate p-0 m-0 border-none appearance-none focus:ring-0 mr-2" value="${rec.name}" onchange="updateCustomName('${rec.id}', this.value)" onkeydown="handleEnterBlur(event)" placeholder="Recording Name">
                <div class="flex items-center space-x-2.5 flex-shrink-0">
                    <button onclick="playCustom('${rec.id}', event)" class="text-ios-orange p-1 btn-press"><svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"></path></svg></button>
                    <button onclick="deleteCustom('${rec.id}', event)" class="text-ios-red p-1 btn-press"><svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"></path></svg></button>
                </div>
            </div>
        `;
    });
    document.getElementById('btn-record').addEventListener('click', handleRecordClick);

    SoundLibrary.forEach(sound => {
        if(sound.cat === 'custom') return;

        const isSelected = tempSelectedSound === sound.id;
        const html = `
            <div class="list-item min-h-[48px] cursor-pointer active:bg-gray-50 flex items-center pr-4 ml-0 pl-4 transition-colors" onclick="selectSound('${sound.id}')">
                <span class="text-[15px] font-medium text-ios-text flex-1">${sound.name}</span>
                ${isSelected ? `<svg class="w-5 h-5 text-ios-orange" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path></svg>` : '<div class="w-5 h-5"></div>'}
            </div>
        `;
        if(sound.cat === 'simple') simpleList.innerHTML += html;
        else if(sound.cat === 'melodic') melodicList.innerHTML += html;
    });
}

window.selectSound = function(id) {
    tempSelectedSound = id;
    playSound(id);
    renderSoundList();
}

function manageTimer(alarm, forceRestart = false) {
    if (alarmTimers[alarm.id]) {
        clearInterval(alarmTimers[alarm.id].intervalId);
        delete alarmTimers[alarm.id];
    }

    if (!alarm.active) return;

    const totalMs = (alarm.min * 60 + alarm.sec) * 1000;
    if(totalMs <= 0) return;

    const timerObj = {
        nextTick: Date.now() + totalMs,
        intervalId: null
    };

    timerObj.intervalId = setInterval(() => {
        const now = Date.now();
        if (now >= timerObj.nextTick) {
            playSound(alarm.sound);
            
            const row = document.getElementById(`row-${alarm.id}`);
            if(row) {
                row.classList.add('bg-blue-50/70');
                setTimeout(() => row.classList.remove('bg-blue-50/70'), 1000);
            }
            
            timerObj.nextTick = Date.now() + totalMs;
        }
    }, 500); 

    alarmTimers[alarm.id] = timerObj;
}

function bootTimers() {
    alarms.forEach(alarm => {
        if(alarm.active) manageTimer(alarm, true);
    });
}

function makeScrollable(containerId) {
    const slider = document.getElementById(containerId);
    if (!slider) return;
    
    let isDown = false;
    let startY;
    let scrollTop;

    slider.addEventListener('mousedown', (e) => {
        if(e.target.tagName.toLowerCase() === 'input') return;
        isDown = true;
        startY = e.pageY - slider.offsetTop;
        scrollTop = slider.scrollTop;
    });
    slider.addEventListener('mouseleave', () => { isDown = false; });
    slider.addEventListener('mouseup', () => { isDown = false; });
    slider.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        e.preventDefault();
        const y = e.pageY - slider.offsetTop;
        const walk = (y - startY) * 1.5;
        slider.scrollTop = scrollTop - walk;
    });
}

resetScreensToHome();
renderPicker('picker-min', 120);
renderPicker('picker-sec', 59);
renderAlarmsList();
bootTimers();

makeScrollable('main-scroll');
makeScrollable('edit-scroll');
makeScrollable('sound-scroll');

window.addEventListener('pageshow', () => { resetScreensToHome(); });
window.addEventListener('load', () => { resetScreensToHome(); });