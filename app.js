/* ==========================================================================
   AuraFit App Engine
   ========================================================================== */

// 1. GLOBAL STATE DEFINITION
const AppState = {
  users: [],             // Registered users database
  currentUser: null,     // Currently logged in user session
  logs: {},              // Activity logs database: { userId: { 'YYYY-MM-DD': { steps, exercise, water, sleep, mood, calories } } }
  activeView: 'landing', // Active routing screen
  charts: {}             // Active Chart.js instances
};

// Default configurations
const DEFAULT_GOALS = {
  steps: 10000,
  exercise: 45,
  water: 3.0,
  sleep: 8.0,
  calories: 2000
};

const DEFAULT_PROFILE = {
  age: 28,
  weight: 70,
  height: 175,
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop'
};

const MOCK_MOTIVATIONAL_QUOTES = [
  "\"The only bad workout is the one that didn't happen. Small choices build life-changing habits.\"",
  "\"Motivation is what gets you started. Habit is what keeps you going.\"",
  "\"Your body can stand almost anything. It's your mind that you have to convince.\"",
  "\"Energy flows where focus goes. Focus on your strength, hydration, and recovery today.\"",
  "\"Success isn't always about greatness. It's about consistency. Consistent hard work leads to success.\"",
  "\"Hydration is key. Your muscles need water to stay strong and recover. Drink up!\""
];

// Emojis for Mood
const MOOD_EMOJIS = {
  Energetic: '⚡',
  Good: '😊',
  Neutral: '😐',
  Tired: '🥱',
  Stressed: '😫'
};

// 2. BOOTSTRAP SYSTEM ON LOAD
document.addEventListener("DOMContentLoaded", () => {
  // Load database from LocalStorage
  loadDatabase();
  
  // Set current date selector default
  const todayStr = getTodayDateString();
  const dateSelector = document.getElementById('globalDateSelector');
  if (dateSelector) {
    dateSelector.value = todayStr;
    dateSelector.max = todayStr; // Prevent logging future activities
  }

  // Set up event listeners
  setupEventListeners();

  // Handle SPA routing URL hashes
  window.addEventListener('hashchange', handleRouting);
  handleRouting(); // Call once on start to match initial hash

  // Render icons using Lucide
  lucide.createIcons();

  // Dismiss Splash Screen loader after a beautiful glow animation delay
  setTimeout(() => {
    const splash = document.getElementById('splashScreen');
    if (splash) {
      splash.classList.add('fade-out');
    }
  }, 1800);
});

// Helper: Get today's local date YYYY-MM-DD
function getTodayDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 3. STORAGE & DATA MANAGEMENT
function loadDatabase() {
  const localUsers = localStorage.getItem('aurafit_users');
  const localLogs = localStorage.getItem('aurafit_logs');
  const localSession = localStorage.getItem('aurafit_session');

  AppState.users = localUsers ? JSON.parse(localUsers) : [];
  AppState.logs = localLogs ? JSON.parse(localLogs) : {};

  if (localSession) {
    const sessionEmail = JSON.parse(localSession);
    const matchedUser = AppState.users.find(u => u.email === sessionEmail);
    if (matchedUser) {
      AppState.currentUser = matchedUser;
      updateAuthUI(true);
    }
  }

  // Load theme preference
  const isDarkMode = localStorage.getItem('aurafit_theme') === 'dark';
  if (isDarkMode) {
    document.body.classList.add('dark-mode');
    document.body.classList.remove('light-mode');
    toggleThemeButtonIcon(true);
  } else {
    document.body.classList.add('light-mode');
    document.body.classList.remove('dark-mode');
    toggleThemeButtonIcon(false);
  }
}

function saveDatabase() {
  localStorage.setItem('aurafit_users', JSON.stringify(AppState.users));
  localStorage.setItem('aurafit_logs', JSON.stringify(AppState.logs));
  if (AppState.currentUser) {
    localStorage.setItem('aurafit_session', JSON.stringify(AppState.currentUser.email));
  } else {
    localStorage.removeItem('aurafit_session');
  }
}

// 4. ROUTING AND NAVIGATION
function handleRouting() {
  const hash = window.location.hash || '#landing';
  const targetView = hash.substring(1);
  
  // Set up views mapping
  const privateViews = ['dashboard', 'tracker', 'reports', 'insights', 'profile'];
  
  // Auth guarding
  if (privateViews.includes(targetView) && !AppState.currentUser) {
    window.location.hash = '#auth';
    showToast('Access Required', 'Please register or sign in to access that fitness feature.', 'info');
    return;
  }

  if (targetView === 'auth' && AppState.currentUser) {
    window.location.hash = '#dashboard';
    return;
  }

  // Deactivate old view
  const activeViewEl = document.querySelector('.view-panel.active-view');
  if (activeViewEl) {
    activeViewEl.classList.remove('active-view');
  }

  // Activate new view
  const targetViewEl = document.getElementById(`${targetView}-view`);
  if (targetViewEl) {
    targetViewEl.classList.add('active-view');
    AppState.activeView = targetView;
  } else {
    // Fallback if view doesn't exist
    document.getElementById('landing-view').classList.add('active-view');
    AppState.activeView = 'landing';
  }

  // Update navigation link highlights
  document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
    if (link.getAttribute('data-view') === AppState.activeView) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Load view-specific contents
  onViewLoaded(AppState.activeView);

  // Scroll to top
  window.scrollTo(0, 0);

  // Close mobile drawer on routing
  const sidebar = document.getElementById('appSidebar');
  if (sidebar) sidebar.classList.remove('sidebar-open');
}

// Triggered whenever a screen view transitions in
function onViewLoaded(viewName) {
  if (!AppState.currentUser) {
    document.getElementById('topBarGreeting').innerText = "Hello, Wellness Searcher!";
    document.getElementById('topBarSubheading').innerText = "Welcome to AuraFit health tracking.";
    return;
  }

  // Personalized Greeting
  document.getElementById('topBarGreeting').innerText = `Hello, ${AppState.currentUser.name}!`;
  
  // Setup motivational quote
  const quoteIndex = Math.floor(Math.random() * MOCK_MOTIVATIONAL_QUOTES.length);
  document.getElementById('motivationQuote').innerText = MOCK_MOTIVATIONAL_QUOTES[quoteIndex];

  // Specific View loaders
  switch(viewName) {
    case 'dashboard':
      refreshDashboard();
      break;
    case 'tracker':
      refreshTracker();
      break;
    case 'reports':
      refreshReports();
      break;
    case 'insights':
      refreshAIInsights();
      break;
    case 'profile':
      refreshProfile();
      break;
  }
}

