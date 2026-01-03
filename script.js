// Production Line Simulator State
const state = {
  // Materials (units per minute)
  materials: 30,

  // Forming (units per minute)
  forming_base: 30,
  forming_variation: 3,
  forming_queue: 0,
  forming_prod: 0,
  forming_rate: 0, // Current production rate in units/min

  // CNC (units per minute)
  cnc_base: 30,
  cnc_variation: 3,
  cnc_queue: 0,
  cnc_prod: 0,
  cnc_rate: 0, // Current production rate in units/min

  // Buffing (units per minute)
  buffing_base: 29,
  buffing_variation: 2,
  buffing_queue: 0,
  buffing_prod: 0,
  buffing_rate: 0, // Current production rate in units/min

  // Completed
  completed: 0,
  elapsed_time: 0,
  is_running: false,
  start_time: null,
  last_time: null,
  interval_id: null,
};

// DOM Elements
const elements = {
  elapsedTime: document.getElementById("elapsed-time"),
  materialsPerMinute: document.getElementById("materials-per-minute"),
  formingQueue: document.getElementById("forming-queue"),
  formingProduction: document.getElementById("forming-production"),
  formingRange: document.getElementById("forming-range"),
  cncQueue: document.getElementById("cnc-queue"),
  cncProduction: document.getElementById("cnc-production"),
  cncRange: document.getElementById("cnc-range"),
  buffingQueue: document.getElementById("buffing-queue"),
  buffingProduction: document.getElementById("buffing-production"),
  buffingRange: document.getElementById("buffing-range"),
  completedCount: document.getElementById("completed-count"),
  startBtn: document.getElementById("start-btn"),
  stopBtn: document.getElementById("stop-btn"),
  showBtn: document.getElementById("show-btn"),
  resetBtn: document.getElementById("reset-btn"),
  settingsBtn: document.getElementById("settings-btn"),
  settingsModal: document.getElementById("settings-modal"),
  closeModal: document.querySelector(".close"),
};

// Utility Functions
function getRandomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Core Simulation Logic
function advance(deltaTimeMinutes) {
  // Materials supply (units per minute)
  const incoming = state.materials * deltaTimeMinutes;
  state.forming_queue += incoming;

  // Forming (units per minute) - base ± variation
  const formingVariation = getRandomInt(
    -state.forming_variation,
    state.forming_variation
  );
  const formingRate = Math.max(0, state.forming_base + formingVariation); // Ensure non-negative
  const formingAmount = formingRate * deltaTimeMinutes;
  state.forming_prod = Math.min(formingAmount, state.forming_queue);
  // Store the actual throughput rate (what's actually being processed)
  if (deltaTimeMinutes > 0 && state.forming_prod > 0) {
    state.forming_rate = state.forming_prod / deltaTimeMinutes;
  } else if (state.forming_queue === 0) {
    // If no queue, rate is 0
    state.forming_rate = 0;
  }
  // Otherwise keep the last rate
  state.forming_queue -= state.forming_prod;
  state.cnc_queue += state.forming_prod;

  // CNC (units per minute) - base ± variation
  const cncVariation = getRandomInt(-state.cnc_variation, state.cnc_variation);
  const cncRate = Math.max(0, state.cnc_base + cncVariation); // Ensure non-negative
  const cncAmount = cncRate * deltaTimeMinutes;
  state.cnc_prod = Math.min(cncAmount, state.cnc_queue);
  // Store the actual throughput rate (what's actually being processed)
  if (deltaTimeMinutes > 0 && state.cnc_prod > 0) {
    state.cnc_rate = state.cnc_prod / deltaTimeMinutes;
  } else if (state.cnc_queue === 0) {
    // If no queue, rate is 0
    state.cnc_rate = 0;
  }
  // Otherwise keep the last rate
  state.cnc_queue -= state.cnc_prod;
  state.buffing_queue += state.cnc_prod;

  // Buffing (units per minute) - base ± variation
  const buffingVariation = getRandomInt(
    -state.buffing_variation,
    state.buffing_variation
  );
  const buffingRate = Math.max(0, state.buffing_base + buffingVariation); // Ensure non-negative
  const buffingAmount = buffingRate * deltaTimeMinutes;
  state.buffing_prod = Math.min(buffingAmount, state.buffing_queue);
  // Store the actual throughput rate (what's actually being processed)
  if (deltaTimeMinutes > 0 && state.buffing_prod > 0) {
    state.buffing_rate = state.buffing_prod / deltaTimeMinutes;
  } else if (state.buffing_queue === 0) {
    // If no queue, rate is 0
    state.buffing_rate = 0;
  }
  // Otherwise keep the last rate
  state.buffing_queue -= state.buffing_prod;
  state.completed += state.buffing_prod;

  // Update status indicators based on queue status
  updateStatusIndicators();
}

