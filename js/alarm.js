// LEARNLIFT Day-Wise Study Planner Alarm Engine (Web Audio API + Live Scheduler)
window.LearnLiftAlarm = (() => {
  let audioCtx = null;
  let ringInterval = null;
  let activeTask = null;
  let onTriggerCallback = null;
  let lastCheckedMinute = "";

  function ensureAudioContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playTonePattern(tone = "chime") {
    ensureAudioContext();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const notes = tone === "bell"
      ? [659.25, 880, 659.25, 880]
      : tone === "digital"
      ? [987.77, 987.77, 1318.5, 987.77]
      : [523.25, 659.25, 783.99, 1046.5]; // gentle plum chime

    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = tone === "digital" ? "square" : "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.18);

      gain.gain.setValueAtTime(0.001, now + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.18 + 0.35);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.38);
    });
  }

  function startRinging(task) {
    stopRinging();
    activeTask = task;
    playTonePattern(task.tone || "chime");
    ringInterval = setInterval(() => {
      playTonePattern(task.tone || "chime");
    }, 2400);

    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification("LEARNLIFT Study Alarm ⏰", {
          body: `${task.subject}: ${task.title} (${task.time})`
        });
      } catch (e) {}
    }

    if (onTriggerCallback) onTriggerCallback(task);
  }

  function stopRinging() {
    if (ringInterval) {
      clearInterval(ringInterval);
      ringInterval = null;
    }
    activeTask = null;
  }

  function checkAlarms() {
    const user = window.LearnLiftStorage.getCurrentUser();
    if (!user || !user.plannerTasks || user.plannerTasks.length === 0) return;

    const now = new Date();
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayName = days[now.getDay()];
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const currentHHMM = `${hh}:${mm}`;
    const todayDate = window.LearnLiftStorage.getTodayDateStr();

    const minuteStamp = `${todayDate}_${currentHHMM}`;
    if (minuteStamp === lastCheckedMinute) return;

    const dueTask = user.plannerTasks.find(t => {
      if (!t.alarmEnabled || t.done) return false;
      if (t.time !== currentHHMM) return false;
      const matchesDay = t.day === todayName || t.date === todayDate;
      return matchesDay;
    });

    if (dueTask) {
      lastCheckedMinute = minuteStamp;
      startRinging(dueTask);
    }
  }

  function init(callback) {
    onTriggerCallback = callback;
    setInterval(checkAlarms, 3000);
  }

  function requestPermission() {
    ensureAudioContext();
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }

  return {
    init,
    playTonePattern,
    startRinging,
    stopRinging,
    requestPermission,
    getActiveTask: () => activeTask
  };
})();
