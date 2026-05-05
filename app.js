const STRING_TUNING = ["E", "A", "D", "G", "B", "E"];
const CHROMATIC_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const MAX_FRET = 24;
const STORAGE_KEY = "guitarExercises";

const fretboardEl = document.getElementById("fretboard");
const recordingListEl = document.getElementById("recordingList");
const savedSequencesEl = document.getElementById("savedSequences");
const sequenceNameEl = document.getElementById("sequenceName");

const startRecordingBtn = document.getElementById("startRecording");
const stopRecordingBtn = document.getElementById("stopRecording");
const saveSequenceBtn = document.getElementById("saveSequence");
const clearRecordingBtn = document.getElementById("clearRecording");
const playRecordingBtn = document.getElementById("playRecording");

let isRecording = false;
let currentRecording = [];
let savedSequences = loadSequences();
let audioCtx;

function chromaticNoteAt(baseNote, fret) {
  const start = CHROMATIC_NOTES.indexOf(baseNote);
  return CHROMATIC_NOTES[(start + fret) % CHROMATIC_NOTES.length];
}

function naturalNoteAt(baseNote, fret) {
  const chromatic = chromaticNoteAt(baseNote, fret);
  if (!chromatic.includes("#")) return chromatic;

  const nextIndex = (CHROMATIC_NOTES.indexOf(chromatic) + 1) % CHROMATIC_NOTES.length;
  return CHROMATIC_NOTES[nextIndex];
}

function freqFromStringAndFret(stringIndex, fret) {
  const openMidi = [40, 45, 50, 55, 59, 64][stringIndex];
  const midi = openMidi + fret;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createFretboard() {
  fretboardEl.innerHTML = "";

  for (let s = 0; s < STRING_TUNING.length; s += 1) {
    const label = document.createElement("button");
    label.className = "note string-label";
    label.textContent = `String ${6 - s} (${STRING_TUNING[s]})`;
    label.disabled = true;
    fretboardEl.appendChild(label);

    for (let fret = 0; fret <= MAX_FRET; fret += 1) {
      const noteName = naturalNoteAt(STRING_TUNING[s], fret);
      const btn = document.createElement("button");
      btn.className = "note";
      btn.dataset.string = String(s);
      btn.dataset.fret = String(fret);
      btn.dataset.note = noteName;
      btn.textContent = `${fret}\n${noteName}`;
      btn.title = `String ${6 - s}, Fret ${fret}, Note ${noteName}`;
      btn.addEventListener("click", () => onNoteClick(s, fret, noteName));
      fretboardEl.appendChild(btn);
    }
  }
}

function onNoteClick(stringIndex, fret, noteName) {
  if (isRecording) {
    currentRecording.push({ stringIndex, fret, noteName });
    renderCurrentRecording();
    updateButtons();
  }

  highlightStep([{ stringIndex, fret }], 200);
  playNote(freqFromStringAndFret(stringIndex, fret), 0.2);
}

function renderCurrentRecording() {
  recordingListEl.innerHTML = "";
  currentRecording.forEach((step, index) => {
    const li = document.createElement("li");
    li.textContent = `${index + 1}. String ${6 - step.stringIndex}, Fret ${step.fret}, ${step.noteName}`;
    recordingListEl.appendChild(li);
  });
}

function renderSavedSequences() {
  savedSequencesEl.innerHTML = "";
  savedSequences.forEach((sequence, index) => {
    const li = document.createElement("li");
    const playBtn = document.createElement("button");
    playBtn.textContent = `Play: ${sequence.name}`;
    playBtn.addEventListener("click", () => playSequence(sequence.steps));

    const delBtn = document.createElement("button");
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      savedSequences.splice(index, 1);
      persistSequences();
      renderSavedSequences();
    });

    li.appendChild(playBtn);
    li.appendChild(delBtn);
    savedSequencesEl.appendChild(li);
  });
}

function playNote(frequency, duration = 0.35) {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = "triangle";
  osc.frequency.value = frequency;

  gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.3, audioCtx.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start();
  osc.stop(audioCtx.currentTime + duration + 0.02);
}

function highlightStep(steps, duration = 350) {
  const buttons = [];
  for (const step of steps) {
    const selector = `.note[data-string="${step.stringIndex}"][data-fret="${step.fret}"]`;
    const button = fretboardEl.querySelector(selector);
    if (button) {
      button.classList.add("is-playing");
      buttons.push(button);
    }
  }
  setTimeout(() => buttons.forEach((b) => b.classList.remove("is-playing")), duration);
}

async function playSequence(steps) {
  clearSelection();
  for (const step of steps) {
    selectNote(step.stringIndex, step.fret);
    highlightStep([step], 300);
    playNote(freqFromStringAndFret(step.stringIndex, step.fret), 0.28);
    await new Promise((resolve) => setTimeout(resolve, 360));
  }
}

function selectNote(stringIndex, fret) {
  const selector = `.note[data-string="${stringIndex}"][data-fret="${fret}"]`;
  const noteBtn = fretboardEl.querySelector(selector);
  if (noteBtn) noteBtn.classList.add("is-selected");
}

function clearSelection() {
  fretboardEl.querySelectorAll(".note.is-selected").forEach((el) => el.classList.remove("is-selected"));
}

function persistSequences() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSequences));
}

function loadSequences() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function updateButtons() {
  stopRecordingBtn.disabled = !isRecording;
  startRecordingBtn.disabled = isRecording;
  clearRecordingBtn.disabled = currentRecording.length === 0;
  saveSequenceBtn.disabled = currentRecording.length === 0;
  playRecordingBtn.disabled = currentRecording.length === 0;
}

startRecordingBtn.addEventListener("click", () => {
  isRecording = true;
  updateButtons();
});

stopRecordingBtn.addEventListener("click", () => {
  isRecording = false;
  updateButtons();
});

clearRecordingBtn.addEventListener("click", () => {
  currentRecording = [];
  renderCurrentRecording();
  updateButtons();
});

playRecordingBtn.addEventListener("click", () => playSequence(currentRecording));

saveSequenceBtn.addEventListener("click", () => {
  const name = sequenceNameEl.value.trim() || `Exercise ${savedSequences.length + 1}`;
  savedSequences.push({ name, steps: [...currentRecording] });
  persistSequences();
  renderSavedSequences();
  sequenceNameEl.value = "";
});

createFretboard();
renderCurrentRecording();
renderSavedSequences();
updateButtons();