// 5. REGULAR DOM EVENTS CAPTURES
function setupEventListeners() {
  // Mobile toggle drawer
  document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    document.getElementById('appSidebar').classList.add('sidebar-open');
  });
  document.getElementById('mobileCloseBtn').addEventListener('click', () => {
    document.getElementById('appSidebar').classList.remove('sidebar-open');
  });

  // Dark Mode toggle
  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    document.body.classList.toggle('light-mode', !isDark);
    localStorage.setItem('aurafit_theme', isDark ? 'dark' : 'light');
    toggleThemeButtonIcon(isDark);
    showToast('Theme Updated', `Switched to ${isDark ? 'Dark' : 'Light'} appearance mode.`, 'success');
    
    // Redraw reports charts to recalculate colors for axis lines
    if (AppState.activeView === 'reports') {
      refreshReports();
    }
  });

  // Notifications bell toggle
  const notificationBtn = document.getElementById('notificationBtn');
  const notificationDropdown = document.getElementById('notificationDropdown');
  notificationBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    notificationDropdown.classList.toggle('active');
  });
  document.addEventListener('click', (e) => {
    if (!notificationDropdown.contains(e.target) && e.target !== notificationBtn) {
      notificationDropdown.classList.remove('active');
    }
  });

  document.getElementById('clearNotificationsBtn').addEventListener('click', () => {
    clearNotifications();
  });

  // Date Sync Listener (For Tracker dates forms)
  const globalDateSelector = document.getElementById('globalDateSelector');
  globalDateSelector.addEventListener('change', () => {
    if (AppState.activeView === 'tracker') {
      refreshTracker();
    } else if (AppState.activeView === 'dashboard') {
      refreshDashboard();
    }
  });

  // Auth Forms Logic Toggles
  const tabLoginBtn = document.getElementById('tabLoginBtn');
  const tabRegisterBtn = document.getElementById('tabRegisterBtn');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');

  tabLoginBtn.addEventListener('click', () => {
    tabLoginBtn.classList.add('active');
    tabRegisterBtn.classList.remove('active');
    loginForm.classList.add('active-form');
    registerForm.classList.remove('active-form');
  });

  tabRegisterBtn.addEventListener('click', () => {
    tabRegisterBtn.classList.add('active');
    tabLoginBtn.classList.remove('active');
    registerForm.classList.add('active-form');
    loginForm.classList.remove('active-form');
  });

  // Sign Up Form Submission
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleRegister();
  });

  // Sign In Form Submission
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleLogin();
  });

  // Logout Click
  document.getElementById('sidebarLogoutBtn').addEventListener('click', (e) => {
    e.preventDefault();
    handleLogout();
  });

  // Register Password Strength Evaluator
  const registerPassword = document.getElementById('registerPassword');
  const pwdStrengthBar = document.getElementById('pwdStrengthBar');
  const pwdStrengthText = document.getElementById('pwdStrengthText');
  const strengthFill = pwdStrengthBar.querySelector('.strength-fill');

  registerPassword.addEventListener('input', () => {
    const val = registerPassword.value;
    let strength = 0;
    if (val.length >= 6) strength += 25;
    if (/[A-Z]/.test(val)) strength += 25;
    if (/[0-9]/.test(val)) strength += 25;
    if (/[^A-Za-z0-9]/.test(val)) strength += 25;

    strengthFill.style.width = `${strength}%`;
    if (strength <= 25) {
      strengthFill.style.backgroundColor = 'var(--danger)';
      pwdStrengthText.innerText = 'Weak password (try adding uppercase/numbers)';
    } else if (strength <= 75) {
      strengthFill.style.backgroundColor = 'var(--warning)';
      pwdStrengthText.innerText = 'Moderate password strength';
    } else {
      strengthFill.style.backgroundColor = 'var(--primary)';
      pwdStrengthText.innerText = 'Strong secure password!';
    }
  });

  // Activity Form Logger Form handler
  document.getElementById('activityLogForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveActivityLog();
  });

  // Sample Mock Loader Button (UX Enhancement)
  document.getElementById('loadMockDataBtn').addEventListener('click', () => {
    loadSampleMockLogs();
  });

  // Profile Form submit
  document.getElementById('profileInfoForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveProfileInfo();
  });

  // Profile Goals form submit
  document.getElementById('goalsConfigForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveGoalsConfig();
  });

  // Profile Range slider helpers
  setupGoalsRangeListeners();

  // Avatar Upload Mock
  document.getElementById('avatarUploadInput').addEventListener('change', (e) => {
    handleAvatarUpload(e);
  });

  // Export PDF Button
  document.getElementById('exportPdfBtn').addEventListener('click', () => {
    window.print();
  });
}

function toggleThemeButtonIcon(isDark) {
  const darkIcon = document.querySelector('.dark-icon');
  const lightIcon = document.querySelector('.light-icon');
  if (isDark) {
    darkIcon.style.display = 'none';
    lightIcon.style.display = 'block';
  } else {
    darkIcon.style.display = 'block';
    lightIcon.style.display = 'none';
  }
}

// 6. BUSINESS LOGIC: AUTHENTICATION FLOW
function handleRegister() {
  const name = document.getElementById('registerName').value.trim();
  const email = document.getElementById('registerEmail').value.trim();
  const password = document.getElementById('registerPassword').value;
  const emailErr = document.getElementById('registerEmailError');
  const pwdErr = document.getElementById('registerPasswordError');

  emailErr.innerText = '';
  pwdErr.innerText = '';

  // Email validations
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    emailErr.innerText = 'Please enter a valid email address.';
    return;
  }

  // Strength check
  if (password.length < 6) {
    pwdErr.innerText = 'Password must be at least 6 characters.';
    return;
  }

  // Duplicate Check
  const emailExists = AppState.users.some(u => u.email.toLowerCase() === email.toLowerCase());
  if (emailExists) {
    emailErr.innerText = 'This email address is already registered.';
    return;
  }

  // Create User Schema
  const newUser = {
    name,
    email,
    password, // Store flat locally
    profile: { ...DEFAULT_PROFILE },
    goals: { ...DEFAULT_GOALS }
  };
  newUser.profile.name = name;

  AppState.users.push(newUser);
  AppState.currentUser = newUser;
  
  saveDatabase();
  updateAuthUI(true);
  
  // Seed welcome notification
  addNotification('Welcome to AuraFit!', 'Setup your wellness goals in the profile tab to customize targets.', 'success');
  showToast('Account Created', `Welcome aboard, ${name}! Your wellness logs are ready.`, 'success');

  // Route to dashboard
  window.location.hash = '#dashboard';
  
  // Clear form fields
  document.getElementById('registerForm').reset();
  document.getElementById('pwdStrengthBar').querySelector('.strength-fill').style.width = '0';
  document.getElementById('pwdStrengthText').innerText = 'Enter a strong password.';
}

function handleLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const emailErr = document.getElementById('loginEmailError');
  const pwdErr = document.getElementById('loginPasswordError');

  emailErr.innerText = '';
  pwdErr.innerText = '';

  const matchedUser = AppState.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!matchedUser) {
    emailErr.innerText = 'Account email address not found.';
    return;
  }

  if (matchedUser.password !== password) {
    pwdErr.innerText = 'Incorrect password entered.';
    return;
  }

  AppState.currentUser = matchedUser;
  
  // Check remember me option
  const remember = document.getElementById('rememberMe').checked;
  if (remember) {
    localStorage.setItem('aurafit_session', JSON.stringify(email));
  } else {
    localStorage.removeItem('aurafit_session');
  }

  saveDatabase();
  updateAuthUI(true);
  
  showToast('Welcome Back', `Successfully signed in as ${matchedUser.name}!`, 'success');
  window.location.hash = '#dashboard';
  
  document.getElementById('loginForm').reset();
}

