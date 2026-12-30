// LEARNLIFT Main Application Controller (All 15 Pages & Interactive Features)
(() => {
  const DATA = window.LEARNLIFT_DATA;
  const Store = window.LearnLiftStorage;
  const Alarm = window.LearnLiftAlarm;

  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  const uiState = {
    page: "home",
    authTab: "login", // 'login' | 'register'
    selectedSubjectId: "math",
    selectedLessonIdx: 0,
    lessonMode: "reading", // 'reading' | 'video' | 'quiz'
    videoSlideIdx: 0,
    quizAnswers: {},
    quizSubmitted: false,
    plannerDayFilter: "Today",
    plannerView: "daily", // 'daily' | 'weekly'
    aiMessages: [
      {
        role: "bot",
        text: "Hi! I'm your LEARNLIFT AI Study Assistant (Demo). Ask me about Class 6–8 Mathematics, Science, English, Hindi, SST, Computer, or ask for a quick study tip!"
      }
    ],
    mobileSidebarOpen: false
  };

  const LOGO_SVG = `
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
      <path d="M2 17l10 5 10-5"></path>
      <path d="M2 12l10 5 10-5"></path>
    </svg>
  `;

  // =========================================================================
  // Helpers: Toast, Modals, Stats, Achievements, Rank
  // =========================================================================
  function showToast(message) {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function computeUserMetrics(user) {
    const completedEntries = Object.values(user.completedLessons || {});
    const lessonsCount = completedEntries.length;
    const readings = completedEntries.filter(x => x.mode === "reading").length;
    const videos = completedEntries.filter(x => x.mode === "video").length;

    const quizzes = Object.values(user.quizResults || {});
    const highQuizzes = quizzes.filter(q => q.percentage >= 80).length;
    const perfectQuizzes = quizzes.filter(q => q.percentage === 100).length;
    const avgQuiz = quizzes.length
      ? Math.round(quizzes.reduce((sum, q) => sum + q.percentage, 0) / quizzes.length)
      : 0;

    const tasksDone = (user.plannerTasks || []).filter(t => t.done).length;

    let completedSubjects = 0;
    ["6", "7", "8"].forEach(cls => {
      DATA.subjects.forEach(s => {
        const list = DATA.lessons[cls][s.id];
        if (list.every(l => user.completedLessons[l.id])) completedSubjects++;
      });
    });

    return {
      lessons: lessonsCount,
      readings,
      videos,
      quizzesCount: quizzes.length,
      highQuizzes,
      perfectQuizzes,
      avgQuiz,
      coins: user.coins || 0,
      tasksDone,
      completedSubjects
    };
  }

  function getLeaderboardWithUser(user) {
    const list = DATA.leaderboardSeed.map(entry => ({ ...entry, isMe: false }));
    if (user) {
      list.push({
        name: user.name + " (You)",
        class: user.selectedClass || "—",
        coins: user.coins || 0,
        isMe: true
      });
    }
    list.sort((a, b) => b.coins - a.coins);
    return list;
  }

  function getUserRank(user) {
    const list = getLeaderboardWithUser(user);
    const idx = list.findIndex(item => item.isMe);
    return idx === -1 ? "—" : `#${idx + 1}`;
  }

  function getSubjectProgress(user, classId, subjectId) {
    const lessons = DATA.lessons[classId][subjectId] || [];
    const done = lessons.filter(l => user.completedLessons[l.id]).length;
    const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
    return { done, total: lessons.length, pct };
  }

  function getNextContinueTarget(user) {
    const cls = user.selectedClass || "6";
    for (const subj of DATA.subjects) {
      const list = DATA.lessons[cls][subj.id];
      for (let i = 0; i < list.length; i++) {
        if (!user.completedLessons[list[i].id]) {
          return { classId: cls, subjectId: subj.id, lessonIdx: i, lesson: list[i], subject: subj };
        }
      }
    }
    return {
      classId: cls,
      subjectId: DATA.subjects[0].id,
      lessonIdx: 0,
      lesson: DATA.lessons[cls][DATA.subjects[0].id][0],
      subject: DATA.subjects[0]
    };
  }

  // =========================================================================
  // Navigation & Routing
  // =========================================================================
  function navigate(page) {
    const user = Store.getCurrentUser();
    const protectedPages = [
      "dashboard", "classes", "subjects", "study-zone", "planner",
      "progress", "leaderboard", "achievements", "profile", "ai-assistant", "help"
    ];

    if (protectedPages.includes(page) && !user) {
      uiState.page = "login";
      window.location.hash = "login";
      showToast("Please log in to access your learning dashboard.");
      render();
      return;
    }

    if (user && !user.selectedClass && ["subjects", "study-zone"].includes(page)) {
      uiState.page = "classes";
      window.location.hash = "classes";
      showToast("First, select your class (6, 7, or 8)!");
      render();
      return;
    }

    uiState.page = page;
    uiState.mobileSidebarOpen = false;
    window.location.hash = page;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // =========================================================================
  // Public Pages: Home, Login/Register, Public About
  // =========================================================================
  function renderPublicNav() {
    const user = Store.getCurrentUser();
    return `
      <header class="public-nav">
        <div class="container public-nav-inner">
          <div class="brand-lockup" data-nav="home">
            <div class="brand-logo">${LOGO_SVG}</div>
            <div class="brand-text">
              <span class="brand-name">LEARNLIFT</span>
              <span class="brand-tag">Learn Today. Lead Tomorrow.</span>
            </div>
          </div>
          <nav class="public-nav-links" aria-label="Main navigation">
            <a href="#home" data-nav="home">Home</a>
            <a href="#about-public" data-nav="about-public">About Us</a>
            ${user ? `<a href="#dashboard" data-nav="dashboard">Dashboard</a>` : ""}
          </nav>
          <div class="public-nav-actions">
            ${user ? `
              <button class="btn btn-rose btn-sm" data-nav="dashboard">Go to Dashboard</button>
            ` : `
              <button class="btn btn-outline-light btn-sm" data-nav="login">Login</button>
              <button class="btn btn-rose btn-sm" id="nav-get-started">Get Started</button>
            `}
          </div>
        </div>
      </header>
    `;
  }

  function renderHomePage() {
    return `
      ${renderPublicNav()}
      <main>
        <section class="hero-section">
          <div class="container hero-grid">
            <div>
              <span class="hero-eyebrow">Classes 6th • 7th • 8th</span>
              <h1 class="hero-title">Learn Today.<br/>Lead Tomorrow.</h1>
              <p class="hero-motto">Smart Learning. Better Understanding. Brighter Futures.</p>
              <p class="hero-desc">
                LEARNLIFT brings class-wise notes, YouTube video lectures, lesson-based quizzes,
                a day-wise study planner with alarms, progress tracking, and coin rewards together on one
                student-friendly platform.
              </p>
              <div class="hero-cta">
                <button class="btn btn-rose btn-lg" id="hero-get-started">Get Started Free</button>
                <button class="btn btn-outline-light btn-lg" id="hero-demo-login">Try Demo Student</button>
              </div>
              <div class="hero-stats-row">
                <div class="hero-stat"><strong>3 Classes</strong><span>6th, 7th & 8th</span></div>
                <div class="hero-stat"><strong>18 Subjects</strong><span>6 per Class</span></div>
                <div class="hero-stat"><strong>90 Lessons</strong><span>Notes + Video + Quiz</span></div>
                <div class="hero-stat"><strong>Smart Alarm</strong><span>Day-Wise Planner</span></div>
              </div>
            </div>

            <div class="hero-visual-card">
              <div class="hero-preview-header">
                <div>
                  <div style="font-size:0.78rem; color:var(--dusty-rose); font-weight:700; text-transform:uppercase;">Complete Learning Flow</div>
                  <div style="font-size:1.1rem; font-weight:700;">How LEARNLIFT Works</div>
                </div>
                <span class="badge badge-rose">Interactive</span>
              </div>
              <div class="hero-preview-list">
                <div class="hero-preview-item">
                  <div class="hero-preview-item-left">
                    <span class="hero-step-num">1</span>
                    <div><strong>Select Your Class & Subject</strong><div style="font-size:0.8rem; color:var(--muted-pale);">Class 6, 7, or 8 • 6 core subjects</div></div>
                  </div>
                  <span>🎓</span>
                </div>
                <div class="hero-preview-item">
                  <div class="hero-preview-item-left">
                    <span class="hero-step-num">2</span>
                    <div><strong>Read Notes or Watch Lecture</strong><div style="font-size:0.8rem; color:var(--muted-pale);">Visual slides + Watch on YouTube</div></div>
                  </div>
                  <span>📚</span>
                </div>
                <div class="hero-preview-item">
                  <div class="hero-preview-item-left">
                    <span class="hero-step-num">3</span>
                    <div><strong>Attempt Lesson Quiz</strong><div style="font-size:0.8rem; color:var(--muted-pale);">Unique quiz per chapter</div></div>
                  </div>
                  <span>🧠</span>
                </div>
                <div class="hero-preview-item">
                  <div class="hero-preview-item-left">
                    <span class="hero-step-num">4</span>
                    <div><strong>Earn Coins & Unlock Next</strong><div style="font-size:0.8rem; color:var(--muted-pale);">Climb the leaderboard & win badges</div></div>
                  </div>
                  <span>🪙</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="section-block">
          <div class="container">
            <div class="section-header">
              <span class="section-kicker">Platform Features</span>
              <h2>Everything a Student Needs to Excel</h2>
              <p>Designed to build strong concepts, daily study discipline, and joyful learning habits.</p>
            </div>
            <div class="features-grid">
              <div class="feature-card">
                <div class="feature-icon">📖</div>
                <h3>Reading & Video Options</h3>
                <p>Every lesson offers crisp notes, definitions, examples, AND a lecture mode with a direct "Watch on YouTube" button.</p>
              </div>
              <div class="feature-card">
                <div class="feature-icon">✅</div>
                <h3>Lesson-Wise Quizzes</h3>
                <p>No confusing separate quiz menu—each lesson unlocks its own chapter-specific quiz to test your understanding.</p>
              </div>
              <div class="feature-card">
                <div class="feature-icon">⏰</div>
                <h3>Day-Wise Planner & Alarm</h3>
                <p>Schedule daily or weekly study tasks with live browser alarms and custom ringtones so you never miss study time.</p>
              </div>
              <div class="feature-card">
                <div class="feature-icon">📊</div>
                <h3>Progress Tracking</h3>
                <p>Monitor overall completion, subject-wise progress bars, quiz averages, and your complete activity history.</p>
              </div>
              <div class="feature-card">
                <div class="feature-icon">🏆</div>
                <h3>Coins, Ranks & Badges</h3>
                <p>Earn coins for every quiz, unlock 8 achievement badges, and compete kindly on the student leaderboard.</p>
              </div>
              <div class="feature-card">
                <div class="feature-icon">🤖</div>
                <h3>AI Study Assistant</h3>
                <p>Ask subject questions and get simple explanations, examples, and study strategies anytime.</p>
              </div>
            </div>
          </div>
        </section>

        <section class="section-block journey-strip">
          <div class="container">
            <div class="section-header">
              <span class="section-kicker">Step-by-Step Journey</span>
              <h2>From Login to Mastery</h2>
            </div>
            <div class="journey-steps">
              <div class="journey-step"><div class="journey-step-badge">1</div><h4>Login</h4><p>Create your free student account.</p></div>
              <div class="journey-step"><div class="journey-step-badge">2</div><h4>Pick Class</h4><p>Choose Class 6, 7, or 8 after login.</p></div>
              <div class="journey-step"><div class="journey-step-badge">3</div><h4>Study Zone</h4><p>Read notes or watch YouTube lectures.</p></div>
              <div class="journey-step"><div class="journey-step-badge">4</div><h4>Take Quiz</h4><p>Unlock & pass the lesson quiz.</p></div>
              <div class="journey-step"><div class="journey-step-badge">5</div><h4>Level Up</h4><p>Earn coins & unlock next lesson!</p></div>
            </div>
          </div>
        </section>
      </main>
      <footer class="public-footer">
        <div class="container">
          <p><strong>LEARNLIFT</strong> — Learn Today. Lead Tomorrow. | Smart Learning. Better Understanding. Brighter Futures.</p>
          <p style="margin-top:6px; font-size:0.8rem;">Built with HTML5, CSS3, JavaScript & LocalStorage for Classes 6th, 7th & 8th.</p>
        </div>
      </footer>
    `;
  }

  function renderLoginPage() {
    const isReg = uiState.authTab === "register";
    return `
      ${renderPublicNav()}
      <main class="auth-page">
        <div class="auth-card">
          <div style="text-align:center; margin-bottom:20px;">
            <div class="brand-logo" style="margin:0 auto 10px;">${LOGO_SVG}</div>
            <h1 style="font-size:1.65rem;">${isReg ? "Create Student Account" : "Welcome Back"}</h1>
            <p style="font-size:0.88rem; color:var(--text-secondary);">
              ${isReg ? "Join LEARNLIFT and select your class after logging in." : "Log in to continue your learning journey."}
            </p>
          </div>

          <div class="auth-tabs">
            <button class="auth-tab ${!isReg ? "active" : ""}" id="tab-login">Login</button>
            <button class="auth-tab ${isReg ? "active" : ""}" id="tab-register">Create Account</button>
          </div>

          <form id="auth-form">
            ${isReg ? `
              <div class="form-group">
                <label class="form-label" for="auth-name">Student Name</label>
                <input class="form-input" id="auth-name" type="text" placeholder="e.g., Riya Sharma" required />
              </div>
            ` : ""}
            <div class="form-group">
              <label class="form-label" for="auth-email">Email Address</label>
              <input class="form-input" id="auth-email" type="email" placeholder="student@example.com" required value="${!isReg ? "aarav@learnlift.edu" : ""}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="auth-password">Password</label>
              <div class="password-wrapper">
                <input class="form-input" id="auth-password" type="password" placeholder="Enter password" required value="${!isReg ? "password123" : ""}" />
                <button type="button" class="password-toggle" id="toggle-pw-btn">Show</button>
              </div>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%; margin-top:4px;">
              ${isReg ? "Create Account & Continue" : "Login to LEARNLIFT"}
            </button>
          </form>

          <div class="auth-footer-links">
            <button type="button" class="text-link" id="forgot-pw-link">Forgot Password?</button>
            <button type="button" class="text-link" id="demo-fill-btn">Use Demo Account</button>
          </div>
          <p style="margin-top:14px; font-size:0.78rem; color:var(--text-muted); text-align:center;">
            Note: You will select your Class (6, 7, or 8) right after logging in.
          </p>
        </div>
      </main>
    `;
  }

  // =========================================================================
  // Authenticated App Shell (Sidebar + Topbar)
  // =========================================================================
  function renderAppShell(user, pageTitle, bodyHtml) {
    const navItems = [
      { section: "Learning" },
      { id: "dashboard", icon: "🏠", label: "Dashboard" },
      { id: "classes", icon: "🎓", label: "My Classes" },
      { id: "subjects", icon: "📚", label: "Subjects" },
      { id: "study-zone", icon: "✨", label: "Study Zone" },
      { section: "Productivity & Growth" },
      { id: "planner", icon: "⏰", label: "Study Planner" },
      { id: "progress", icon: "📊", label: "My Progress" },
      { id: "leaderboard", icon: "🏅", label: "Leaderboard" },
      { id: "achievements", icon: "🏆", label: "Achievements" },
      { section: "Support & More" },
      { id: "ai-assistant", icon: "🤖", label: "AI Study Assistant" },
      { id: "profile", icon: "👤", label: "My Profile" },
      { id: "help", icon: "💬", label: "Help & Feedback" },
      { id: "about", icon: "ℹ️", label: "About Us" }
    ];

    const initials = user.name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase();
    const activeAlarmsCount = (user.plannerTasks || []).filter(t => t.alarmEnabled && !t.done).length;

    return `
      <div class="app-shell">
        <aside class="sidebar ${uiState.mobileSidebarOpen ? "open" : ""}" id="app-sidebar">
          <div class="sidebar-header">
            <div class="brand-lockup" data-nav="dashboard">
              <div class="brand-logo">${LOGO_SVG}</div>
              <div class="brand-text">
                <span class="brand-name">LEARNLIFT</span>
                <span class="brand-tag">Learn Today. Lead Tomorrow.</span>
              </div>
            </div>
          </div>

          <nav class="sidebar-nav" aria-label="App navigation">
            ${navItems.map(item => {
              if (item.section) {
                return `<div class="nav-section-label">${item.section}</div>`;
              }
              return `
                <button class="nav-item ${uiState.page === item.id ? "active" : ""}" data-nav="${item.id}">
                  <span class="nav-icon">${item.icon}</span>
                  <span>${item.label}</span>
                </button>
              `;
            }).join("")}
          </nav>

          <div class="sidebar-footer">
            <div class="sidebar-user">
              <div class="avatar-circle">${escapeHtml(initials)}</div>
              <div class="sidebar-user-meta">
                <div class="sidebar-user-name">${escapeHtml(user.name)}</div>
                <div class="sidebar-user-class">${user.selectedClass ? `Class ${user.selectedClass}` : "Select Class"}</div>
              </div>
            </div>
            <button class="btn btn-outline-light btn-sm" id="sidebar-logout-btn" title="Logout">Exit</button>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <div class="topbar-left">
              <button class="mobile-menu-btn" id="mobile-menu-toggle" aria-label="Toggle Menu">☰</button>
              <h1 class="topbar-title">${pageTitle}</h1>
            </div>
            <div class="topbar-right">
              <button class="stat-pill alarm-live" data-nav="planner" title="View Study Planner Alarms">
                ⏰ ${activeAlarmsCount} Active Alarm${activeAlarmsCount === 1 ? "" : "s"}
              </button>
              <div class="stat-pill coins" title="Total Coins Earned">
                🪙 ${user.coins || 0} Coins
              </div>
              <button class="btn btn-secondary btn-sm" data-nav="home">Home</button>
            </div>
          </header>

          <main class="page-content">
            ${bodyHtml}
          </main>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Page 3: Dashboard
  // =========================================================================
  function renderDashboard(user) {
    const metrics = computeUserMetrics(user);
    const rank = getUserRank(user);
    const nextTarget = getNextContinueTarget(user);
    const todayName = Store.getTodayDayName();
    const todayTasks = (user.plannerTasks || []).filter(t => t.day === todayName && !t.done);

    return `
      <div class="card card-plum" style="margin-bottom:22px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:18px;">
          <div>
            <span class="badge badge-rose" style="margin-bottom:10px;">
              ${user.selectedClass ? `Class ${user.selectedClass} Student` : "Class Not Selected Yet"}
            </span>
            <h2 style="font-size:1.85rem; margin-bottom:6px;">Welcome back, ${escapeHtml(user.name)}!</h2>
            <p style="color:var(--muted-pale); max-width:560px;">
              Smart Learning. Better Understanding. Brighter Futures. Keep your daily streak going!
            </p>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            ${user.selectedClass ? `
              <button class="btn btn-rose btn-lg" id="continue-learning-btn">
                Continue Learning →
              </button>
            ` : `
              <button class="btn btn-rose btn-lg" data-nav="classes">
                Select Your Class →
              </button>
            `}
          </div>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:22px;">
        <div class="kpi-card">
          <div class="kpi-icon">🪙</div>
          <div><div class="kpi-value">${metrics.coins}</div><div class="kpi-label">Total Coins Earned</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon">📚</div>
          <div><div class="kpi-value">${metrics.lessons}</div><div class="kpi-label">Completed Lessons</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon">🧠</div>
          <div><div class="kpi-value">${metrics.avgQuiz}%</div><div class="kpi-label">Quiz Performance</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon">🏅</div>
          <div><div class="kpi-value">${rank}</div><div class="kpi-label">Current Rank</div></div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:22px;">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <h3 style="font-size:1.2rem;">📅 Daily Study Reminder (${todayName})</h3>
            <button class="btn btn-secondary btn-sm" data-nav="planner">Open Planner</button>
          </div>
          ${todayTasks.length ? todayTasks.slice(0, 3).map(t => `
            <div class="task-row" style="margin-bottom:8px;">
              <div>
                <div style="font-weight:600;">${escapeHtml(t.title)}</div>
                <div style="font-size:0.8rem; color:var(--text-secondary);">${escapeHtml(t.subject)} • ${t.time} ${t.alarmEnabled ? "⏰ Alarm On" : ""}</div>
              </div>
              <span class="badge badge-plum">${t.time}</span>
            </div>
          `).join("") : `
            <p style="color:var(--text-secondary); font-size:0.92rem;">
              No pending study tasks for ${todayName}. Add a task with an alarm in your Study Planner!
            </p>
          `}
        </div>

        <div class="card">
          <h3 style="font-size:1.2rem; margin-bottom:12px;">🚀 Recommended Next Lesson</h3>
          <p style="color:var(--text-secondary); font-size:0.9rem; margin-bottom:14px;">
            ${nextTarget.subject.icon} <strong>Class ${nextTarget.classId} • ${nextTarget.subject.name}</strong><br/>
            Lesson ${nextTarget.lesson.number}: ${escapeHtml(nextTarget.lesson.title)} (${nextTarget.lesson.duration})
          </p>
          <button class="btn btn-primary" id="dash-jump-next" data-subj="${nextTarget.subjectId}" data-idx="${nextTarget.lessonIdx}">
            Open in Study Zone
          </button>
        </div>
      </div>

      <div class="card">
        <h3 style="font-size:1.15rem; margin-bottom:14px;">Quick Access</h3>
        <div class="grid-4">
          <button class="btn btn-secondary" data-nav="classes">🎓 My Classes</button>
          <button class="btn btn-secondary" data-nav="subjects">📚 Subjects</button>
          <button class="btn btn-secondary" data-nav="planner">⏰ Study Planner</button>
          <button class="btn btn-secondary" data-nav="ai-assistant">🤖 AI Assistant</button>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Page 4: My Classes
  // =========================================================================
  function renderClassesPage(user) {
    return `
      <div class="card" style="margin-bottom:20px;">
        <h2 style="font-size:1.45rem; margin-bottom:6px;">Select Your Class</h2>
        <p style="color:var(--text-secondary);">Each class has its own 6 subjects, 30 lessons, YouTube lectures, and chapter quizzes.</p>
      </div>
      <div class="grid-3">
        ${DATA.classes.map(cls => {
          const isSelected = user.selectedClass === cls.id;
          let doneCount = 0;
          DATA.subjects.forEach(s => {
            doneCount += DATA.lessons[cls.id][s.id].filter(l => user.completedLessons[l.id]).length;
          });
          const pct = Math.round((doneCount / 30) * 100);
          return `
            <div class="card" style="border:${isSelected ? "2px solid var(--deep-plum)" : "1px solid var(--border-subtle)"};">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <span class="badge ${isSelected ? "badge-success" : "badge-plum"}">${isSelected ? "Currently Selected" : "Available"}</span>
                <span style="font-size:1.5rem;">🎓</span>
              </div>
              <h3 style="font-size:1.5rem; margin-bottom:6px;">${cls.name}</h3>
              <p style="font-size:0.88rem; color:var(--text-secondary); margin-bottom:16px;">${cls.subtitle}</p>
              <div style="margin-bottom:16px;">
                <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:6px;">
                  <span>Completed</span><strong>${doneCount} / 30 Lessons (${pct}%)</strong>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
              </div>
              <button class="btn ${isSelected ? "btn-primary" : "btn-rose"} select-class-btn" data-class="${cls.id}" style="width:100%;">
                ${isSelected ? "Explore Subjects →" : `Choose ${cls.name}`}
              </button>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  // =========================================================================
  // Page 5: Subjects
  // =========================================================================
  function renderSubjectsPage(user) {
    const cls = user.selectedClass || "6";
    return `
      <div class="card" style="margin-bottom:20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div>
          <h2 style="font-size:1.45rem;">Class ${cls} — Subjects</h2>
          <p style="color:var(--text-secondary);">Choose a subject to open its 5 structured lessons in the Study Zone.</p>
        </div>
        <button class="btn btn-secondary btn-sm" data-nav="classes">Change Class</button>
      </div>
      <div class="grid-3">
        ${DATA.subjects.map(subj => {
          const prog = getSubjectProgress(user, cls, subj.id);
          return `
            <div class="card">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <div class="feature-icon" style="margin-bottom:0; font-size:1.5rem;">${subj.icon}</div>
                <span class="badge badge-plum">${prog.done}/${prog.total} Done</span>
              </div>
              <h3 style="font-size:1.22rem; margin-bottom:6px;">${subj.name}</h3>
              <p style="font-size:0.86rem; color:var(--text-secondary); margin-bottom:16px;">${subj.desc}</p>
              <div style="margin-bottom:16px;">
                <div class="progress-track"><div class="progress-fill" style="width:${prog.pct}%;"></div></div>
              </div>
              <button class="btn btn-primary open-subject-btn" data-subject="${subj.id}" style="width:100%;">
                Open Study Zone →
              </button>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  // =========================================================================
  // Page 6 & 7: Study Zone + Lesson-Based Quiz System
  // =========================================================================
  function renderStudyZone(user) {
    const cls = user.selectedClass || "6";
    const subject = DATA.subjects.find(s => s.id === uiState.selectedSubjectId) || DATA.subjects[0];
    const lessons = DATA.lessons[cls][subject.id];
    const unlockedMax = Store.getUnlockedLessonNumber(user, cls, subject.id);

    if (uiState.selectedLessonIdx >= lessons.length) uiState.selectedLessonIdx = 0;
    const lesson = lessons[uiState.selectedLessonIdx];
    const isCompleted = Boolean(user.completedLessons[lesson.id]);
    const quizResult = user.quizResults[lesson.id];

    const subjectTabs = DATA.subjects.map(s => `
      <button class="day-pill ${s.id === subject.id ? "active" : ""}" data-sz-subject="${s.id}">
        ${s.icon} ${s.name}
      </button>
    `).join("");

    const lessonListHtml = lessons.map((l, idx) => {
      const locked = l.number > unlockedMax;
      const done = Boolean(user.completedLessons[l.id]);
      const qRes = user.quizResults[l.id];
      const active = idx === uiState.selectedLessonIdx;
      return `
        <div class="lesson-list-item ${locked ? "locked" : ""}" style="${active ? "border-color:var(--deep-plum); background:var(--light-mauve-soft);" : ""}">
          <div>
            <div style="font-size:0.76rem; font-weight:700; color:var(--soft-plum);">LESSON ${l.number} • ${l.duration}</div>
            <div style="font-weight:700; color:var(--deep-plum);">${escapeHtml(l.title)}</div>
            <div style="font-size:0.78rem; color:var(--text-secondary); margin-top:2px;">
              ${done ? "✅ Lesson Studied" : locked ? "🔒 Complete previous lesson quiz to unlock" : "📖 Ready to learn"}
              ${qRes ? ` • Quiz: ${qRes.score}/${qRes.total} (${qRes.percentage}%)` : ""}
            </div>
          </div>
          <button class="btn btn-sm ${active ? "btn-primary" : "btn-secondary"} select-lesson-btn" data-idx="${idx}" ${locked ? "disabled" : ""}>
            ${locked ? "Locked" : active ? "Viewing" : "Open"}
          </button>
        </div>
      `;
    }).join("");

    let modeBody = "";
    if (uiState.lessonMode === "reading") {
      modeBody = `
        <div class="notes-box">
          <h4>📌 Definition</h4>
          <p>${escapeHtml(lesson.notes.definition)}</p>
        </div>
        <div class="notes-box">
          <h4>💡 Easy Explanation</h4>
          <p>${escapeHtml(lesson.notes.explanation)}</p>
        </div>
        <div class="notes-box">
          <h4>✏️ Solved Example</h4>
          <p>${escapeHtml(lesson.notes.example)}</p>
        </div>
        <div class="notes-box">
          <h4>⭐ Important Points to Remember</h4>
          <ul>
            ${lesson.notes.importantPoints.map(pt => `<li>${escapeHtml(pt)}</li>`).join("")}
          </ul>
        </div>
        <div style="display:flex; gap:12px; flex-wrap:wrap; align-items:center; justify-content:space-between; margin-top:18px;">
          <button class="btn btn-success" id="mark-reading-done">
            ${isCompleted ? "✅ Reading Completed (Unlock Quiz)" : "Mark Reading as Completed"}
          </button>
          ${isCompleted ? `<button class="btn btn-rose" id="go-to-quiz-btn">Attempt Lesson ${lesson.number} Quiz →</button>` : ""}
        </div>
      `;
    } else if (uiState.lessonMode === "video") {
      const slides = lesson.video.slides;
      const slide = slides[uiState.videoSlideIdx] || slides[0];
      modeBody = `
        <div class="video-stage">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <span class="badge badge-rose">🎬 Visual Video Lecture</span>
            <a href="${lesson.video.youtubeUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-rose btn-sm">
              ▶ Watch Full Lecture on YouTube
            </a>
          </div>
          <h3 style="color:var(--pale-text); margin-top:14px; font-size:1.3rem;">${escapeHtml(lesson.video.title)}</h3>

          <div class="video-slides-box">
            <div style="font-size:0.78rem; color:var(--dusty-rose); font-weight:700; margin-bottom:6px;">
              SLIDE ${uiState.videoSlideIdx + 1} OF ${slides.length}
            </div>
            <h4 style="font-size:1.1rem; margin-bottom:8px; color:var(--pale-text);">${escapeHtml(slide.heading)}</h4>
            <p style="color:var(--muted-pale); font-size:0.96rem;">${escapeHtml(slide.body)}</p>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div style="display:flex; gap:8px;">
              <button class="btn btn-outline-light btn-sm" id="prev-slide-btn" ${uiState.videoSlideIdx === 0 ? "disabled" : ""}>← Previous Slide</button>
              <button class="btn btn-outline-light btn-sm" id="next-slide-btn" ${uiState.videoSlideIdx === slides.length - 1 ? "disabled" : ""}>Next Slide →</button>
            </div>
            <a href="${lesson.video.youtubeUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-light btn-sm">
              Open YouTube Search ↗
            </a>
          </div>
        </div>

        <div style="display:flex; gap:12px; flex-wrap:wrap; align-items:center; justify-content:space-between;">
          <button class="btn btn-success" id="mark-video-done">
            ${isCompleted ? "✅ Video Lecture Completed" : "Mark Video Lecture Completed"}
          </button>
          ${isCompleted ? `<button class="btn btn-rose" id="go-to-quiz-btn">Attempt Lesson ${lesson.number} Quiz →</button>` : ""}
        </div>
      `;
    } else if (uiState.lessonMode === "quiz") {
      if (!isCompleted) {
        modeBody = `
          <div class="notes-box" style="text-align:center; padding:32px;">
            <div style="font-size:2.4rem; margin-bottom:8px;">🔒</div>
            <h3 style="margin-bottom:8px;">Quiz Locked</h3>
            <p style="color:var(--text-secondary); margin-bottom:16px;">
              Complete either the <strong>Reading Option</strong> or <strong>Video Option</strong> for this lesson first to unlock its quiz!
            </p>
            <button class="btn btn-primary" data-lesson-mode="reading">Go to Reading Notes</button>
          </div>
        `;
      } else {
        const questions = lesson.quiz;
        let score = 0;
        if (uiState.quizSubmitted) {
          questions.forEach((q, qi) => {
            if (uiState.quizAnswers[qi] === q.answer) score++;
          });
        }
        const pct = Math.round((score / questions.length) * 100);

        modeBody = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:10px;">
            <div>
              <h3 style="font-size:1.25rem;">Lesson ${lesson.number} Quiz: ${escapeHtml(lesson.title)}</h3>
              <p style="font-size:0.85rem; color:var(--text-secondary);">5 Questions • +10 Coins per correct answer (+20 Bonus for 100%)</p>
            </div>
            ${quizResult ? `<span class="badge badge-success">Best Score: ${quizResult.score}/${quizResult.total} (${quizResult.percentage}%)</span>` : ""}
          </div>

          ${uiState.quizSubmitted ? `
            <div class="card card-plum" style="margin-bottom:20px; text-align:center;">
              <h3 style="font-size:1.5rem; margin-bottom:6px;">Quiz Result: ${score} / ${questions.length} (${pct}%)</h3>
              <p style="color:var(--muted-pale); margin-bottom:14px;">
                ${pct >= 60 ? "Great job! The next lesson is now unlocked." : "Good try! Review the explanations below and retake anytime."}
              </p>
              <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                <button class="btn btn-outline-light btn-sm" id="retake-quiz-btn">Retake Quiz</button>
                ${uiState.selectedLessonIdx < lessons.length - 1 ? `
                  <button class="btn btn-rose btn-sm" id="next-lesson-after-quiz">Next Lesson →</button>
                ` : ""}
              </div>
            </div>
          ` : ""}

          ${questions.map((q, qi) => `
            <div class="notes-box">
              <div style="font-weight:700; margin-bottom:10px;">Q${qi + 1}. ${escapeHtml(q.question)}</div>
              ${q.options.map((opt, oi) => {
                const chosen = uiState.quizAnswers[qi] === oi;
                let clsName = "";
                if (uiState.quizSubmitted) {
                  if (oi === q.answer) clsName = "correct";
                  else if (chosen && oi !== q.answer) clsName = "wrong";
                } else if (chosen) {
                  clsName = "selected";
                }
                return `
                  <button type="button" class="quiz-option ${clsName}" data-qi="${qi}" data-oi="${oi}" ${uiState.quizSubmitted ? "disabled" : ""}>
                    <span style="font-weight:700;">${String.fromCharCode(65 + oi)}.</span>
                    <span>${escapeHtml(opt)}</span>
                  </button>
                `;
              }).join("")}
              ${uiState.quizSubmitted ? `
                <div style="font-size:0.84rem; color:var(--soft-plum); margin-top:8px;">
                  <strong>Explanation:</strong> ${escapeHtml(q.explanation)}
                </div>
              ` : ""}
            </div>
          `).join("")}

          ${!uiState.quizSubmitted ? `
            <button class="btn btn-primary btn-lg" id="submit-quiz-btn" style="width:100%;">Submit Quiz Answers</button>
          ` : ""}
        `;
      }
    }

    return `
      <div class="day-pills" style="margin-bottom:18px;">${subjectTabs}</div>

      <div class="grid-2" style="grid-template-columns: 0.95fr 1.65fr; align-items:start;">
        <div class="card">
          <div style="margin-bottom:14px;">
            <span class="badge badge-plum">Class ${cls} • ${subject.name}</span>
            <h2 style="font-size:1.3rem; margin-top:8px;">5 Structured Lessons</h2>
          </div>
          <div style="display:grid; gap:10px;">
            ${lessonListHtml}
          </div>
        </div>

        <div class="card">
          <div style="margin-bottom:14px;">
            <span class="badge ${isCompleted ? "badge-success" : "badge-warning"}">
              ${isCompleted ? "✅ Studied • Quiz Unlocked" : "📖 Step 1: Study Notes or Video"}
            </span>
            <h2 style="font-size:1.5rem; margin-top:8px;">Lesson ${lesson.number}: ${escapeHtml(lesson.title)}</h2>
          </div>

          <div class="lesson-tabs">
            <button class="lesson-tab-btn ${uiState.lessonMode === "reading" ? "active" : ""}" data-lesson-mode="reading">📖 Reading Notes</button>
            <button class="lesson-tab-btn ${uiState.lessonMode === "video" ? "active" : ""}" data-lesson-mode="video">🎬 Video & YouTube</button>
            <button class="lesson-tab-btn ${uiState.lessonMode === "quiz" ? "active" : ""}" data-lesson-mode="quiz">
              ${isCompleted ? "🧠 Lesson Quiz" : "🔒 Lesson Quiz"}
            </button>
          </div>

          ${modeBody}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Page 8: Study Planner (with Day-Wise Alarm)
  // =========================================================================
  function renderPlannerPage(user) {
    const todayName = Store.getTodayDayName();
    const todayDate = Store.getTodayDateStr();
    const tasks = user.plannerTasks || [];

    const filterTarget = uiState.plannerDayFilter === "Today" ? todayName : uiState.plannerDayFilter;
    const filteredTasks = uiState.plannerDayFilter === "All"
      ? tasks
      : tasks.filter(t => t.day === filterTarget);

    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    return `
      <div class="card card-plum" style="margin-bottom:20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
        <div>
          <h2 style="font-size:1.5rem; margin-bottom:4px;">⏰ Day-Wise Study Planner & Alarm</h2>
          <p style="color:var(--muted-pale); font-size:0.9rem;">
            Today is <strong>${todayName}</strong> (${todayDate}) • Live Time: <strong id="planner-live-clock">${nowTime}</strong>
          </p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-rose btn-sm" id="test-alarm-btn">🔔 Test Alarm Sound</button>
          <button class="btn btn-outline-light btn-sm" id="enable-notif-btn">Enable Browser Alerts</button>
        </div>
      </div>

      <div class="grid-2" style="grid-template-columns: 0.95fr 1.65fr; align-items:start;">
        <div class="card">
          <h3 style="font-size:1.2rem; margin-bottom:14px;">Add Study Task & Alarm</h3>
          <form id="planner-form">
            <div class="form-group">
              <label class="form-label" for="task-title">Study Task</label>
              <input class="form-input" id="task-title" type="text" placeholder="e.g., Revise Algebra Chapter 2" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="task-subject">Subject</label>
              <select class="form-select" id="task-subject">
                ${DATA.subjects.map(s => `<option value="${s.name}">${s.name}</option>`).join("")}
              </select>
            </div>
            <div class="grid-2" style="gap:12px;">
              <div class="form-group">
                <label class="form-label" for="task-day">Day of Week</label>
                <select class="form-select" id="task-day">
                  ${DAYS.map(d => `<option value="${d}" ${d === todayName ? "selected" : ""}>${d}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="task-time">Alarm Time</label>
                <input class="form-input" id="task-time" type="time" value="18:00" required />
              </div>
            </div>
            <div class="grid-2" style="gap:12px;">
              <div class="form-group">
                <label class="form-label" for="task-date">Date</label>
                <input class="form-input" id="task-date" type="date" value="${todayDate}" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="task-tone">Alarm Ringtone</label>
                <select class="form-select" id="task-tone">
                  <option value="chime">Plum Chime</option>
                  <option value="bell">School Bell</option>
                  <option value="digital">Digital Beep</option>
                </select>
              </div>
            </div>
            <div class="form-group" style="display:flex; align-items:center; gap:8px;">
              <input type="checkbox" id="task-alarm-enabled" checked style="width:18px; height:18px;" />
              <label for="task-alarm-enabled" style="font-size:0.88rem; font-weight:600; color:var(--deep-plum);">Enable Day-Wise Alarm Reminder</label>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">+ Add to Timetable</button>
          </form>
        </div>

        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <h3 style="font-size:1.2rem;">Your Timetable</h3>
            <div style="display:flex; gap:8px;">
              <button class="btn btn-sm ${uiState.plannerView === "daily" ? "btn-primary" : "btn-secondary"}" data-pview="daily">Daily View</button>
              <button class="btn btn-sm ${uiState.plannerView === "weekly" ? "btn-primary" : "btn-secondary"}" data-pview="weekly">Weekly Grid</button>
            </div>
          </div>

          ${uiState.plannerView === "daily" ? `
            <div class="day-pills">
              ${["Today", ...DAYS, "All"].map(d => `
                <button class="day-pill ${uiState.plannerDayFilter === d ? "active" : ""}" data-pday="${d}">${d}</button>
              `).join("")}
            </div>

            ${filteredTasks.length ? filteredTasks.map(t => `
              <div class="task-row ${t.done ? "done" : ""}">
                <div>
                  <div class="task-title" style="font-weight:700; color:var(--deep-plum);">${escapeHtml(t.title)}</div>
                  <div style="font-size:0.8rem; color:var(--text-secondary);">
                    ${escapeHtml(t.subject)} • ${t.day} (${t.date}) at <strong>${t.time}</strong>
                    ${t.alarmEnabled ? `• ⏰ ${t.tone}` : "• 🔕 Muted"}
                  </div>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <button class="btn btn-sm btn-secondary toggle-alarm-btn" data-tid="${t.id}" title="Toggle Alarm">${t.alarmEnabled ? "🔔" : "🔕"}</button>
                  <button class="btn btn-sm ${t.done ? "btn-secondary" : "btn-success"} toggle-task-btn" data-tid="${t.id}">
                    ${t.done ? "Undo" : "Done"}
                  </button>
                  <button class="btn btn-sm btn-danger delete-task-btn" data-tid="${t.id}">✕</button>
                </div>
              </div>
            `).join("") : `
              <p style="color:var(--text-secondary); padding:18px 0;">No tasks scheduled for ${uiState.plannerDayFilter}. Add one on the left!</p>
            `}
          ` : `
            <div class="weekly-grid">
              ${DAYS.map(day => {
                const dayTasks = tasks.filter(t => t.day === day);
                return `
                  <div class="weekly-col">
                    <h4>${day.slice(0, 3)}</h4>
                    ${dayTasks.length ? dayTasks.map(t => `
                      <div class="weekly-mini-task" style="${t.done ? "opacity:0.55; text-decoration:line-through;" : ""}">
                        <strong>${t.time}</strong> ${t.alarmEnabled ? "⏰" : ""}<br/>
                        <span>${escapeHtml(t.subject)}</span><br/>
                        <span style="color:var(--text-secondary);">${escapeHtml(t.title)}</span>
                      </div>
                    `).join("") : `<div style="font-size:0.75rem; color:var(--text-muted);">No tasks</div>`}
                  </div>
                `;
              }).join("")}
            </div>
          `}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Page 9: My Progress
  // =========================================================================
  function renderProgressPage(user) {
    const cls = user.selectedClass || "6";
    const metrics = computeUserMetrics(user);
    const overallPct = Math.min(100, Math.round((metrics.lessons / 30) * 100));

    return `
      <div class="grid-4" style="margin-bottom:22px;">
        <div class="kpi-card"><div class="kpi-icon">📈</div><div><div class="kpi-value">${overallPct}%</div><div class="kpi-label">Class ${cls} Progress</div></div></div>
        <div class="kpi-card"><div class="kpi-icon">✅</div><div><div class="kpi-value">${metrics.lessons}</div><div class="kpi-label">Lessons Completed</div></div></div>
        <div class="kpi-card"><div class="kpi-icon">🎯</div><div><div class="kpi-value">${metrics.avgQuiz}%</div><div class="kpi-label">Avg Quiz Score</div></div></div>
        <div class="kpi-card"><div class="kpi-icon">🪙</div><div><div class="kpi-value">${metrics.coins}</div><div class="kpi-label">Total Coins</div></div></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 style="font-size:1.2rem; margin-bottom:16px;">Subject-Wise Progress (Class ${cls})</h3>
          ${DATA.subjects.map(s => {
            const p = getSubjectProgress(user, cls, s.id);
            return `
              <div style="margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; font-size:0.88rem; margin-bottom:5px;">
                  <span>${s.icon} <strong>${s.name}</strong></span>
                  <span>${p.done}/${p.total} Lessons (${p.pct}%)</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${p.pct}%;"></div></div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="card">
          <h3 style="font-size:1.2rem; margin-bottom:16px;">Recent Learning Activity</h3>
          <div style="max-height:310px; overflow-y:auto;">
            ${(user.activities || []).slice().reverse().slice(0, 12).map(act => `
              <div style="padding:10px 0; border-bottom:1px solid var(--border-subtle); font-size:0.88rem;">
                <div>${escapeHtml(act.text)}</div>
                <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(act.time)}</div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Page 10: Leaderboard
  // =========================================================================
  function renderLeaderboardPage(user) {
    const rows = getLeaderboardWithUser(user);
    return `
      <div class="card" style="margin-bottom:20px;">
        <h2 style="font-size:1.4rem; margin-bottom:6px;">🏅 Student Leaderboard</h2>
        <p style="color:var(--text-secondary);">Rankings are updated live based on coins earned from lessons, quizzes, and planner habits.</p>
      </div>
      <div class="card" style="overflow-x:auto;">
        <table class="leaderboard-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Student Name</th>
              <th>Class</th>
              <th>Total Coins</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => `
              <tr class="${r.isMe ? "is-me" : ""}">
                <td>${i === 0 ? "🥇 #1" : i === 1 ? "🥈 #2" : i === 2 ? "🥉 #3" : `#${i + 1}`}</td>
                <td>${escapeHtml(r.name)}</td>
                <td>Class ${escapeHtml(r.class)}</td>
                <td><strong>🪙 ${r.coins}</strong></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  // =========================================================================
  // Page 11: Achievements
  // =========================================================================
  function renderAchievementsPage(user) {
    const metrics = computeUserMetrics(user);
    return `
      <div class="card" style="margin-bottom:20px;">
        <h2 style="font-size:1.4rem; margin-bottom:6px;">🏆 Achievements & Badges</h2>
        <p style="color:var(--text-secondary);">Complete lessons, ace quizzes, and build study habits to unlock all badges.</p>
      </div>
      <div class="grid-4">
        ${DATA.achievements.map(ach => {
          const val = metrics[ach.metric] || 0;
          const unlocked = val >= ach.target;
          const pct = Math.min(100, Math.round((val / ach.target) * 100));
          return `
            <div class="card" style="opacity:${unlocked ? "1" : "0.78"}; border:${unlocked ? "2px solid var(--gold)" : "1px solid var(--border-subtle)"};">
              <div style="font-size:2.2rem; margin-bottom:10px;">${ach.icon}</div>
              <span class="badge ${unlocked ? "badge-success" : "badge-plum"}" style="margin-bottom:8px;">
                ${unlocked ? "Unlocked!" : `${Math.min(val, ach.target)} / ${ach.target}`}
              </span>
              <h3 style="font-size:1.08rem; margin-bottom:4px;">${ach.title}</h3>
              <p style="font-size:0.82rem; color:var(--text-secondary); margin-bottom:12px;">${ach.desc}</p>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  // =========================================================================
  // Page 12: My Profile
  // =========================================================================
  function renderProfilePage(user) {
    const metrics = computeUserMetrics(user);
    const unlockedCount = DATA.achievements.filter(a => (metrics[a.metric] || 0) >= a.target).length;
    const favSubj = DATA.subjects.find(s => s.id === user.favouriteSubject) || DATA.subjects[0];

    return `
      <div class="grid-2" style="grid-template-columns: 1fr 1.4fr; align-items:start;">
        <div class="card" style="text-align:center;">
          <div class="avatar-circle" style="width:78px; height:78px; font-size:1.6rem; margin:0 auto 14px;">
            ${escapeHtml(user.name.slice(0, 2).toUpperCase())}
          </div>
          <h2 style="font-size:1.5rem;">${escapeHtml(user.name)}</h2>
          <p style="color:var(--text-secondary); font-size:0.9rem; margin-bottom:14px;">${escapeHtml(user.email)}</p>
          <span class="badge badge-plum" style="margin-bottom:18px;">
            ${user.selectedClass ? `Class ${user.selectedClass}` : "No Class Selected"} • Fav: ${favSubj.name}
          </span>
          <div style="display:flex; gap:10px; justify-content:center; margin-top:10px;">
            <button class="btn btn-primary btn-sm" id="open-edit-profile">Edit Profile</button>
            <button class="btn btn-danger btn-sm" id="profile-logout-btn">Logout</button>
          </div>
        </div>

        <div class="card">
          <h3 style="font-size:1.2rem; margin-bottom:16px;">Learning Summary</h3>
          <div class="grid-2" style="gap:14px;">
            <div class="notes-box" style="margin:0;"><strong>Total Coins</strong><div style="font-size:1.5rem; font-weight:700;">🪙 ${metrics.coins}</div></div>
            <div class="notes-box" style="margin:0;"><strong>Achievements</strong><div style="font-size:1.5rem; font-weight:700;">🏆 ${unlockedCount} / ${DATA.achievements.length}</div></div>
            <div class="notes-box" style="margin:0;"><strong>Lessons Done</strong><div style="font-size:1.5rem; font-weight:700;">📚 ${metrics.lessons}</div></div>
            <div class="notes-box" style="margin:0;"><strong>Quizzes Attempted</strong><div style="font-size:1.5rem; font-weight:700;">🧠 ${metrics.quizzesCount}</div></div>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Page 13: AI Study Assistant
  // =========================================================================
  function getAiReply(query) {
    const q = query.toLowerCase();
    if (q.includes("fraction")) {
      return "A Fraction represents part of a whole (Numerator / Denominator). For example, 3/4 means 3 parts out of 4 equal parts. To add like fractions, add the numerators and keep the denominator same!";
    }
    if (q.includes("photosynthesis")) {
      return "Photosynthesis is how green plants make food! Using Chlorophyll, leaves trap sunlight and combine Carbon Dioxide (CO2) + Water (H2O) to produce Glucose and Oxygen.";
    }
    if (q.includes("tense") || q.includes("grammar") || q.includes("noun")) {
      return "English Tip: Nouns name people, places, or things. Tenses show time: Simple Present for habits ('She reads'), Present Continuous for ongoing actions ('She is reading'), and Simple Past for finished actions ('She read').";
    }
    if (q.includes("computer") || q.includes("html") || q.includes("python") || q.includes("binary")) {
      return "Computer Tip: Computers process data in Binary (0s and 1s). On the web, HTML builds structure, CSS adds style, and JavaScript adds interactivity!";
    }
    if (q.includes("study") || q.includes("tip") || q.includes("exam") || q.includes("plan")) {
      return "Smart Study Tip: Use the 25-5 Pomodoro rule! Study for 25 minutes with full focus, take a 5-minute break, and set a daily alarm in your LEARNLIFT Study Planner.";
    }
    if (q.includes("hindi") || q.includes("संज्ञा") || q.includes("समास")) {
      return "हिंदी व्याकरण सुझाव: संज्ञा किसी व्यक्ति, वस्तु, स्थान या भाव का नाम है। अभ्यास के लिए Study Zone में हिंदी पाठ और प्रश्नोत्तरी देखें!";
    }
    return `Great question about "${query}"! In this demonstration interface, I can help explain Class 6–8 Math (fractions, equations), Science (photosynthesis, force, acids), English, Hindi, SST, Computer, and study tips. Try opening the matching lesson in Study Zone for full notes & YouTube lectures!`;
  }

  function renderAiAssistantPage() {
    return `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <h2 style="font-size:1.4rem;">🤖 AI Study Assistant (Demo)</h2>
            <p style="font-size:0.86rem; color:var(--text-secondary);">Ask subject doubts, request simple explanations, or get study tips.</p>
          </div>
          <span class="badge badge-plum">Local Demo Mode</span>
        </div>

        <div class="day-pills" style="margin-bottom:14px;">
          <button class="day-pill ai-chip" data-q="Explain Fractions simply">Explain Fractions</button>
          <button class="day-pill ai-chip" data-q="What is Photosynthesis?">What is Photosynthesis?</button>
          <button class="day-pill ai-chip" data-q="Tips for English Grammar">English Grammar Tips</button>
          <button class="day-pill ai-chip" data-q="How do HTML, CSS & Binary work?">Computer Basics</button>
          <button class="day-pill ai-chip" data-q="Give me a smart study tip">Study Tip</button>
        </div>

        <div class="chat-window" id="ai-chat-window">
          ${uiState.aiMessages.map(m => `
            <div class="chat-msg ${m.role}">${escapeHtml(m.text)}</div>
          `).join("")}
        </div>

        <form id="ai-chat-form" style="display:flex; gap:10px;">
          <input class="form-input" id="ai-chat-input" type="text" placeholder="Ask any study question..." required />
          <button type="submit" class="btn btn-primary">Send</button>
        </form>
      </div>
    `;
  }

  // =========================================================================
  // Page 14: Help & Feedback
  // =========================================================================
  function renderHelpPage(user) {
    return `
      <div class="grid-2">
        <div class="card">
          <h2 style="font-size:1.35rem; margin-bottom:12px;">💬 Ask a Question / Submit Feedback</h2>
          <form id="feedback-form">
            <div class="form-group">
              <label class="form-label" for="fb-type">Category</label>
              <select class="form-select" id="fb-type">
                <option value="Ask a Question">Ask a Question</option>
                <option value="Submit Feedback">Submit Feedback</option>
                <option value="Report an Issue">Report an Issue</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="fb-message">Your Message</label>
              <textarea class="form-textarea" id="fb-message" rows="4" placeholder="Write your question, suggestion, or issue here..." required></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Submit</button>
          </form>
        </div>

        <div class="card">
          <h2 style="font-size:1.35rem; margin-bottom:12px;">👩‍🏫 Teacher Support & FAQ</h2>
          <div class="notes-box">
            <h4>Teacher Support Desk</h4>
            <p style="font-size:0.88rem;">Email: support@learnlift.edu<br/>Hours: Mon–Sat, 9:00 AM – 6:00 PM</p>
          </div>
          <div class="notes-box">
            <h4>How do I unlock the next lesson?</h4>
            <p style="font-size:0.88rem;">Complete the lesson's Reading or Video option, then attempt and submit its Lesson Quiz.</p>
          </div>
          <div class="notes-box" style="margin-bottom:0;">
            <h4>Submitted Messages (${(user.feedbacks || []).length})</h4>
            <p style="font-size:0.85rem; color:var(--text-secondary);">
              ${(user.feedbacks || []).length ? escapeHtml(user.feedbacks[user.feedbacks.length - 1].message) : "No feedback submitted yet."}
            </p>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Page 15: About Us
  // =========================================================================
  function renderAboutContent() {
    return `
      <div class="card card-plum" style="margin-bottom:20px;">
        <h2 style="font-size:1.75rem; margin-bottom:8px;">About LEARNLIFT</h2>
        <p style="color:var(--dusty-rose); font-weight:700; margin-bottom:8px;">
          Tagline: Learn Today. Lead Tomorrow. • Motto: Smart Learning. Better Understanding. Brighter Futures.
        </p>
        <p style="color:var(--muted-pale);">
          LEARNLIFT is a smart digital learning and student development platform built specially for Classes 6th, 7th, and 8th
          to make school education simple, interactive, organized, and motivating.
        </p>
      </div>

      <div class="grid-2" style="margin-bottom:20px;">
        <div class="card">
          <h3 style="font-size:1.25rem; margin-bottom:10px;">🎯 Our Main Objectives</h3>
          <ul style="padding-left:20px; color:var(--text-secondary);">
            <li>Make digital learning simple, interactive, and enjoyable.</li>
            <li>Provide class-wise & subject-wise notes and YouTube video lectures.</li>
            <li>Strengthen chapter understanding through lesson-based quizzes.</li>
            <li>Encourage daily study habits with a day-wise Study Planner & Alarm.</li>
            <li>Motivate students through coins, ranks, and achievements.</li>
          </ul>
        </div>
        <div class="card">
          <h3 style="font-size:1.25rem; margin-bottom:10px;">🛠️ Technologies Used</h3>
          <ul style="padding-left:20px; color:var(--text-secondary);">
            <li><strong>HTML5:</strong> Semantic structure for all 15 platform sections.</li>
            <li><strong>CSS3:</strong> Responsive Deep Plum & Dusty Rose visual theme.</li>
            <li><strong>JavaScript:</strong> Interactive quizzes, AI demo & Web Audio alarms.</li>
            <li><strong>LocalStorage:</strong> Saves student progress, coins & tasks locally.</li>
          </ul>
        </div>
      </div>

      <div class="card">
        <h3 style="font-size:1.25rem; margin-bottom:14px;">👥 Project Team</h3>
        <div class="grid-3">
          <div class="notes-box" style="margin:0;"><strong>Project Lead & UI/UX</strong><p style="font-size:0.86rem; color:var(--text-secondary);">Platform architecture, Deep Plum theme & student experience.</p></div>
          <div class="notes-box" style="margin:0;"><strong>Curriculum & Quizzes</strong><p style="font-size:0.86rem; color:var(--text-secondary);">90 structured lessons & 450 questions for Classes 6–8.</p></div>
          <div class="notes-box" style="margin:0;"><strong>Planner & JS Engineering</strong><p style="font-size:0.86rem; color:var(--text-secondary);">Day-wise alarm engine, LocalStorage & progress analytics.</p></div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Master Render & Event Binding
  // =========================================================================
  function render() {
    const app = document.getElementById("app");
    const user = Store.getCurrentUser();

    if (uiState.page === "home") {
      app.innerHTML = renderHomePage();
    } else if (uiState.page === "login") {
      app.innerHTML = renderLoginPage();
    } else if (uiState.page === "about-public") {
      app.innerHTML = `${renderPublicNav()}<main class="container section-block">${renderAboutContent()}</main>`;
    } else if (user) {
      const pageMap = {
        dashboard: ["Dashboard", renderDashboard(user)],
        classes: ["My Classes", renderClassesPage(user)],
        subjects: ["Subjects", renderSubjectsPage(user)],
        "study-zone": ["Study Zone", renderStudyZone(user)],
        planner: ["Study Planner & Alarms", renderPlannerPage(user)],
        progress: ["My Progress", renderProgressPage(user)],
        leaderboard: ["Leaderboard", renderLeaderboardPage(user)],
        achievements: ["Achievements", renderAchievementsPage(user)],
        profile: ["My Profile", renderProfilePage(user)],
        "ai-assistant": ["AI Study Assistant", renderAiAssistantPage()],
        help: ["Help & Feedback", renderHelpPage(user)],
        about: ["About Us", renderAboutContent()]
      };
      const [title, content] = pageMap[uiState.page] || pageMap.dashboard;
      app.innerHTML = renderAppShell(user, title, content);
    } else {
      app.innerHTML = renderHomePage();
    }

    bindEvents();
  }

  function openGenericModal(html) {
    const modal = document.getElementById("generic-modal");
    document.getElementById("generic-modal-content").innerHTML = html;
    modal.classList.remove("hidden");
  }

  function closeGenericModal() {
    document.getElementById("generic-modal").classList.add("hidden");
  }

  function bindEvents() {
    // Navigation links
    document.querySelectorAll("[data-nav]").forEach(el => {
      el.addEventListener("click", e => {
        e.preventDefault();
        navigate(el.dataset.nav);
      });
    });

    // Mobile sidebar toggle
    const mobileBtn = document.getElementById("mobile-menu-toggle");
    if (mobileBtn) {
      mobileBtn.addEventListener("click", () => {
        uiState.mobileSidebarOpen = !uiState.mobileSidebarOpen;
        document.getElementById("app-sidebar").classList.toggle("open", uiState.mobileSidebarOpen);
      });
    }

    // Home CTAs
    const navStart = document.getElementById("nav-get-started");
    if (navStart) navStart.addEventListener("click", () => { uiState.authTab = "register"; navigate("login"); });

    const heroStart = document.getElementById("hero-get-started");
    if (heroStart) heroStart.addEventListener("click", () => { uiState.authTab = "register"; navigate("login"); });

    const heroDemo = document.getElementById("hero-demo-login");
    if (heroDemo) {
      heroDemo.addEventListener("click", () => {
        Store.login("aarav@learnlift.edu", "password123");
        const u = Store.getCurrentUser();
        showToast(`Logged in as ${u.name}!`);
        navigate(u.selectedClass ? "dashboard" : "classes");
      });
    }

    // Auth page
    const tabLogin = document.getElementById("tab-login");
    const tabReg = document.getElementById("tab-register");
    if (tabLogin) tabLogin.addEventListener("click", () => { uiState.authTab = "login"; render(); });
    if (tabReg) tabReg.addEventListener("click", () => { uiState.authTab = "register"; render(); });

    const togglePw = document.getElementById("toggle-pw-btn");
    if (togglePw) {
      togglePw.addEventListener("click", () => {
        const pwInput = document.getElementById("auth-password");
        const isPw = pwInput.type === "password";
        pwInput.type = isPw ? "text" : "password";
        togglePw.textContent = isPw ? "Hide" : "Show";
      });
    }

    const demoFill = document.getElementById("demo-fill-btn");
    if (demoFill) {
      demoFill.addEventListener("click", () => {
        uiState.authTab = "login";
        render();
        showToast("Demo credentials filled! Click Login.");
      });
    }

    const forgotLink = document.getElementById("forgot-pw-link");
    if (forgotLink) {
      forgotLink.addEventListener("click", () => {
        openGenericModal(`
          <h3 style="margin-bottom:10px;">Reset Password</h3>
          <p style="font-size:0.86rem; color:var(--text-secondary); margin-bottom:14px;">Enter your registered email and a new password.</p>
          <form id="reset-pw-form">
            <div class="form-group"><label class="form-label">Email Address</label><input class="form-input" id="reset-email" type="email" required /></div>
            <div class="form-group"><label class="form-label">New Password</label><input class="form-input" id="reset-new-pw" type="password" required /></div>
            <div style="display:flex; gap:10px; justify-content:flex-end;">
              <button type="button" class="btn btn-secondary btn-sm" id="close-modal-btn">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm">Update Password</button>
            </div>
          </form>
        `);
        document.getElementById("close-modal-btn").addEventListener("click", closeGenericModal);
        document.getElementById("reset-pw-form").addEventListener("submit", e => {
          e.preventDefault();
          const res = Store.resetPassword(document.getElementById("reset-email").value, document.getElementById("reset-new-pw").value);
          if (res.ok) {
            closeGenericModal();
            showToast("Password updated! You can now log in.");
          } else {
            showToast(res.error);
          }
        });
      });
    }

    const authForm = document.getElementById("auth-form");
    if (authForm) {
      authForm.addEventListener("submit", e => {
        e.preventDefault();
        const email = document.getElementById("auth-email").value;
        const pw = document.getElementById("auth-password").value;
        if (uiState.authTab === "register") {
          const name = document.getElementById("auth-name").value;
          const res = Store.register(name, email, pw);
          if (!res.ok) return showToast(res.error);
          showToast(`Welcome to LEARNLIFT, ${res.user.name}! Now select your class.`);
          navigate("classes");
        } else {
          const res = Store.login(email, pw);
          if (!res.ok) return showToast(res.error);
          showToast(`Welcome back, ${res.user.name}!`);
          navigate(res.user.selectedClass ? "dashboard" : "classes");
        }
      });
    }

    // Logout buttons
    const logoutFn = () => {
      Store.logout();
      showToast("Logged out successfully.");
      navigate("home");
    };
    const sideLogout = document.getElementById("sidebar-logout-btn");
    const profLogout = document.getElementById("profile-logout-btn");
    if (sideLogout) sideLogout.addEventListener("click", logoutFn);
    if (profLogout) profLogout.addEventListener("click", logoutFn);

    // Dashboard continue learning
    const contBtn = document.getElementById("continue-learning-btn");
    if (contBtn) {
      contBtn.addEventListener("click", () => {
        const u = Store.getCurrentUser();
        const t = getNextContinueTarget(u);
        uiState.selectedSubjectId = t.subjectId;
        uiState.selectedLessonIdx = t.lessonIdx;
        uiState.lessonMode = "reading";
        navigate("study-zone");
      });
    }

    const jumpNext = document.getElementById("dash-jump-next");
    if (jumpNext) {
      jumpNext.addEventListener("click", () => {
        uiState.selectedSubjectId = jumpNext.dataset.subj;
        uiState.selectedLessonIdx = Number(jumpNext.dataset.idx);
        uiState.lessonMode = "reading";
        navigate("study-zone");
      });
    }

    // Class selection
    document.querySelectorAll(".select-class-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const cls = btn.dataset.class;
        Store.updateCurrentUser(u => {
          u.selectedClass = cls;
          u.activities.push({ text: `Selected Class ${cls}`, time: new Date().toLocaleString() });
        });
        showToast(`Class ${cls} selected!`);
        navigate("subjects");
      });
    });

    // Open subject
    document.querySelectorAll(".open-subject-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        uiState.selectedSubjectId = btn.dataset.subject;
        uiState.selectedLessonIdx = 0;
        uiState.lessonMode = "reading";
        uiState.quizAnswers = {};
        uiState.quizSubmitted = false;
        navigate("study-zone");
      });
    });

    // Study Zone controls
    document.querySelectorAll("[data-sz-subject]").forEach(btn => {
      btn.addEventListener("click", () => {
        uiState.selectedSubjectId = btn.dataset.szSubject;
        uiState.selectedLessonIdx = 0;
        uiState.lessonMode = "reading";
        uiState.videoSlideIdx = 0;
        uiState.quizAnswers = {};
        uiState.quizSubmitted = false;
        render();
      });
    });

    document.querySelectorAll(".select-lesson-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        uiState.selectedLessonIdx = Number(btn.dataset.idx);
        uiState.lessonMode = "reading";
        uiState.videoSlideIdx = 0;
        uiState.quizAnswers = {};
        uiState.quizSubmitted = false;
        render();
      });
    });

    document.querySelectorAll("[data-lesson-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        uiState.lessonMode = btn.dataset.lessonMode;
        render();
      });
    });

    const prevSlide = document.getElementById("prev-slide-btn");
    const nextSlide = document.getElementById("next-slide-btn");
    if (prevSlide) prevSlide.addEventListener("click", () => { uiState.videoSlideIdx = Math.max(0, uiState.videoSlideIdx - 1); render(); });
    if (nextSlide) nextSlide.addEventListener("click", () => { uiState.videoSlideIdx++; render(); });

    const markLessonComplete = mode => {
      const u = Store.getCurrentUser();
      const cls = u.selectedClass || "6";
      const lesson = DATA.lessons[cls][uiState.selectedSubjectId][uiState.selectedLessonIdx];
      Store.updateCurrentUser(user => {
        if (!user.completedLessons[lesson.id]) {
          user.coins = (user.coins || 0) + 10;
          user.activities.push({
            text: `Completed ${mode === "video" ? "Video Lecture" : "Reading"}: ${lesson.title} (+10 coins)`,
            time: new Date().toLocaleString()
          });
        }
        user.completedLessons[lesson.id] = { mode, completedAt: new Date().toISOString() };
      });
      showToast("Lesson completed! Its Quiz is now unlocked.");
      render();
    };

    const markReadingBtn = document.getElementById("mark-reading-done");
    const markVideoBtn = document.getElementById("mark-video-done");
    if (markReadingBtn) markReadingBtn.addEventListener("click", () => markLessonComplete("reading"));
    if (markVideoBtn) markVideoBtn.addEventListener("click", () => markLessonComplete("video"));

    const goQuizBtn = document.getElementById("go-to-quiz-btn");
    if (goQuizBtn) {
      goQuizBtn.addEventListener("click", () => {
        uiState.lessonMode = "quiz";
        render();
      });
    }

    // Quiz interactions
    document.querySelectorAll(".quiz-option").forEach(btn => {
      btn.addEventListener("click", () => {
        uiState.quizAnswers[Number(btn.dataset.qi)] = Number(btn.dataset.oi);
        render();
      });
    });

    const submitQuizBtn = document.getElementById("submit-quiz-btn");
    if (submitQuizBtn) {
      submitQuizBtn.addEventListener("click", () => {
        const u = Store.getCurrentUser();
        const cls = u.selectedClass || "6";
        const lessons = DATA.lessons[cls][uiState.selectedSubjectId];
        const lesson = lessons[uiState.selectedLessonIdx];

        if (Object.keys(uiState.quizAnswers).length < lesson.quiz.length) {
          return showToast("Please answer all 5 questions before submitting!");
        }

        let score = 0;
        lesson.quiz.forEach((q, qi) => {
          if (uiState.quizAnswers[qi] === q.answer) score++;
        });
        const pct = Math.round((score / lesson.quiz.length) * 100);
        const earned = score * 10 + (pct === 100 ? 20 : 0);

        Store.updateCurrentUser(user => {
          const prev = user.quizResults[lesson.id];
          if (!prev) {
            user.coins = (user.coins || 0) + earned;
          } else if (earned > prev.coinsEarned) {
            user.coins = (user.coins || 0) + (earned - prev.coinsEarned);
          }
          user.quizResults[lesson.id] = {
            score,
            total: lesson.quiz.length,
            percentage: Math.max(pct, prev ? prev.percentage : 0),
            coinsEarned: Math.max(earned, prev ? prev.coinsEarned : 0),
            date: new Date().toLocaleDateString()
          };
          const key = `${cls}-${uiState.selectedSubjectId}`;
          const currentMax = user.unlockedLessons[key] || 1;
          if (lesson.number >= currentMax && lesson.number < lessons.length) {
            user.unlockedLessons[key] = lesson.number + 1;
          }
          user.activities.push({
            text: `Scored ${score}/${lesson.quiz.length} (${pct}%) in ${lesson.title} Quiz`,
            time: new Date().toLocaleString()
          });
        });

        uiState.quizSubmitted = true;
        showToast(`Quiz submitted! You scored ${score}/${lesson.quiz.length} (+${earned} coins).`);
        render();
      });
    }

    const retakeBtn = document.getElementById("retake-quiz-btn");
    if (retakeBtn) {
      retakeBtn.addEventListener("click", () => {
        uiState.quizAnswers = {};
        uiState.quizSubmitted = false;
        render();
      });
    }

    const nextAfterQuiz = document.getElementById("next-lesson-after-quiz");
    if (nextAfterQuiz) {
      nextAfterQuiz.addEventListener("click", () => {
        uiState.selectedLessonIdx++;
        uiState.lessonMode = "reading";
        uiState.quizAnswers = {};
        uiState.quizSubmitted = false;
        render();
      });
    }

    // Study Planner & Day-Wise Alarm
    const plannerForm = document.getElementById("planner-form");
    if (plannerForm) {
      plannerForm.addEventListener("submit", e => {
        e.preventDefault();
        Alarm.requestPermission();
        const newTask = {
          id: "task-" + Date.now(),
          title: document.getElementById("task-title").value.trim(),
          subject: document.getElementById("task-subject").value,
          day: document.getElementById("task-day").value,
          date: document.getElementById("task-date").value,
          time: document.getElementById("task-time").value,
          tone: document.getElementById("task-tone").value,
          alarmEnabled: document.getElementById("task-alarm-enabled").checked,
          done: false
        };
        Store.updateCurrentUser(u => {
          u.plannerTasks.push(newTask);
          u.activities.push({
            text: `Scheduled "${newTask.title}" for ${newTask.day} at ${newTask.time}`,
            time: new Date().toLocaleString()
          });
        });
        showToast(`Study task & alarm saved for ${newTask.day} at ${newTask.time}!`);
        render();
      });
    }

    document.querySelectorAll("[data-pday]").forEach(btn => {
      btn.addEventListener("click", () => { uiState.plannerDayFilter = btn.dataset.pday; render(); });
    });

    document.querySelectorAll("[data-pview]").forEach(btn => {
      btn.addEventListener("click", () => { uiState.plannerView = btn.dataset.pview; render(); });
    });

    document.querySelectorAll(".toggle-task-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        Store.updateCurrentUser(u => {
          const t = u.plannerTasks.find(x => x.id === btn.dataset.tid);
          if (t) {
            t.done = !t.done;
            if (t.done) {
              u.coins = (u.coins || 0) + 5;
              u.activities.push({ text: `Completed study task: ${t.title} (+5 coins)`, time: new Date().toLocaleString() });
            }
          }
        });
        render();
      });
    });

    document.querySelectorAll(".toggle-alarm-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        Store.updateCurrentUser(u => {
          const t = u.plannerTasks.find(x => x.id === btn.dataset.tid);
          if (t) t.alarmEnabled = !t.alarmEnabled;
        });
        render();
      });
    });

    document.querySelectorAll(".delete-task-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        Store.updateCurrentUser(u => {
          u.plannerTasks = u.plannerTasks.filter(x => x.id !== btn.dataset.tid);
        });
        showToast("Task removed.");
        render();
      });
    });

    const testAlarmBtn = document.getElementById("test-alarm-btn");
    if (testAlarmBtn) {
      testAlarmBtn.addEventListener("click", () => {
        Alarm.startRinging({
          title: "Test Study Alarm — Time to Focus!",
          subject: "LEARNLIFT Planner",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          tone: "chime"
        });
      });
    }

    const notifBtn = document.getElementById("enable-notif-btn");
    if (notifBtn) {
      notifBtn.addEventListener("click", () => {
        Alarm.requestPermission();
        showToast("Browser notifications & audio alarm enabled!");
      });
    }

    // Edit Profile Modal
    const editProfBtn = document.getElementById("open-edit-profile");
    if (editProfBtn) {
      editProfBtn.addEventListener("click", () => {
        const u = Store.getCurrentUser();
        openGenericModal(`
          <h3 style="margin-bottom:14px;">Edit Profile</h3>
          <form id="edit-profile-form">
            <div class="form-group"><label class="form-label">Student Name</label><input class="form-input" id="ep-name" value="${escapeHtml(u.name)}" required /></div>
            <div class="form-group">
              <label class="form-label">Favourite Subject</label>
              <select class="form-select" id="ep-fav">
                ${DATA.subjects.map(s => `<option value="${s.id}" ${u.favouriteSubject === s.id ? "selected" : ""}>${s.name}</option>`).join("")}
              </select>
            </div>
            <div style="display:flex; gap:10px; justify-content:flex-end;">
              <button type="button" class="btn btn-secondary btn-sm" id="close-modal-btn">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm">Save Changes</button>
            </div>
          </form>
        `);
        document.getElementById("close-modal-btn").addEventListener("click", closeGenericModal);
        document.getElementById("edit-profile-form").addEventListener("submit", e => {
          e.preventDefault();
          Store.updateCurrentUser(user => {
            user.name = document.getElementById("ep-name").value.trim();
            user.favouriteSubject = document.getElementById("ep-fav").value;
          });
          closeGenericModal();
          showToast("Profile updated!");
          render();
        });
      });
    }

    // AI Assistant
    const aiForm = document.getElementById("ai-chat-form");
    if (aiForm) {
      aiForm.addEventListener("submit", e => {
        e.preventDefault();
        const input = document.getElementById("ai-chat-input");
        const msg = input.value.trim();
        if (!msg) return;
        uiState.aiMessages.push({ role: "user", text: msg });
        uiState.aiMessages.push({ role: "bot", text: getAiReply(msg) });
        render();
        const cw = document.getElementById("ai-chat-window");
        if (cw) cw.scrollTop = cw.scrollHeight;
      });
    }

    document.querySelectorAll(".ai-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        const q = btn.dataset.q;
        uiState.aiMessages.push({ role: "user", text: q });
        uiState.aiMessages.push({ role: "bot", text: getAiReply(q) });
        render();
        const cw = document.getElementById("ai-chat-window");
        if (cw) cw.scrollTop = cw.scrollHeight;
      });
    });

    // Help & Feedback
    const fbForm = document.getElementById("feedback-form");
    if (fbForm) {
      fbForm.addEventListener("submit", e => {
        e.preventDefault();
        const type = document.getElementById("fb-type").value;
        const message = document.getElementById("fb-message").value.trim();
        Store.updateCurrentUser(u => {
          u.feedbacks = u.feedbacks || [];
          u.feedbacks.push({ type, message, date: new Date().toLocaleString() });
        });
        showToast(`${type} submitted! Thank you for your feedback.`);
        render();
      });
    }
  }

  // =========================================================================
  // Alarm Modal & Live Clock Initialization
  // =========================================================================
  Alarm.init(task => {
    document.getElementById("alarm-modal-subject").textContent = task.subject || "Study Reminder";
    document.getElementById("alarm-modal-task").textContent = task.title;
    document.getElementById("alarm-modal-time").textContent = `Scheduled at ${task.time}`;
    document.getElementById("alarm-modal").classList.remove("hidden");
  });

  document.getElementById("alarm-dismiss-btn").addEventListener("click", () => {
    Alarm.stopRinging();
    document.getElementById("alarm-modal").classList.add("hidden");
    showToast("Alarm dismissed. Happy studying!");
  });

  document.getElementById("alarm-snooze-btn").addEventListener("click", () => {
    const active = Alarm.getActiveTask();
    Alarm.stopRinging();
    document.getElementById("alarm-modal").classList.add("hidden");
    if (active && active.id) {
      const now = new Date(Date.now() + 5 * 60000);
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      Store.updateCurrentUser(u => {
        const t = u.plannerTasks.find(x => x.id === active.id);
        if (t) t.time = `${hh}:${mm}`;
      });
      showToast(`Snoozed for 5 minutes (until ${hh}:${mm}).`);
      render();
    }
  });

  setInterval(() => {
    const clock = document.getElementById("planner-live-clock");
    if (clock) {
      clock.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
  }, 1000);

  // Initial route
  const initialHash = window.location.hash.replace("#", "");
  if (initialHash) {
    navigate(initialHash);
  } else {
    render();
  }
})();