function createFlowDots(container) {
  // Clear existing dots
  container.innerHTML = "";

  // Create 5 dots for smooth animation
  for (let i = 0; i < 5; i++) {
    const dot = document.createElement("div");
    dot.className = "flow-dot";
    container.appendChild(dot);
  }
}

function updateStatusIndicators() {
  const statusFormingCnc = document.getElementById("status-forming-cnc");
  const statusCncBuffing = document.getElementById("status-cnc-buffing");
  const statusBuffingCompleted = document.getElementById(
    "status-buffing-completed"
  );

  // Forming -> CNC: Check CNC queue against CNC production rate
  const cncQueue = state.cnc_queue;
  const cncProductionRate = state.cnc_base; // Use base rate for threshold calculation
  let cncStatus = "status-green";
  if (cncQueue === 0) {
    cncStatus = "status-green";
  } else {
    const queuePercentage = (cncQueue / cncProductionRate) * 100;
    if (queuePercentage < 15) {
      cncStatus = "status-yellow";
    } else {
      cncStatus = "status-red";
    }
  }
  if (statusFormingCnc) {
    const flowDots = statusFormingCnc.querySelector(".flow-dots");
    if (!flowDots.querySelector(".flow-dot")) {
      createFlowDots(flowDots);
    }
    statusFormingCnc.className = `status-indicator ${cncStatus}${
      state.is_running && state.forming_rate > 0 ? " flowing" : ""
    }`;
  }

  // CNC -> Buffing: Check Buffing queue against Buffing production rate
  const buffingQueue = state.buffing_queue;
  const buffingProductionRate = state.buffing_base; // Use base rate for threshold calculation
  let buffingStatus = "status-green";
  if (buffingQueue === 0) {
    buffingStatus = "status-green";
  } else {
    const queuePercentage = (buffingQueue / buffingProductionRate) * 100;
    if (queuePercentage < 15) {
      buffingStatus = "status-yellow";
    } else {
      buffingStatus = "status-red";
    }
  }
  if (statusCncBuffing) {
    const flowDots = statusCncBuffing.querySelector(".flow-dots");
    if (!flowDots.querySelector(".flow-dot")) {
      createFlowDots(flowDots);
    }
    statusCncBuffing.className = `status-indicator ${buffingStatus}${
      state.is_running && state.cnc_rate > 0 ? " flowing" : ""
    }`;
  }

  // Buffing -> Completed: Always green (no queue concept for completed)
  if (statusBuffingCompleted) {
    const flowDots = statusBuffingCompleted.querySelector(".flow-dots");
    if (!flowDots.querySelector(".flow-dot")) {
      createFlowDots(flowDots);
    }
    statusBuffingCompleted.className = `status-indicator status-green${
      state.is_running && state.buffing_rate > 0 ? " flowing" : ""
    }`;
  }
}

function simulationTick() {
  if (!state.is_running) return;

  const currentTime = Date.now();
  let deltaTimeMinutes = 0;

  if (state.last_time) {
    const deltaTimeSeconds = (currentTime - state.last_time) / 1000; // Real time in seconds
    // Scale: 1 real second = 1 simulation minute
    deltaTimeMinutes = deltaTimeSeconds; // Direct conversion: 1 sec = 1 min in simulation
  }

  advance(deltaTimeMinutes);

  // Update elapsed time (in simulation minutes)
  if (state.start_time) {
    const elapsedRealSeconds = (currentTime - state.start_time) / 1000;
    // Convert to simulation minutes (1 real second = 1 simulation minute)
    state.elapsed_time = Math.floor(elapsedRealSeconds);
  }

  state.last_time = currentTime;
  updateDisplay();
  updateStatusIndicators();
}