function handleLogout() {
  AppState.currentUser = null;
  localStorage.removeItem('aurafit_session');
  
  // Clean charts
  destroyAllCharts();
  
  updateAuthUI(false);
  
  showToast('Signed Out', 'You have been securely signed out.', 'info');
  window.location.hash = '#landing';
}

function updateAuthUI(isLoggedIn) {
  const authOnlyEls = document.querySelectorAll('.auth-only');
  const sidebarProfile = document.getElementById('sidebarProfileCard');
  const sidebarAuthBtn = document.getElementById('sidebarAuthBtn');
  const sidebarLogoutBtn = document.getElementById('sidebarLogoutBtn');
  const dateSelectorWrapper = document.querySelector('.date-selector-wrapper');

  if (isLoggedIn) {
    // Show stats controls, menu options
    authOnlyEls.forEach(el => el.style.display = 'block');
    if (sidebarProfile) sidebarProfile.style.display = 'flex';
    if (sidebarAuthBtn) sidebarAuthBtn.style.display = 'none';
    if (sidebarLogoutBtn) sidebarLogoutBtn.style.display = 'flex';
    if (dateSelectorWrapper) dateSelectorWrapper.style.display = 'block';

    // Populate Sidebar profile elements
    document.getElementById('sidebarUserName').innerText = AppState.currentUser.name;
    document.getElementById('sidebarAvatar').src = AppState.currentUser.profile.avatar || DEFAULT_PROFILE.avatar;
  } else {
    // Hide private views
    authOnlyEls.forEach(el => el.style.display = 'none');
    if (sidebarProfile) sidebarProfile.style.display = 'none';
    if (sidebarAuthBtn) sidebarAuthBtn.style.display = 'flex';
    if (sidebarLogoutBtn) sidebarLogoutBtn.style.display = 'none';
    if (dateSelectorWrapper) dateSelectorWrapper.style.display = 'none';
  }
}

