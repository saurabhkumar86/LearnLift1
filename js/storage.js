// LEARNLIFT LocalStorage State Manager
window.LearnLiftStorage = (() => {
  const KEY = "learnlift_app_state_v1";

  function getTodayDayName() {
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return days[new Date().getDay()];
  }

  function getTodayDateStr() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  function createDefaultState() {
    return {
      users: [
        {
          id: "demo-student",
          name: "Aarav Mehta",
          email: "aarav@learnlift.edu",
          password: "password123",
          selectedClass: null,
          favouriteSubject: "math",
          coins: 50,
          completedLessons: {}, // { lessonId: { mode: 'reading'|'video', completedAt } }
          quizResults: {}, // { lessonId: { score, total, percentage, coinsEarned, attempts, date } }
          unlockedLessons: {}, // { "6-math": 1 } -> highest unlocked lesson number
          plannerTasks: [
            {
              id: "task-1",
              title: "Revise Fractions & Practice 5 Sums",
              subject: "Mathematics",
              day: getTodayDayName(),
              date: getTodayDateStr(),
              time: "17:00",
              alarmEnabled: true,
              tone: "chime",
              done: false,
              firedToday: false
            },
            {
              id: "task-2",
              title: "Read Science Chapter Notes",
              subject: "Science",
              day: getTodayDayName(),
              date: getTodayDateStr(),
              time: "18:30",
              alarmEnabled: true,
              tone: "bell",
              done: false,
              firedToday: false
            }
          ],
          activities: [
            { text: "Joined LEARNLIFT with 50 welcome coins!", time: new Date().toLocaleString() }
          ],
          feedbacks: []
        }
      ],
      currentUserId: null
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) {
        const init = createDefaultState();
        save(init);
        return init;
      }
      return JSON.parse(raw);
    } catch (e) {
      const init = createDefaultState();
      save(init);
      return init;
    }
  }

  function save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  function getCurrentUser() {
    const state = load();
    if (!state.currentUserId) return null;
    return state.users.find(u => u.id === state.currentUserId) || null;
  }

  function updateCurrentUser(updaterFn) {
    const state = load();
    const idx = state.users.findIndex(u => u.id === state.currentUserId);
    if (idx === -1) return null;
    updaterFn(state.users[idx]);
    save(state);
    return state.users[idx];
  }

  function login(email, password) {
    const state = load();
    const user = state.users.find(
      u => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password
    );
    if (!user) return { ok: false, error: "Invalid email or password." };
    state.currentUserId = user.id;
    save(state);
    return { ok: true, user };
  }

  function register(name, email, password) {
    const state = load();
    const exists = state.users.some(u => u.email.toLowerCase() === email.trim().toLowerCase());
    if (exists) return { ok: false, error: "An account with this email already exists." };
    const newUser = {
      id: "user-" + Date.now(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      selectedClass: null, // Selected after login per specification
      favouriteSubject: "math",
      coins: 50,
      completedLessons: {},
      quizResults: {},
      unlockedLessons: {},
      plannerTasks: [],
      activities: [
        { text: "Created LEARNLIFT account (+50 welcome coins)", time: new Date().toLocaleString() }
      ],
      feedbacks: []
    };
    state.users.push(newUser);
    state.currentUserId = newUser.id;
    save(state);
    return { ok: true, user: newUser };
  }

  function logout() {
    const state = load();
    state.currentUserId = null;
    save(state);
  }

  function resetPassword(email, newPassword) {
    const state = load();
    const user = state.users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) return { ok: false, error: "No account found with that email." };
    user.password = newPassword;
    save(state);
    return { ok: true };
  }

  function getUnlockedLessonNumber(user, classId, subjectId) {
    if (!user) return 1;
    const key = `${classId}-${subjectId}`;
    return user.unlockedLessons[key] || 1;
  }

  return {
    load,
    save,
    getCurrentUser,
    updateCurrentUser,
    login,
    register,
    logout,
    resetPassword,
    getUnlockedLessonNumber,
    getTodayDayName,
    getTodayDateStr
  };
})();