function updateDisplay() {
  // Update elapsed time (in simulation minutes, where 1 real second = 1 sim minute)
  const hours = Math.floor(state.elapsed_time / 60);
  const minutes = state.elapsed_time % 60;
  let timeStr;
  if (hours > 0) {
    timeStr = `${hours}h ${minutes}m`;
  } else {
    timeStr = `${minutes}m`;
  }
  elements.elapsedTime.textContent = timeStr;

  // Update materials per minute (simulation time)
  elements.materialsPerMinute.textContent = `${state.materials} /min`;

  // Update forming station
  elements.formingQueue.textContent = Math.floor(state.forming_queue);
  // Display production rate in simplified format
  let formingRateDisplay;
  if (state.is_running && state.forming_rate > 0) {
    const ratePerMin = Math.round(state.forming_rate);
    formingRateDisplay = `${ratePerMin} /min`;
  } else {
    formingRateDisplay = "0 /min";
  }
  elements.formingProduction.textContent = formingRateDisplay;
  elements.formingRange.textContent = `${state.forming_base} ± ${state.forming_variation}`;

  // Update CNC station
  elements.cncQueue.textContent = Math.floor(state.cnc_queue);
  // Display production rate in simplified format
  let cncRateDisplay;
  if (state.is_running && state.cnc_rate > 0) {
    const ratePerMin = Math.round(state.cnc_rate);
    cncRateDisplay = `${ratePerMin} /min`;
  } else {
    cncRateDisplay = "0 /min";
  }
  elements.cncProduction.textContent = cncRateDisplay;
  elements.cncRange.textContent = `${state.cnc_base} ± ${state.cnc_variation}`;

  // Update buffing station
  elements.buffingQueue.textContent = Math.floor(state.buffing_queue);
  // Display production rate in simplified format
  let buffingRateDisplay;
  if (state.is_running && state.buffing_rate > 0) {
    const ratePerMin = Math.round(state.buffing_rate);
    buffingRateDisplay = `${ratePerMin} /min`;
  } else {
    buffingRateDisplay = "0 /min";
  }
  elements.buffingProduction.textContent = buffingRateDisplay;
  elements.buffingRange.textContent = `${state.buffing_base} ± ${state.buffing_variation}`;

  // Update completed
  elements.completedCount.textContent = Math.floor(state.completed);

  // Update status indicators
  updateStatusIndicators();
}

function doStart() {
  if (state.is_running) return;

  state.is_running = true;
  const currentTime = Date.now();

  if (!state.start_time) {
    state.start_time = currentTime;
    state.elapsed_time = 0;
  } else {
    // Resume from where we left off
    state.start_time = currentTime - state.elapsed_time * 1000;
  }

  state.last_time = currentTime;

  // Start simulation loop (update every 100ms)
  state.interval_id = setInterval(simulationTick, 100);

  // Update button states
  elements.startBtn.disabled = true;
  elements.stopBtn.disabled = false;
  elements.stopBtn.classList.add("active");
  document.querySelector(".controls").classList.add("running");

  // Focus the stop button for easy keyboard access
  elements.stopBtn.focus();
}

function doStop() {
  if (!state.is_running) return;

  state.is_running = false;

  if (state.interval_id) {
    clearInterval(state.interval_id);
    state.interval_id = null;
  }

  // Update button states
  elements.startBtn.disabled = false;
  elements.stopBtn.disabled = true;
  elements.stopBtn.classList.remove("active");
  document.querySelector(".controls").classList.remove("running");

  // Update status indicators
  updateStatusIndicators();
  updateDisplay();
}

function doShow() {
  updateDisplay();
}

function doReset() {
  // Stop simulation if running
  if (state.is_running) {
    doStop();
  }

  state.materials = 30;
  state.forming_queue = state.forming_prod = state.forming_rate = 0;
  state.cnc_queue = state.cnc_prod = state.cnc_rate = 0;
  state.buffing_queue = state.buffing_prod = state.buffing_rate = 0;
  state.completed = 0;
  state.elapsed_time = 0;
  state.start_time = null;
  state.last_time = null;

  // Reset settings inputs to default values
  document.getElementById("materials-input").value = 30;
  document.getElementById("forming-base").value = 30;
  document.getElementById("forming-variation").value = 3;
  document.getElementById("cnc-base").value = 30;
  document.getElementById("cnc-variation").value = 3;
  document.getElementById("buffing-base").value = 29;
  document.getElementById("buffing-variation").value = 2;

  updateDisplay();
}

// Settings Functions
function openSettings() {
  // Populate settings with current values
  document.getElementById("materials-input").value = state.materials;
  document.getElementById("forming-base").value = state.forming_base;
  document.getElementById("forming-variation").value = state.forming_variation;
  document.getElementById("cnc-base").value = state.cnc_base;
  document.getElementById("cnc-variation").value = state.cnc_variation;
  document.getElementById("buffing-base").value = state.buffing_base;
  document.getElementById("buffing-variation").value = state.buffing_variation;

  elements.settingsModal.style.display = "block";
}