// Avatar upload mock (reader base64 encoding storage)
function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  if (file.size > 2 * 1024 * 1024) {
    showToast('File Too Large', 'Please upload a smaller image (less than 2MB).', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = function(evt) {
    const base64Url = evt.target.result;
    
    // Save to active profile
    AppState.currentUser.profile.avatar = base64Url;
    
    // Update visuals
    document.getElementById('sidebarAvatar').src = base64Url;
    document.getElementById('profileAvatar').src = base64Url;
    
    // Update DB
    const uIdx = AppState.users.findIndex(u => u.email === AppState.currentUser.email);
    if (uIdx !== -1) {
      AppState.users[uIdx] = AppState.currentUser;
    }
    saveDatabase();
    showToast('Avatar Updated', 'Your profile image was refreshed successfully.', 'success');
  };
  reader.readAsDataURL(file);
}


// 7. BUSINESS LOGIC: DASHBOARD UPDATER
function refreshDashboard() {
  const selectedDate = document.getElementById('globalDateSelector').value;
  const user = AppState.currentUser;
  
  // Set subheading date message
  const dateFormatted = new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  document.getElementById('topBarSubheading').innerText = `Daily details for ${dateFormatted}`;

  // Retrieve today logs
  const userLogs = AppState.logs[user.email] || {};
  const dayLog = userLogs[selectedDate] || { steps: 0, exercise: 0, water: 0, sleep: 0, mood: 'None', calories: 0 };

  // 1. Text Metrics
  document.getElementById('dashStepsVal').innerText = Number(dayLog.steps).toLocaleString();
  document.getElementById('dashDurationVal').innerHTML = `${dayLog.exercise} <span class="unit">mins</span>`;
  document.getElementById('dashCaloriesVal').innerHTML = `${dayLog.calories} <span class="unit">kcal</span>`;
  document.getElementById('dashWaterVal').innerHTML = `${dayLog.water.toFixed(1)} <span class="unit">L</span>`;
  document.getElementById('dashSleepVal').innerHTML = `${dayLog.sleep} <span class="unit">hrs</span>`;
  
  const moodValEl = document.getElementById('dashMoodVal');
  const moodSubEl = document.getElementById('dashMoodSub');
  if (dayLog.mood && dayLog.mood !== 'None') {
    const emoji = MOOD_EMOJIS[dayLog.mood] || '😊';
    moodValEl.innerHTML = `${emoji} ${dayLog.mood}`;
    moodSubEl.innerText = 'Feeling logged for today';
  } else {
    moodValEl.innerText = 'None';
    moodSubEl.innerText = 'Not logged yet';
  }

  // 2. Goal Text Labels
  document.getElementById('dashStepsGoalText').innerText = `Goal: ${user.goals.steps.toLocaleString()} steps`;
  document.getElementById('dashDurationGoalText').innerText = `Goal: ${user.goals.exercise} mins`;
  document.getElementById('dashCaloriesGoalText').innerText = `Target: ${user.goals.calories} kcal`;
  document.getElementById('dashWaterGoalText').innerText = `Goal: ${user.goals.water.toFixed(1)} L`;
  document.getElementById('dashSleepGoalText').innerText = `Goal: ${user.goals.sleep} hrs`;

  // 3. Progress Fill bars calculations
  const stepsPct = Math.min(100, Math.round((dayLog.steps / user.goals.steps) * 100)) || 0;
  const durationPct = Math.min(100, Math.round((dayLog.exercise / user.goals.exercise) * 100)) || 0;
  const caloriesPct = Math.min(100, Math.round((dayLog.calories / user.goals.calories) * 100)) || 0;
  const waterPct = Math.min(100, Math.round((dayLog.water / user.goals.water) * 100)) || 0;
  const sleepPct = Math.min(100, Math.round((dayLog.sleep / user.goals.sleep) * 100)) || 0;

  document.getElementById('dashStepsBar').style.width = `${stepsPct}%`;
  document.getElementById('dashDurationBar').style.width = `${durationPct}%`;
  document.getElementById('dashCaloriesBar').style.width = `${caloriesPct}%`;
  document.getElementById('dashWaterBar').style.width = `${waterPct}%`;
  document.getElementById('dashSleepBar').style.width = `${sleepPct}%`;

  // 4. Score Circle computations
  const healthScore = calculateHealthScore(dayLog, user.goals);
  document.getElementById('dashboardHealthVal').innerText = healthScore;

  // Animate Gauge Ring
  const gaugeFill = document.getElementById('dashboardHealthGauge');
  const circumference = 2 * Math.PI * 50; // r=50 -> 314.159
  const offset = circumference - (healthScore / 100) * circumference;
  gaugeFill.style.strokeDasharray = `${circumference}`;
  gaugeFill.style.strokeDashoffset = `${offset}`;

  // Hackathon Score breakdown details display
  const stepsCont = Math.round(Math.min(1.0, dayLog.steps / user.goals.steps) * 40);
  const sleepCont = Math.round(Math.min(1.0, dayLog.sleep / user.goals.sleep) * 25);
  const waterCont = Math.round(Math.min(1.0, dayLog.water / user.goals.water) * 15);
  const exerciseCont = Math.round(Math.min(1.0, dayLog.exercise / user.goals.exercise) * 20);
  const breakdownStr = `Steps: ${stepsCont}/40 • Sleep: ${sleepCont}/25 • Water: ${waterCont}/15 • Exercise: ${exerciseCont}/20`;

  // Apply visual colors for gauge score
  if (healthScore >= 80) {
    gaugeFill.style.stroke = 'var(--primary)'; // Green
    document.getElementById('dashboardHealthDesc').innerHTML = `<strong>Great shape!</strong> ${breakdownStr}`;
  } else if (healthScore >= 50) {
    gaugeFill.style.stroke = 'var(--secondary)'; // Blue
    document.getElementById('dashboardHealthDesc').innerHTML = `<strong>Healthy state!</strong> ${breakdownStr}`;
  } else {
    gaugeFill.style.stroke = 'var(--danger)'; // Red
    document.getElementById('dashboardHealthDesc').innerHTML = `<strong>Active steps needed:</strong> ${breakdownStr}`;
  }

  // 5. Update Preview AI Insight card
  updateDashboardAIPreview(healthScore);
}

// Compute the daily overall Health score based on weighted factors
function calculateHealthScore(log, goals) {
  if (log.steps === 0 && log.exercise === 0 && log.water === 0 && log.sleep === 0) {
    return 0; // Return zero if nothing has been logged for that date
  }

  // Hackathon Formula: Steps 40%, Sleep 25%, Water 15%, Exercise 20%
  const stepsContribution = Math.min(1.0, log.steps / goals.steps) * 40;
  const sleepContribution = Math.min(1.0, log.sleep / goals.sleep) * 25;
  const waterContribution = Math.min(1.0, log.water / goals.water) * 15;
  const exerciseContribution = Math.min(1.0, log.exercise / goals.exercise) * 20;

  const score = stepsContribution + sleepContribution + waterContribution + exerciseContribution;
  return Math.round(score);
}

function updateDashboardAIPreview(score) {
  const previewBox = document.getElementById('dashboardInsightPreview');
  const user = AppState.currentUser;
  const userLogs = AppState.logs[user.email] || {};
  const logsCount = Object.keys(userLogs).length;

  if (logsCount === 0) {
    previewBox.innerHTML = `
      <i data-lucide="sparkles"></i>
      <p>No activity logs recorded. Head to the <strong>Log Activity</strong> tab to get started!</p>
    `;
    lucide.createIcons();
    return;
  }

  // Basic diagnostic messages based on todays overall health score
  let text = '';
  if (score >= 90) {
    text = "Excellent routine today! You've matched your target levels. Consistent output builds long-term success.";
  } else if (score >= 70) {
    text = "A solid, healthy day! Increase hydration or take a small walk to push your metrics further.";
  } else if (score > 0) {
    text = "A start! Try targeting one metric tomorrow - like increasing water or getting in a quick workout.";
  } else {
    text = "No logs added for today. Add steps and sleep details to generate your health score!";
  }

  previewBox.innerHTML = `
    <i data-lucide="sparkles"></i>
    <p>${text}</p>
  `;
  lucide.createIcons();
}


// 8. BUSINESS LOGIC: LOGGING ACTIVITY SYSTEM
function refreshTracker() {
  const selectedDate = document.getElementById('globalDateSelector').value;
  const user = AppState.currentUser;

  // Date format label helper
  const dateFormatted = new Date(selectedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  document.getElementById('trackerLogDateDisplay').innerText = `Date: ${dateFormatted}`;

  // Retrieve today log
  const userLogs = AppState.logs[user.email] || {};
  const dayLog = userLogs[selectedDate];

  const logForm = document.getElementById('activityLogForm');
  
  if (dayLog) {
    // Populate form with existing values for modifications
    document.getElementById('inputSteps').value = dayLog.steps;
    document.getElementById('inputExercise').value = dayLog.exercise;
    document.getElementById('inputWater').value = dayLog.water;
    document.getElementById('inputSleep').value = dayLog.sleep;
    
    // Set mood radio selection
    const moodRadios = document.getElementsByName('inputMood');
    moodRadios.forEach(radio => {
      if (radio.value === dayLog.mood) {
        radio.checked = true;
      }
    });
  } else {
    // Empty reset form values
    logForm.reset();
    // Recheck default mood radio
    document.querySelector('input[name="inputMood"][value="Good"]').checked = true;
  }

  // Populate history logs table list
  refreshHistoryTable();
}

function saveActivityLog() {
  const selectedDate = document.getElementById('globalDateSelector').value;
  const user = AppState.currentUser;

  const steps = parseInt(document.getElementById('inputSteps').value) || 0;
  const exercise = parseInt(document.getElementById('inputExercise').value) || 0;
  const water = parseFloat(document.getElementById('inputWater').value) || 0.0;
  const sleep = parseFloat(document.getElementById('inputSleep').value) || 0.0;
  
  // Find checked mood
  let mood = 'Good';
  const moodRadios = document.getElementsByName('inputMood');
  for (let r of moodRadios) {
    if (r.checked) {
      mood = r.value;
      break;
    }
  }

  // Calculate calories burned automatically: steps conversion + active exercise minutes
  const caloriesBurned = Math.round((steps * 0.04) + (exercise * 7.5));

  // Build Log Schema
  const dayLog = {
    steps,
    exercise,
    water,
    sleep,
    mood,
    calories: caloriesBurned
  };

  // Save to DB
  if (!AppState.logs[user.email]) {
    AppState.logs[user.email] = {};
  }
  
  const isUpdate = !!AppState.logs[user.email][selectedDate];
  AppState.logs[user.email][selectedDate] = dayLog;
  
  saveDatabase();
  refreshHistoryTable();
  
  // Trigger Toast Notification
  showToast(
    isUpdate ? 'Activity Updated' : 'Activity Saved', 
    `Logged metrics for ${selectedDate}. Calories burned: ${caloriesBurned} kcal.`, 
    'success'
  );

  // Check achievements unlocks
  checkAndAwardBadges();

  // If date logged matches today, trigger a goals notification
  const todayStr = getTodayDateString();
  if (selectedDate === todayStr) {
    checkTodayGoalsMet(dayLog, user.goals);
  }
}

function checkTodayGoalsMet(log, goals) {
  if (log.steps >= goals.steps) {
    addNotification('Steps Target Met!', `Awesome job! You walked ${log.steps.toLocaleString()} steps today.`, 'success');
  }
  if (log.water >= goals.water) {
    addNotification('Hydration Goal Reached!', `Great job! You drank ${log.water.toFixed(1)}L of water.`, 'success');
  }
  if (log.sleep >= goals.sleep) {
    addNotification('Sleep Goal Reached!', `Well rested! You slept for ${log.sleep} hours.`, 'success');
  }
  if (log.exercise >= goals.exercise) {
    addNotification('Workout Goal Complete!', `Kept moving! You completed ${log.exercise} mins of exercise.`, 'success');
  }
}

function refreshHistoryTable() {
  const user = AppState.currentUser;
  const userLogs = AppState.logs[user.email] || {};
  const tbody = document.getElementById('historyTableBody');

  // Clear tbody
  tbody.innerHTML = '';

  const datesSorted = Object.keys(userLogs).sort((a, b) => new Date(b) - new Date(a));

  if (datesSorted.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-table">No logs recorded yet. Use the form above to add a log!</td>
      </tr>
    `;
    return;
  }

  datesSorted.forEach(dateStr => {
    const log = userLogs[dateStr];
    const emoji = MOOD_EMOJIS[log.mood] || '';
    const tr = document.createElement('tr');
    
    // Check if the current date is selected
    const isSelected = dateStr === document.getElementById('globalDateSelector').value;
    if (isSelected) {
      tr.style.backgroundColor = 'rgba(76, 175, 80, 0.05)';
    }

    tr.innerHTML = `
      <td><strong>${dateStr}</strong></td>
      <td>${Number(log.steps).toLocaleString()}</td>
      <td>${log.exercise} mins</td>
      <td>${log.water.toFixed(1)} L</td>
      <td>${log.sleep} hrs</td>
      <td><span class="mood-pill" title="Mood: ${log.mood}">${emoji} ${log.mood}</span></td>
      <td>
        <button class="btn-delete-log" data-date="${dateStr}" title="Delete this log">
          <i data-lucide="trash-2"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Attach delete listeners
  tbody.querySelectorAll('.btn-delete-log').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const dateToDelete = btn.getAttribute('data-date');
      if (confirm(`Are you sure you want to delete the log for ${dateToDelete}?`)) {
        deleteActivityLog(dateToDelete);
      }
    });
  });

  lucide.createIcons();
}

function deleteActivityLog(dateStr) {
  const user = AppState.currentUser;
  if (AppState.logs[user.email] && AppState.logs[user.email][dateStr]) {
    delete AppState.logs[user.email][dateStr];
    saveDatabase();
    refreshHistoryTable();
    showToast('Log Deleted', `Activity log for ${dateStr} was removed.`, 'warning');
    
    if (dateStr === document.getElementById('globalDateSelector').value) {
      document.getElementById('activityLogForm').reset();
    }
  }
}

// 9. UX BOOST: SEED MOCK LOGS (For charts showcase)
function loadSampleMockLogs() {
  const user = AppState.currentUser;
  if (!user) return;

  const mockLogs = {};
  const today = new Date();
  
  // Create logs for past 7 days
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    // Variance calculations
    const stepSeed = [8200, 4800, 10200, 9300, 5600, 11400, 7200][i];
    const waterSeed = [2.2, 1.5, 3.2, 2.6, 1.8, 3.4, 2.1][i];
    const sleepSeed = [7.5, 6.0, 8.0, 7.0, 5.5, 8.5, 7.0][i];
    const durationSeed = [35, 20, 50, 40, 15, 60, 30][i];
    const moodSeed = ['Good', 'Neutral', 'Energetic', 'Good', 'Tired', 'Energetic', 'Neutral'][i];

    mockLogs[dateStr] = {
      steps: stepSeed,
      exercise: durationSeed,
      water: waterSeed,
      sleep: sleepSeed,
      mood: moodSeed,
      calories: Math.round((stepSeed * 0.04) + (durationSeed * 7.5))
    };
  }

  AppState.logs[user.email] = mockLogs;
  saveDatabase();
  refreshHistoryTable();
  showToast('Sample Data Loaded', 'Populated logs history with 7 days of sample training sessions.', 'success');
  addNotification('Sample Data Active', 'Check the Analytics and AI Insights screens to examine dynamic representations.', 'info');
  
  if (AppState.activeView === 'tracker') {
    refreshTracker();
  }
}

// 10. BUSINESS LOGIC: CHARTS & ANALYTICS
function refreshReports() {
  const user = AppState.currentUser;
  const userLogs = AppState.logs[user.email] || {};
  
  // Sort dates
  const dates = Object.keys(userLogs).sort((a, b) => new Date(a) - new Date(b));
  
  // Get last 7 entries for charting
  const recentDates = dates.slice(-7);
  
  // Default fallbacks if empty logs
  let labelDates = recentDates;
  let stepsData = recentDates.map(d => userLogs[d].steps);
  let caloriesData = recentDates.map(d => userLogs[d].calories);
  let waterData = recentDates.map(d => userLogs[d].water);
  let sleepData = recentDates.map(d => userLogs[d].sleep);
  
  if (recentDates.length === 0) {
    // Setup placeholder chart structures
    labelDates = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    stepsData = [0, 0, 0, 0, 0, 0, 0];
    caloriesData = [0, 0, 0, 0, 0, 0, 0];
    waterData = [0, 0, 0, 0, 0, 0, 0];
    sleepData = [0, 0, 0, 0, 0, 0, 0];
  }

  // Identify dark mode colors configurations
  const isDark = document.body.classList.contains('dark-mode');
  const fontColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';

  destroyAllCharts();

  // Chart 1: Weekly Steps & Calories (Dual Axis)
  const ctxWeekly = document.getElementById('weeklyActivityChart').getContext('2d');
  AppState.charts.weekly = new Chart(ctxWeekly, {
    type: 'bar',
    data: {
      labels: labelDates,
      datasets: [
        {
          label: 'Steps Taken',
          data: stepsData,
          backgroundColor: 'rgba(76, 175, 80, 0.65)',
          borderColor: 'var(--primary)',
          borderWidth: 1,
          yAxisID: 'ySteps'
        },
        {
          label: 'Calories Burned (kcal)',
          data: caloriesData,
          type: 'line',
          borderColor: 'var(--purple)',
          backgroundColor: 'rgba(156, 39, 176, 0.1)',
          tension: 0.35,
          borderWidth: 3,
          yAxisID: 'yCalories',
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: fontColor, font: { family: 'Outfit' } } }
      },
      scales: {
        x: { grid: { color: gridColor }, ticks: { color: fontColor } },
        ySteps: {
          type: 'linear',
          position: 'left',
          grid: { color: gridColor },
          ticks: { color: fontColor },
          title: { display: true, text: 'Steps count', color: fontColor }
        },
        yCalories: {
          type: 'linear',
          position: 'right',
          grid: { drawOnChartArea: false },
          ticks: { color: fontColor },
          title: { display: true, text: 'Calories (kcal)', color: fontColor }
        }
      }
    }
  });

  // Chart 2: Calories vs Daily Goal
  const ctxCal = document.getElementById('caloriesChart').getContext('2d');
  AppState.charts.calories = new Chart(ctxCal, {
    type: 'line',
    data: {
      labels: labelDates,
      datasets: [
        {
          label: 'Burned Calories',
          data: caloriesData,
          borderColor: 'var(--danger)',
          backgroundColor: 'rgba(239, 83, 80, 0.05)',
          tension: 0.3,
          borderWidth: 3,
          fill: true
        },
        {
          label: 'Goal Target',
          data: labelDates.map(() => user.goals.calories),
          borderColor: 'rgba(239, 83, 80, 0.3)',
          borderDash: [5, 5],
          borderWidth: 2,
          pointStyle: 'none',
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: fontColor } }
      },
      scales: {
        x: { grid: { color: gridColor }, ticks: { color: fontColor } },
        y: { grid: { color: gridColor }, ticks: { color: fontColor } }
      }
    }
  });

  // Chart 3: Sleep Analysis (Bar with colored moods annotation)
  const ctxSleep = document.getElementById('sleepChart').getContext('2d');
  const sleepBgColors = recentDates.map(d => {
    const mood = userLogs[d].mood;
    if (mood === 'Energetic') return 'rgba(33, 150, 243, 0.7)';  // Blue
    if (mood === 'Good') return 'rgba(76, 175, 80, 0.7)';       // Green
    if (mood === 'Neutral') return 'rgba(255, 179, 0, 0.7)';    // Yellow
    if (mood === 'Tired') return 'rgba(156, 39, 176, 0.7)';     // Purple
    return 'rgba(239, 83, 80, 0.7)';                            // Red
  });

  AppState.charts.sleep = new Chart(ctxSleep, {
    type: 'bar',
    data: {
      labels: labelDates,
      datasets: [
        {
          label: 'Hours Slept',
          data: sleepData,
          backgroundColor: sleepBgColors.length > 0 ? sleepBgColors : 'rgba(156, 39, 176, 0.5)',
          borderColor: 'var(--purple)',
          borderWidth: 1,
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: { grid: { color: gridColor }, ticks: { color: fontColor } },
        y: { grid: { color: gridColor }, ticks: { color: fontColor }, title: { display: true, text: 'Hours', color: fontColor } }
      }
    }
  });

  // Chart 4: Water Intake (Hydration Trends)
  const ctxWater = document.getElementById('waterChart').getContext('2d');
  AppState.charts.water = new Chart(ctxWater, {
    type: 'line',
    data: {
      labels: labelDates,
      datasets: [
        {
          label: 'Water Intake (Liters)',
          data: waterData,
          borderColor: 'var(--cyan)',
          backgroundColor: 'rgba(0, 188, 212, 0.1)',
          tension: 0.2,
          borderWidth: 3,
          fill: true
        },
        {
          label: 'Daily Target',
          data: labelDates.map(() => user.goals.water),
          borderColor: 'rgba(0, 188, 212, 0.3)',
          borderDash: [5, 5],
          borderWidth: 2,
          pointStyle: 'none',
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: fontColor } }
      },
      scales: {
        x: { grid: { color: gridColor }, ticks: { color: fontColor } },
        y: { grid: { color: gridColor }, ticks: { color: fontColor } }
      }
    }
  });
}