function closeSettings() {
  elements.settingsModal.style.display = "none";
}

function saveMaterials() {
  const value = parseInt(document.getElementById("materials-input").value);
  if (!isNaN(value) && value > 0) {
    state.materials = value;
    updateDisplay();
    alert(`Materials per minute set to ${value}.`);
  } else {
    alert("Please enter a positive integer.");
  }
}

function saveFormingSettings() {
  const base = parseInt(document.getElementById("forming-base").value);
  const variation = parseInt(
    document.getElementById("forming-variation").value
  );

  if (!isNaN(base) && !isNaN(variation) && base > 0 && variation >= 0) {
    state.forming_base = base;
    state.forming_variation = variation;
    updateDisplay();
    alert(`Forming rate set to ${base} ± ${variation} units/min.`);
  } else {
    alert("Invalid values. Base must be > 0 and variation must be ≥ 0.");
  }
}

function saveCNCSettings() {
  const base = parseInt(document.getElementById("cnc-base").value);
  const variation = parseInt(document.getElementById("cnc-variation").value);

  if (!isNaN(base) && !isNaN(variation) && base > 0 && variation >= 0) {
    state.cnc_base = base;
    state.cnc_variation = variation;
    updateDisplay();
    alert(`CNC rate set to ${base} ± ${variation} units/min.`);
  } else {
    alert("Invalid values. Base must be > 0 and variation must be ≥ 0.");
  }
}

function saveBuffingSettings() {
  const base = parseInt(document.getElementById("buffing-base").value);
  const variation = parseInt(
    document.getElementById("buffing-variation").value
  );

  if (!isNaN(base) && !isNaN(variation) && base > 0 && variation >= 0) {
    state.buffing_base = base;
    state.buffing_variation = variation;
    updateDisplay();
    alert(`Buffing rate set to ${base} ± ${variation} units/min.`);
  } else {
    alert("Invalid values. Base must be > 0 and variation must be ≥ 0.");
  }
}

// Event Listeners
document.addEventListener("DOMContentLoaded", () => {
  // Initialize flow dots
  const statusFormingCnc = document.getElementById("status-forming-cnc");
  const statusCncBuffing = document.getElementById("status-cnc-buffing");
  const statusBuffingCompleted = document.getElementById(
    "status-buffing-completed"
  );

  if (statusFormingCnc) {
    const flowDots = statusFormingCnc.querySelector(".flow-dots");
    if (flowDots) createFlowDots(flowDots);
  }
  if (statusCncBuffing) {
    const flowDots = statusCncBuffing.querySelector(".flow-dots");
    if (flowDots) createFlowDots(flowDots);
  }
  if (statusBuffingCompleted) {
    const flowDots = statusBuffingCompleted.querySelector(".flow-dots");
    if (flowDots) createFlowDots(flowDots);
  }

  // Initialize display
  updateDisplay();
  updateStatusIndicators();

  // Button event listeners
  elements.startBtn.addEventListener("click", doStart);
  elements.stopBtn.addEventListener("click", doStop);
  elements.showBtn.addEventListener("click", doShow);
  elements.resetBtn.addEventListener("click", doReset);
  elements.settingsBtn.addEventListener("click", openSettings);

  // Initially disable stop button
  elements.stopBtn.disabled = true;

  // Modal event listeners
  elements.closeModal.addEventListener("click", closeSettings);
  window.addEventListener("click", (event) => {
    if (event.target === elements.settingsModal) {
      closeSettings();
    }
  });

  // Settings save buttons
  document
    .getElementById("save-materials")
    .addEventListener("click", saveMaterials);
  document
    .getElementById("save-forming")
    .addEventListener("click", saveFormingSettings);
  document
    .getElementById("save-cnc")
    .addEventListener("click", saveCNCSettings);
  document
    .getElementById("save-buffing")
    .addEventListener("click", saveBuffingSettings);

  // Keyboard shortcuts - make stopping easier
  document.addEventListener("keydown", (event) => {
    // Escape key or 's' key stops the simulation immediately
    if (
      event.key === "Escape" ||
      (event.key === "s" && !event.shiftKey && !event.ctrlKey && !event.metaKey)
    ) {
      if (state.is_running) {
        event.preventDefault();
        doStop();
      }
    }
    // Enter or Space toggles start/stop
    else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (state.is_running) {
        doStop();
      } else {
        doStart();
      }
    }
    // Shift+S for show
    else if (event.key === "S" && event.shiftKey) {
      event.preventDefault();
      doShow();
    }
  });
});