function destroyAllCharts() {
  if (AppState.charts.weekly) AppState.charts.weekly.destroy();
  if (AppState.charts.calories) AppState.charts.calories.destroy();
  if (AppState.charts.sleep) AppState.charts.sleep.destroy();
  if (AppState.charts.water) AppState.charts.water.destroy();
  AppState.charts = {};
}


// 11. BUSINESS LOGIC: AI INSIGHTS ENGINE
function refreshAIInsights() {
  const user = AppState.currentUser;
  const userLogs = AppState.logs[user.email] || {};
  const dates = Object.keys(userLogs);
  
  // Calculate average performance metrics
  let totalSteps = 0, totalSleep = 0, totalWater = 0, totalExercise = 0, totalScore = 0;
  let count = dates.length;

  dates.forEach(d => {
    const log = userLogs[d];
    totalSteps += log.steps;
    totalSleep += log.sleep;
    totalWater += log.water;
    totalExercise += log.exercise;
    totalScore += calculateHealthScore(log, user.goals);
  });

  const avgSteps = count > 0 ? Math.round(totalSteps / count) : 0;
  const avgSleep = count > 0 ? (totalSleep / count) : 0;
  const avgWater = count > 0 ? (totalWater / count) : 0;
  const avgExercise = count > 0 ? Math.round(totalExercise / count) : 0;
  const avgScore = count > 0 ? Math.round(totalScore / count) : 0;

  // 1. Render Health Ring Score
  document.getElementById('insightsHealthScoreVal').innerText = avgScore;
  const healthRing = document.getElementById('insightsHealthRing');
  const circumference = 2 * Math.PI * 42; // r=42 -> 263.89
  const offset = circumference - (avgScore / 100) * circumference;
  healthRing.style.strokeDasharray = `${circumference}`;
  healthRing.style.strokeDashoffset = `${offset}`;

  // 2. Goal completion calculation
  let goalScoreSum = 0;
  if (count > 0) {
    dates.forEach(d => {
      const log = userLogs[d];
      let met = 0;
      if (log.steps >= user.goals.steps) met++;
      if (log.water >= user.goals.water) met++;
      if (log.sleep >= user.goals.sleep) met++;
      if (log.exercise >= user.goals.exercise) met++;
      goalScoreSum += (met / 4) * 100;
    });
  }
  const avgGoalMetPct = count > 0 ? Math.round(goalScoreSum / count) : 0;
  
  document.getElementById('insightsGoalPctVal').innerText = `${avgGoalMetPct}%`;
  document.getElementById('insightsGoalPctBar').style.width = `${avgGoalMetPct}%`;

  // 3. Render Achievements Grid (Unlocked / Grey out)
  renderAchievements(userLogs);

  // 4. Generate Recommendations list
  const recList = document.getElementById('insightsSuggestionsList');
  const diagSummary = document.getElementById('insightsSummaryText');
  recList.innerHTML = '';

  if (count === 0) {
    recList.innerHTML = `
      <li class="empty-suggestion">
        <div class="suggestion-icon"><i data-lucide="info"></i></div>
        <div class="suggestion-text">Enter log entries in the Activity Tracker tab to receive personalized feedback.</div>
      </li>
    `;
    diagSummary.innerText = "Log a few days of activities to allow AuraFit AI to analyze details, diagnose trends, and deliver a comprehensive weekly health diagnosis.";
    lucide.createIcons();
    return;
  }

  // Build AI Diagnostics text
  let summaryText = `Over the past ${count} recorded log entry periods, you maintained a physical health consistency index of ${avgGoalMetPct}%. `;
  if (avgScore >= 85) {
    summaryText += `Your habits indicate an highly structured health lifestyle. Your active steps average is ${avgSteps.toLocaleString()} and sleep duration is around ${avgSleep.toFixed(1)} hours. Maintaining this level of physical wellness is exceptional for stress control.`;
  } else if (avgScore >= 60) {
    summaryText += `You are on the right track! You are averaging ${avgSteps.toLocaleString()} daily steps and ${avgWater.toFixed(1)}L of hydration. Adjusting sleep ratios slightly earlier could provide extra cellular recovery benefits.`;
  } else {
    summaryText += `Your fitness logging profile suggests substantial opportunities for recovery. Hydration ranges are around ${avgWater.toFixed(1)}L (target: ${user.goals.water.toFixed(1)}L). Implementing a targeted 10-minute movement plan will rapidly elevate heart rate variables.`;
  }
  diagSummary.innerText = summaryText;

  // Add recommendations
  let recs = [];

  // Rules: Steps
  if (avgSteps < user.goals.steps * 0.85) {
    const diffPct = Math.round((1 - (avgSteps / user.goals.steps)) * 100);
    recs.push({
      type: 'warning',
      text: `You walked ${diffPct}% less than your target average this week. Try reaching ${user.goals.steps.toLocaleString()} steps tomorrow.`
    });
  } else {
    recs.push({
      type: 'success',
      text: `Outstanding walking consistency! You are averaging ${avgSteps.toLocaleString()} steps daily.`
    });
  }

  // Rules: Sleep
  if (avgSleep < 7.0) {
    recs.push({
      type: 'warning',
      text: `Your sleep average is below 7 hours (${avgSleep.toFixed(1)} hrs). Consider sleeping 30 minutes earlier to assist mental cognition and muscle recovery.`
    });
  } else if (avgSleep >= user.goals.sleep) {
    recs.push({
      type: 'success',
      text: `Excellent rest. Your sleep averages matches your target of ${user.goals.sleep} hours.`
    });
  }

  // Rules: Water
  if (avgWater < user.goals.water) {
    recs.push({
      type: 'warning',
      text: `Hydration levels are low (averaging ${avgWater.toFixed(1)}L). Increase water intake to reach your goal of ${user.goals.water.toFixed(1)}L.`
    });
  } else {
    recs.push({
      type: 'success',
      text: `Good hydration levels! You are staying refreshed with ${avgWater.toFixed(1)}L daily.`
    });
  }

  // Rules: Mood / Stress
  const fatigueCount = dates.filter(d => ['Tired', 'Stressed'].includes(userLogs[d].mood)).length;
  if (fatigueCount >= 3) {
    recs.push({
      type: 'info',
      text: `We detected fatigue/stress in ${fatigueCount} logs. Prioritize 10-minute mindfulness/breathing sessions to stabilize heart metrics.`
    });
  }

  // Output items
  recs.forEach(r => {
    const icon = r.type === 'success' ? 'check' : (r.type === 'warning' ? 'alert-triangle' : 'info');
    const li = document.createElement('li');
    li.className = `suggestion-${r.type}`;
    li.innerHTML = `
      <div class="suggestion-icon"><i data-lucide="${icon}"></i></div>
      <div class="suggestion-text">${r.text}</div>
    `;
    recList.appendChild(li);
  });

  lucide.createIcons();
}

// 12. BUSINESS LOGIC: ACHIEVEMENTS & BADGES
function renderAchievements(logs) {
  const dates = Object.keys(logs);
  
  // Badge targets checks
  const badges = [
    {
      id: 'early_bird',
      name: 'Sleep Guru',
      req: 'Sleep >= 8 hours',
      icon: 'moon',
      check: () => dates.some(d => logs[d].sleep >= 8.0)
    },
    {
      id: 'hydration_hero',
      name: 'Hydration Hero',
      req: 'Water >= 3.0 Liters',
      icon: 'droplet',
      check: () => dates.some(d => logs[d].water >= 3.0)
    },
    {
      id: 'ultra_walker',
      name: 'Ultra Walker',
      req: 'Steps >= 10,000',
      icon: 'footprints',
      check: () => dates.some(d => logs[d].steps >= 10000)
    },
    {
      id: 'active_streak',
      name: 'Active Streak',
      req: 'Exercise >= 60 mins',
      icon: 'zap',
      check: () => dates.some(d => logs[d].exercise >= 60)
    },
    {
      id: 'balance',
      name: 'Energetic Mood',
      req: 'Mood Energetic 2+ times',
      icon: 'smile',
      check: () => dates.filter(d => logs[d].mood === 'Energetic').length >= 2
    },
    {
      id: 'century_club',
      name: 'Century Club',
      req: 'Health Score 90+',
      icon: 'award',
      check: () => dates.some(d => calculateHealthScore(logs[d], AppState.currentUser.goals) >= 90)
    }
  ];

  const grid = document.getElementById('badgesGrid');
  grid.innerHTML = '';
  let unlockedCount = 0;

  badges.forEach(b => {
    const isUnlocked = dates.length > 0 && b.check();
    if (isUnlocked) unlockedCount++;

    const div = document.createElement('div');
    div.className = `badge-item ${isUnlocked ? 'unlocked' : ''}`;
    div.innerHTML = `
      <i data-lucide="${b.icon}"></i>
      <span class="badge-title">${b.name}</span>
      <span class="badge-requirement">${b.req}</span>
    `;
    grid.appendChild(div);
  });

  document.getElementById('badgeCounter').innerText = `${unlockedCount} / ${badges.length} Unlocked`;
  lucide.createIcons();
}

function checkAndAwardBadges() {
  const user = AppState.currentUser;
  const userLogs = AppState.logs[user.email] || {};
  const dates = Object.keys(userLogs);
  
  const currentUnlocked = [];
  
  // Checking rule sets matching
  if (dates.some(d => userLogs[d].sleep >= 8.0)) currentUnlocked.push('Sleep Guru');
  if (dates.some(d => userLogs[d].water >= 3.0)) currentUnlocked.push('Hydration Hero');
  if (dates.some(d => userLogs[d].steps >= 10000)) currentUnlocked.push('Ultra Walker');
  if (dates.some(d => userLogs[d].exercise >= 60)) currentUnlocked.push('Active Streak');
  if (dates.filter(d => userLogs[d].mood === 'Energetic').length >= 2) currentUnlocked.push('Energetic Mood');
  if (dates.some(d => calculateHealthScore(userLogs[d], user.goals) >= 90)) currentUnlocked.push('Century Club');

  // Verify against previously cached achievements stored
  const prevBadgesStr = localStorage.getItem(`aurafit_badges_${user.email}`) || '[]';
  const prevBadges = JSON.parse(prevBadgesStr);

  currentUnlocked.forEach(b => {
    if (!prevBadges.includes(b)) {
      // Award new Badge Toast and Notification!
      showToast('Achievement Unlocked!', `Congratulations! You unlocked the [${b}] badge. Check AI Insights.`, 'success');
      addNotification('Achievement Unlocked', `You earned the new achievement badge: "${b}"!`, 'success');
    }
  });

  localStorage.setItem(`aurafit_badges_${user.email}`, JSON.stringify(currentUnlocked));
}


// 13. BUSINESS LOGIC: PROFILE & GOAL SETTING
function refreshProfile() {
  const user = AppState.currentUser;
  
  // Set Profile Name display
  document.getElementById('profileNameDisplay').innerText = user.name;
  document.getElementById('profileAvatar').src = user.profile.avatar || DEFAULT_PROFILE.avatar;

  // Populate Input Fields
  document.getElementById('profileNameInput').value = user.name;
  document.getElementById('profileAgeInput').value = user.profile.age;
  document.getElementById('profileWeightInput').value = user.profile.weight;
  document.getElementById('profileHeightInput').value = user.profile.height;

  // Set sliders goals value positions
  document.getElementById('goalSteps').value = user.goals.steps;
  document.getElementById('goalStepsValue').innerText = `${Number(user.goals.steps).toLocaleString()} steps`;

  document.getElementById('goalExercise').value = user.goals.exercise;
  document.getElementById('goalExerciseValue').innerText = `${user.goals.exercise} mins`;

  document.getElementById('goalWater').value = user.goals.water;
  document.getElementById('goalWaterValue').innerText = `${user.goals.water.toFixed(2)} L`;

  document.getElementById('goalSleep').value = user.goals.sleep;
  document.getElementById('goalSleepValue').innerText = `${user.goals.sleep.toFixed(1)} hrs`;

  document.getElementById('goalCalories').value = user.goals.calories;
  document.getElementById('goalCaloriesValue').innerText = `${Number(user.goals.calories).toLocaleString()} kcal`;
}

function saveProfileInfo() {
  const user = AppState.currentUser;
  const name = document.getElementById('profileNameInput').value.trim();
  const age = parseInt(document.getElementById('profileAgeInput').value) || 28;
  const weight = parseInt(document.getElementById('profileWeightInput').value) || 70;
  const height = parseInt(document.getElementById('profileHeightInput').value) || 175;

  if (name.length < 2) {
    showToast('Input Error', 'Name must be at least 2 characters.', 'error');
    return;
  }

  // Update profile
  user.name = name;
  user.profile.age = age;
  user.profile.weight = weight;
  user.profile.height = height;

  // Save to DB
  const idx = AppState.users.findIndex(u => u.email === user.email);
  if (idx !== -1) {
    AppState.users[idx] = user;
  }
  
  saveDatabase();
  
  // Sync display names
  document.getElementById('sidebarUserName').innerText = name;
  document.getElementById('topBarGreeting').innerText = `Hello, ${name}!`;
  
  showToast('Profile Saved', 'Personal biometrics configuration updated successfully.', 'success');
}

function saveGoalsConfig() {
  const user = AppState.currentUser;

  const steps = parseInt(document.getElementById('goalSteps').value);
  const exercise = parseInt(document.getElementById('goalExercise').value);
  const water = parseFloat(document.getElementById('goalWater').value);
  const sleep = parseFloat(document.getElementById('goalSleep').value);
  const calories = parseInt(document.getElementById('goalCalories').value);

  // Update goals
  user.goals = {
    steps,
    exercise,
    water,
    sleep,
    calories
  };

  // Save DB
  const idx = AppState.users.findIndex(u => u.email === user.email);
  if (idx !== -1) {
    AppState.users[idx] = user;
  }
  saveDatabase();
  
  showToast('Goals Updated', 'Custom daily health goals targets updated successfully.', 'success');
  
  // Check if badges need updating based on new goal thresholds
  checkAndAwardBadges();
}

function setupGoalsRangeListeners() {
  const rangeSteps = document.getElementById('goalSteps');
  const valSteps = document.getElementById('goalStepsValue');
  rangeSteps.addEventListener('input', () => {
    valSteps.innerText = `${Number(rangeSteps.value).toLocaleString()} steps`;
  });

  const rangeExercise = document.getElementById('goalExercise');
  const valExercise = document.getElementById('goalExerciseValue');
  rangeExercise.addEventListener('input', () => {
    valExercise.innerText = `${rangeExercise.value} mins`;
  });

  const rangeWater = document.getElementById('goalWater');
  const valWater = document.getElementById('goalWaterValue');
  rangeWater.addEventListener('input', () => {
    valWater.innerText = `${parseFloat(rangeWater.value).toFixed(2)} L`;
  });

  const rangeSleep = document.getElementById('goalSleep');
  const valSleep = document.getElementById('goalSleepValue');
  rangeSleep.addEventListener('input', () => {
    valSleep.innerText = `${parseFloat(rangeSleep.value).toFixed(1)} hrs`;
  });

  const rangeCal = document.getElementById('goalCalories');
  const valCal = document.getElementById('goalCaloriesValue');
  rangeCal.addEventListener('input', () => {
    valCal.innerText = `${Number(rangeCal.value).toLocaleString()} kcal`;
  });
}


// 14. SUPPORTING SYSTEM: TOASTS & REALTIME ALERTS
function showToast(title, msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'check-circle-2';
  if (type === 'info') icon = 'info';
  else if (type === 'warning') icon = 'alert-triangle';
  else if (type === 'error') icon = 'x-circle';

  toast.innerHTML = `
    <div class="toast-icon"><i data-lucide="${icon}"></i></div>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      <div class="toast-msg">${msg}</div>
    </div>
    <button class="toast-close-btn"><i data-lucide="x"></i></button>
  `;

  container.appendChild(toast);
  lucide.createIcons();

  // Toast close button listener
  toast.querySelector('.toast-close-btn').addEventListener('click', () => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  });

  // Self dismiss after 4 seconds
  setTimeout(() => {
    if (toast.parentNode) {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }
  }, 4000);
}


// 15. NOTIFICATION DROPDOWN SYSTEM
function addNotification(title, text, type = 'info') {
  const email = AppState.currentUser ? AppState.currentUser.email : 'guest';
  const key = `aurafit_notifications_${email}`;
  const notisStr = localStorage.getItem(key) || '[]';
  const notifications = JSON.parse(notisStr);

  const newNoti = {
    id: Date.now().toString(),
    title,
    text,
    type,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };

  notifications.unshift(newNoti);
  // Cap at 10 notifications max for size limits
  if (notifications.length > 10) {
    notifications.pop();
  }

  localStorage.setItem(key, JSON.stringify(notifications));
  renderNotificationsList();
}

function renderNotificationsList() {
  const email = AppState.currentUser ? AppState.currentUser.email : 'guest';
  const key = `aurafit_notifications_${email}`;
  const notisStr = localStorage.getItem(key) || '[]';
  const notifications = JSON.parse(notisStr);

  const list = document.getElementById('notificationList');
  const badge = document.getElementById('notificationBadge');

  list.innerHTML = '';

  if (notifications.length === 0) {
    list.innerHTML = `<li class="empty-notification">No new notifications.</li>`;
    badge.style.display = 'none';
    return;
  }

  // Show badge counts
  badge.innerText = notifications.length;
  badge.style.display = 'flex';

  notifications.forEach(n => {
    let icon = 'bell';
    if (n.type === 'success') icon = 'award';
    else if (n.type === 'warning') icon = 'alert-triangle';
    else if (n.type === 'danger') icon = 'x-circle';

    const li = document.createElement('li');
    li.className = 'notification-item';
    li.innerHTML = `
      <div class="noti-icon noti-icon-${n.type}"><i data-lucide="${icon}"></i></div>
      <div class="noti-content">
        <div class="noti-text"><strong>${n.title}</strong>: ${n.text}</div>
        <span class="noti-time">${n.time}</span>
      </div>
    `;
    list.appendChild(li);
  });

  lucide.createIcons();
}

function clearNotifications() {
  const email = AppState.currentUser ? AppState.currentUser.email : 'guest';
  const key = `aurafit_notifications_${email}`;
  localStorage.setItem(key, '[]');
  renderNotificationsList();
  showToast('Notifications Cleared', 'All stored activity prompts removed.', 'success');
}
