import React, { useState, useEffect, useRef } from 'react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, Plus, Trash2, GripVertical, Cloud, RefreshCw, LogOut, Bell, Clock, Repeat, X, RefreshCcw, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

// Notifications
import { LocalNotifications } from '@capacitor/local-notifications';

// Firebase Native Auth
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';

// Firebase Web SDK for Firestore
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, onSnapshot, deleteDoc, writeBatch } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyA_0Xh5PgfQRnSD6T0IXgy1vAT2QoynD9s",
  authDomain: "ember-e1fa4.firebaseapp.com",
  projectId: "ember-e1fa4",
  storageBucket: "ember-e1fa4.firebasestorage.app",
  messagingSenderId: "371517931828",
  appId: "1:371517931828:web:149fe058015d163b9ba561"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- Helpers ---
const formatDateStr = (date) => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const generateDays = (daysBefore = 30, daysAfter = 30) => {
  const dates = [];
  const today = new Date();
  for (let i = -daysBefore; i <= daysAfter; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    dates.push({
      id: formatDateStr(d),
      date: d,
      top: d.toLocaleDateString('en-US', { weekday: 'short' }),
      mid: String(d.getDate()),
      bot: d.toLocaleDateString('en-US', { month: 'short' })
    });
  }
  return dates;
};

const generateWeeks = (weeksBefore = 12, weeksAfter = 12) => {
  const weeks = [];
  const today = new Date();
  const day = today.getDay();
  const diff = today.getDate() - day + (day === 0 ? -6 : 1);
  const currentMonday = new Date(today);
  currentMonday.setDate(diff);
  currentMonday.setHours(0,0,0,0);
  
  for(let i = -weeksBefore; i <= weeksAfter; i++) {
    const start = new Date(currentMonday);
    start.setDate(currentMonday.getDate() + (i * 7));
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    
    const weekOfMonth = Math.ceil(start.getDate() / 7);
    const monthStr = start.toLocaleDateString('en-US', { month: 'short' });
    const label = `${String(start.getDate()).padStart(2,'0')}-${String(end.getDate()).padStart(2,'0')}`;
    
    weeks.push({
      id: formatDateStr(start),
      start,
      end,
      top: monthStr,
      mid: `Week ${weekOfMonth}`,
      bot: label
    });
  }
  return weeks;
};

const generateMonths = (monthsBefore = 6, monthsAfter = 6) => {
  const months = [];
  const today = new Date();
  for(let i = -monthsBefore; i <= monthsAfter; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    months.push({
      id: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}`,
      start: d,
      top: d.getFullYear().toString(),
      mid: d.toLocaleDateString('en-US', { month: 'short' }),
      bot: 'Month'
    });
  }
  return months;
};

// Robust Audio System (using standard files generated earlier)
const tickAudio = new Audio('/sounds/tick.wav');
const crossAudio = new Audio('/sounds/cross.wav');
const addAudio = new Audio('/sounds/add.wav');
const deleteAudio = new Audio('/sounds/delete.mp3');
const rewindAudio = new Audio('/sounds/rewind.wav');

const playSound = (audioObj, volume = 0.5) => {
  try {
    const clone = audioObj.cloneNode();
    clone.volume = volume;
    clone.play().catch(() => {});
  } catch (e) {}
};

const triggerHaptic = async (style = ImpactStyle.Light) => {
  try { await Haptics.impact({ style }); } catch (e) {}
};

function SortableTask({ task, viewMode, selectedId, selectedItem, toggleTask, deleteTask }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  let isCompleted = false;
  let aggregationText = null;

  if (viewMode === 'daily') {
    isCompleted = task.type === 'recurring' 
      ? (task.completedDates || []).includes(selectedId)
      : task.completed;
  } else if (viewMode === 'weekly') {
    if (task.type === 'single') {
      isCompleted = task.completed;
    } else {
      const targetStart = selectedItem.start.getTime();
      const targetEnd = selectedItem.end.getTime() + 86400000;
      const completions = (task.completedDates || []).filter(ds => {
        const dTime = new Date(ds).getTime();
        return dTime >= targetStart && dTime < targetEnd;
      }).length;
      
      const totalPossible = task.recurrence === 'daily' ? 7 : 1;
      isCompleted = completions >= totalPossible;
      aggregationText = `${completions}/${totalPossible} completed this week`;
    }
  } else if (viewMode === 'monthly') {
    if (task.type === 'single') {
      isCompleted = task.completed;
    } else {
      const y = selectedItem.start.getFullYear();
      const m = selectedItem.start.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      
      const completions = (task.completedDates || []).filter(ds => {
        const [dy, dm] = ds.split('-');
        return parseInt(dy) === y && parseInt(dm) === (m + 1);
      }).length;
      
      const totalPossible = task.recurrence === 'daily' ? daysInMonth : (task.recurrence === 'weekly' ? 4 : 1);
      isCompleted = completions >= totalPossible;
      aggregationText = `${completions}/${totalPossible} completed this month`;
    }
  }

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={`task-item ${isCompleted ? 'completed' : ''} ${isDragging ? 'dragging' : ''}`}
    >
      <div className="drag-handle" {...attributes} {...listeners}>
        <GripVertical size={20} />
      </div>
      
      <div className="checkbox" onClick={() => toggleTask(task, selectedId, viewMode)}>
        <Check size={16} strokeWidth={3} />
      </div>
      
      <div className="task-content-wrapper">
        <div className="task-content">
          <span>{task.text}</span>
          <div className="task-meta">
            {aggregationText ? (
              <span className="task-tag"><Repeat size={12}/> {aggregationText}</span>
            ) : (
              <>
                {task.time && <span className="task-tag"><Clock size={12}/> {task.time}</span>}
                {task.recurrence && task.recurrence !== 'none' && (
                  <span className="task-tag"><Repeat size={12}/> {task.recurrence === 'none' ? 'One-off' : task.recurrence}</span>
                )}
                {task.reminder && <span className="task-tag reminder"><Bell size={12}/> 15m</span>}
              </>
            )}
          </div>
        </div>
        <AnimatePresence>
          {isCompleted && (
            <motion.div 
              className="task-strike"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              exit={{ scaleX: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              style={{ width: '100%' }}
            />
          )}
        </AnimatePresence>
      </div>

      <button className="delete-btn" onClick={() => deleteTask(task.id)}>
        <Trash2 size={20} />
      </button>
    </div>
  );
}

const wrapMins = (mins) => ((mins % 1440) + 1440) % 1440;

const formatTime = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const RelativeScrubber = ({ value, onChange }) => {
  const [localDisplay, setLocalDisplay] = useState(value);
  const draggingRef = useRef(false);

  // Sync from parent if changed externally and not dragging
  useEffect(() => {
    if (!draggingRef.current) {
      setLocalDisplay(value);
    }
  }, [value]);

  const [h, m] = localDisplay.split(":").map(Number);
  const initialMins = h * 60 + m;

  const minsRef = useRef(initialMins);
  const lastXRef = useRef(null);
  const accRef = useRef(0);
  const lastTimeRef = useRef(0);

  useEffect(() => {
    if (!draggingRef.current) minsRef.current = initialMins;
  }, [initialMins]);

  const commit = (nextMins) => {
    nextMins = wrapMins(nextMins);
    if (nextMins === minsRef.current) return;

    minsRef.current = nextMins;
    triggerHaptic(ImpactStyle.Light);
    playSound(tickAudio, 0.4);
    
    const formatted = formatTime(nextMins);
    setLocalDisplay(formatted); // Force immediate local visual update
    onChange(formatted); // Notify parent async
  };

  const onPointerDown = (e) => {
    draggingRef.current = true;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    accRef.current = 0;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
  };

  const onPointerMove = (e) => {
    if (!draggingRef.current || lastXRef.current == null) return;

    const now = performance.now();
    const dx = e.clientX - lastXRef.current;
    const dt = Math.max(16, now - lastTimeRef.current);
    const velocity = Math.abs(dx / dt) * 1000;

    let multiplier = 1;
    if (velocity > 200) multiplier = 2;
    if (velocity > 800) multiplier = 5;
    if (velocity > 2000) multiplier = 10;

    // right = reduce time, left = increase time
    accRef.current += -dx * multiplier;

    if (Math.abs(accRef.current) >= 5) {
      const minutes = Math.trunc(accRef.current / 5);
      accRef.current -= minutes * 5;
      commit(minsRef.current + minutes);
    }

    lastXRef.current = e.clientX;
    lastTimeRef.current = now;
  };

  const onPointerUp = (e) => {
    draggingRef.current = false;
    lastXRef.current = null;
    accRef.current = 0;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  return (
    <div className="custom-time-picker" style={{ overflow: "hidden" }}>
      <div
        className="scrubber-track"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          touchAction: "none",
          cursor: "ew-resize",
          userSelect: "none",
        }}
      >
        <div className="scrubber-thumb" style={{ pointerEvents: "none" }}>
          <Clock size={16} /> {localDisplay}
        </div>
      </div>
    </div>
  );
};

const SwipeSelect = ({ value, onChange, options }) => {
  const [localValue, setLocalValue] = useState(value);
  const startXRef = useRef(null);
  const draggedRef = useRef(false);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const currentIndex = Math.max(0, options.findIndex(o => o.value === localValue));
  const selectedLabel = options[currentIndex]?.label || "Select";

  const moveNext = () => {
    triggerHaptic(ImpactStyle.Light);
    playSound(tickAudio, 0.4);

    const nextIdx = (currentIndex + 1) % options.length;
    const newValue = options[nextIdx].value;
    setLocalValue(newValue); // Force immediate local update
    onChange(newValue);
  };

  const handlePointerDown = (e) => {
    startXRef.current = e.clientX;
    draggedRef.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
  };

  const handlePointerMove = (e) => {
    if (startXRef.current == null) return;
    if (Math.abs(e.clientX - startXRef.current) > 30) {
      draggedRef.current = true;
    }
  };

  const handlePointerUp = (e) => {
    const startX = startXRef.current;
    startXRef.current = null;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (err) {}

    if (startX == null || Math.abs(e.clientX - startX) <= 30) return;

    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
      draggedRef.current = false;
    }, 250);

    moveNext();
  };

  const handlePointerCancel = () => {
    startXRef.current = null;
    draggedRef.current = false;
  };

  const handleClick = () => {
    if (suppressClickRef.current || draggedRef.current) return;
    moveNext();
  };

  return (
    <div
      className="custom-select-btn"
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        overflow: "hidden",
        height: "48px",
        flex: 1,
        borderRadius: "16px",
        background: "var(--surface-light)",
        position: "relative",
        touchAction: "pan-y",
        cursor: "pointer",
        userSelect: "none"
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px",
          pointerEvents: "none"
        }}
      >
        <Repeat size={18} style={{ color: "var(--primary)" }} />
        <span style={{ fontWeight: 600 }}>{selectedLabel}</span>
      </div>
    </div>
  );
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('synced');
  const [isInitializing, setIsInitializing] = useState(true);

  const [viewMode, setViewMode] = useState('daily');
  const [ripple, setRipple] = useState(null); 
  
  const [days] = useState(generateDays());
  const [weeks] = useState(generateWeeks());
  const [months] = useState(generateMonths());

  const todayStr = formatDateStr(new Date());
  
  const [selectedDayId, setSelectedDayId] = useState(todayStr);
  const [selectedWeekId, setSelectedWeekId] = useState(() => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1);
    const m = new Date(today); m.setDate(diff); m.setHours(0,0,0,0);
    return formatDateStr(m);
  });
  const [selectedMonthId, setSelectedMonthId] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2,'0')}`;
  });

  const sliderRef = useRef(null);
  const observerRef = useRef(null);
  const activeIdRef = useRef(null);
  const isProgrammaticScrollRef = useRef(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('23:59');
  const [newTaskRecurrence, setNewTaskRecurrence] = useState('none');
  const [newTaskReminder, setNewTaskReminder] = useState(false);

  // Initial setup: center scroll and init intersection observer
  useEffect(() => {
    if (!currentUser) return; // Ensure slider doesn't initialize until logged in

    let activeId = selectedDayId;
    if (viewMode === 'weekly') activeId = selectedWeekId;
    if (viewMode === 'monthly') activeId = selectedMonthId;
    
    activeIdRef.current = activeId;

    if (sliderRef.current) {
      const activeChild = sliderRef.current.querySelector(`.date-pill[data-id="${activeId}"]`);
      if (activeChild) {
        isProgrammaticScrollRef.current = true;
        // Jump instantly to center on mount/view change
        activeChild.scrollIntoView({ inline: 'center', behavior: 'instant' });
        setTimeout(() => { isProgrammaticScrollRef.current = false; }, 300);
      }
    }

    // Setup Observer for snap detection
    const container = sliderRef.current;
    if (!container) return;
    
    if (observerRef.current) observerRef.current.disconnect();

    observerRef.current = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
         if (entry.isIntersecting && !isProgrammaticScrollRef.current) {
            const id = entry.target.dataset.id;
            if (id && id !== activeIdRef.current) {
               activeIdRef.current = id;
               if (viewMode === 'daily') setSelectedDayId(id);
               if (viewMode === 'weekly') setSelectedWeekId(id);
               if (viewMode === 'monthly') setSelectedMonthId(id);
               
               triggerHaptic(ImpactStyle.Light);
               playSound(tickAudio, 0.5); // subtle ratchet sound
            }
         }
      });
    }, {
      root: container,
      rootMargin: "0px -49% 0px -49%", // strict center line
      threshold: 0
    });
    
    Array.from(container.children).forEach(c => observerRef.current.observe(c));

    return () => {
      if (observerRef.current) observerRef.current.disconnect();
    };
  }, [viewMode, days, weeks, months, currentUser]);

  useEffect(() => {
    const initNotifications = async () => {
      try { await LocalNotifications.requestPermissions(); } catch (e) {}
    };
    initNotifications();
  }, []);

  // Reset state when user logs out
  useEffect(() => {
    if (!currentUser) {
      setViewMode('daily');
      const today = new Date();
      setSelectedDayId(formatDateStr(today));
      
      const day = today.getDay();
      const diff = today.getDate() - day + (day === 0 ? -6 : 1);
      const m = new Date(today); m.setDate(diff); m.setHours(0,0,0,0);
      setSelectedWeekId(formatDateStr(m));
      
      setSelectedMonthId(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2,'0')}`);
    }
  }, [currentUser]);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const result = await FirebaseAuthentication.getCurrentUser();
        setCurrentUser(result.user || null);
      } catch (e) {
      } finally {
        setIsInitializing(false);
      }
    };
    fetchUser();
    FirebaseAuthentication.addListener('authStateChange', (event) => {
      setCurrentUser(event.user || null);
    });
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    setSyncStatus('syncing');

    const tasksRef = collection(db, `users/${currentUser.uid}/tasks`);
    const unsubscribe = onSnapshot(tasksRef, (snapshot) => {
      const cloudTasks = [];
      snapshot.forEach(doc => { cloudTasks.push({ id: doc.id, ...doc.data() }); });
      cloudTasks.sort((a, b) => a.order - b.order);
      setTasks(cloudTasks);
      setSyncStatus('synced');
    }, () => setSyncStatus('error'));

    return () => unsubscribe();
  }, [currentUser]);

  const triggerHaptic = async (style = ImpactStyle.Light) => {
    try { await Haptics.impact({ style }); } catch (e) {}
  };

  const handleViewSwitch = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    
    setRipple({ x, y, id: Date.now() });
    triggerHaptic(ImpactStyle.Heavy);
    playSound(tickAudio, 0.7);
    
    setViewMode(prev => {
      if (prev === 'daily') return 'weekly';
      if (prev === 'weekly') return 'monthly';
      return 'daily';
    });
  };

  const todayObj = new Date();
  const currentDayStr = formatDateStr(todayObj);
  const day = todayObj.getDay();
  const diff = todayObj.getDate() - day + (day === 0 ? -6 : 1);
  const mObj = new Date(todayObj); mObj.setDate(diff); mObj.setHours(0,0,0,0);
  const currentWeekStr = formatDateStr(mObj);
  const currentMonthStr = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2,'0')}`;

  const isResetDisabled = viewMode === 'daily' ? selectedDayId === currentDayStr :
                          viewMode === 'weekly' ? selectedWeekId === currentWeekStr :
                          selectedMonthId === currentMonthStr;

  const handleResetToToday = () => {
    if (isResetDisabled) return;
    
    triggerHaptic(ImpactStyle.Heavy);
    
    let targetId = todayStr;
    if (viewMode === 'weekly') targetId = currentWeekStr;
    if (viewMode === 'monthly') targetId = currentMonthStr;
    
    if (sliderRef.current) {
       const el = sliderRef.current.querySelector(`.date-pill[data-id="${targetId}"]`);
       if (el) {
          isProgrammaticScrollRef.current = false;
          el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
       }
    }
  };

  const handlePillClick = (id) => {
    if (activeIdRef.current === id) return;
    isProgrammaticScrollRef.current = true;
    
    if (viewMode === 'daily') setSelectedDayId(id);
    if (viewMode === 'weekly') setSelectedWeekId(id);
    if (viewMode === 'monthly') setSelectedMonthId(id);
    activeIdRef.current = id;
    
    triggerHaptic(ImpactStyle.Light);
    playSound(tickAudio, 0.6);
    
    const activeChild = sliderRef.current.querySelector(`.date-pill[data-id="${id}"]`);
    if (activeChild) {
      activeChild.scrollIntoView({ inline: 'center', behavior: 'smooth' });
      setTimeout(() => { isProgrammaticScrollRef.current = false; }, 500);
    }
  };

  const scheduleReminder = async (taskId, text, dateStr, timeStr) => {
    try {
      const [year, month, day] = dateStr.split('-');
      const [hours, mins] = timeStr.split(':');
      const due = new Date(year, month - 1, day, hours, mins);
      due.setMinutes(due.getMinutes() - 15);
      
      if (due.getTime() > Date.now()) {
        await LocalNotifications.schedule({
          notifications: [
            {
              title: "Ember Reminder",
              body: `${text} is due in 15 minutes!`,
              id: Math.floor(Math.random() * 1000000),
              schedule: { at: due },
              smallIcon: "res://ic_stat_name"
            }
          ]
        });
      }
    } catch (e) {
      console.error("Failed to schedule notification", e);
    }
  };

  const addTask = async (e) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    
    triggerHaptic(ImpactStyle.Heavy);
    playSound(addAudio, 0.3); 
    setSyncStatus('syncing');
    
    const newId = Date.now().toString();
    const isRecurring = newTaskRecurrence !== 'none';
    
    let baseDateStr = selectedDayId; 
    if (viewMode === 'weekly') {
      const w = weeks.find(w => w.id === selectedWeekId);
      if (w) baseDateStr = formatDateStr(w.start);
    } else if (viewMode === 'monthly') {
      const m = months.find(m => m.id === selectedMonthId);
      if (m) baseDateStr = formatDateStr(m.start);
    }
    
    const taskData = { 
      text: newTaskText, 
      type: isRecurring ? 'recurring' : 'single',
      recurrence: newTaskRecurrence,
      date: baseDateStr,
      time: newTaskTime || null,
      reminder: newTaskReminder,
      completed: false,
      completedDates: [],
      order: tasks.length 
    };
    
    setNewTaskText('');
    setNewTaskTime('23:59');
    setNewTaskRecurrence('none');
    setNewTaskReminder(false);
    setIsModalOpen(false);

    try {
      await setDoc(doc(db, `users/${currentUser.uid}/tasks/${newId}`), taskData);
      if (newTaskReminder && newTaskTime) {
        scheduleReminder(newId, newTaskText, baseDateStr, newTaskTime);
      }
    } catch (error) {
      console.error('Error adding', error);
    }
  };

  const toggleTask = async (task, activeSelectorId, currentViewMode) => {
    triggerHaptic(ImpactStyle.Heavy);
    playSound(crossAudio, 0.4); 
    setSyncStatus('syncing');
    
    try {
      const ref = doc(db, `users/${currentUser.uid}/tasks/${task.id}`);
      
      if (task.type === 'recurring') {
        if (currentViewMode === 'daily') {
          const completedDates = task.completedDates || [];
          const isCompletedToday = completedDates.includes(activeSelectorId);
          const newCompletedDates = isCompletedToday 
            ? completedDates.filter(d => d !== activeSelectorId)
            : [...completedDates, activeSelectorId];
          await setDoc(ref, { completedDates: newCompletedDates }, { merge: true });
        } else {
          const todayStr = formatDateStr(new Date());
          const newCompletedDates = [...(task.completedDates || []), todayStr];
          await setDoc(ref, { completedDates: newCompletedDates }, { merge: true });
        }
      } else {
        await setDoc(ref, { completed: !task.completed }, { merge: true });
      }
    } catch (error) {
      console.error('Error toggling', error);
    }
  };

  const deleteTask = async (id) => {
    triggerHaptic(ImpactStyle.Heavy);
    playSound(deleteAudio, 0.3);
    setSyncStatus('syncing');
    try {
      await deleteDoc(doc(db, `users/${currentUser.uid}/tasks/${id}`));
    } catch (error) {
      console.error('Error deleting', error);
    }
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      triggerHaptic(ImpactStyle.Light);
      setSyncStatus('syncing');
      
      const visibleTasks = filteredTasks;
      const oldIndex = visibleTasks.findIndex(i => i.id === active.id);
      const newIndex = visibleTasks.findIndex(i => i.id === over.id);
      const newVisibleOrder = arrayMove(visibleTasks, oldIndex, newIndex);
      
      try {
        const batch = writeBatch(db);
        newVisibleOrder.forEach((t, index) => {
          const ref = doc(db, `users/${currentUser.uid}/tasks/${t.id}`);
          batch.update(ref, { order: index });
        });
        await batch.commit();
        setSyncStatus('synced');
      } catch (e) {}
    }
  };

  const handleLogin = async () => {
    triggerHaptic(ImpactStyle.Heavy);
    try {
      await FirebaseAuthentication.signInWithGoogle();
    } catch (error) {
      console.error('Google Sign In Error', error);
      alert('Login Failed: ' + error.message);
    }
  };

  if (isInitializing) {
    return <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center' }}>Loading...</div>;
  }

  if (!currentUser) {
    return (
      <div className="app-container">
        <div className="auth-overlay">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ width: '100%', maxWidth: '320px' }}>
            <h2>Welcome to Ember</h2>
            <p>Sign in with your Google Account to automatically sync tasks.</p>
            <button onClick={handleLogin} className="google-btn" style={{ justifyContent: 'center', backgroundColor: '#FFFFFF', color: '#1D3557', border: '1px solid #E5E5EA', width: '100%' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Sign in with Google
            </button>
          </motion.div>
        </div>
      </div>
    );
  }

  let activeDataArray = days;
  let activeId = selectedDayId;
  let activeItem = null;

  if (viewMode === 'weekly') {
    activeDataArray = weeks;
    activeId = selectedWeekId;
    activeItem = weeks.find(w => w.id === activeId);
  } else if (viewMode === 'monthly') {
    activeDataArray = months;
    activeId = selectedMonthId;
    activeItem = months.find(m => m.id === activeId);
  } else {
    activeItem = days.find(d => d.id === activeId);
  }

  const filteredTasks = tasks.filter(t => {
    const taskStart = new Date(t.date).getTime();
    if (viewMode === 'daily') {
      if (t.type === 'single') return t.date === activeId;
      if (new Date(activeId).getTime() < taskStart) return false;
      if (t.recurrence === 'daily') return true;
      if (t.recurrence === 'weekly') return new Date(activeId).getDay() === new Date(t.date).getDay();
      if (t.recurrence === 'monthly') return new Date(activeId).getDate() === new Date(t.date).getDate();
      return false;
    } 
    else if (viewMode === 'weekly' && activeItem) {
      const weekStart = activeItem.start.getTime();
      const weekEnd = activeItem.end.getTime() + 86400000;
      if (t.type === 'single') {
        return taskStart >= weekStart && taskStart < weekEnd;
      } else {
        return taskStart < weekEnd; 
      }
    }
    else if (viewMode === 'monthly' && activeItem) {
      const y = activeItem.start.getFullYear();
      const m = activeItem.start.getMonth();
      const monthStart = new Date(y, m, 1).getTime();
      const monthEnd = new Date(y, m + 1, 0).getTime() + 86400000;
      if (t.type === 'single') {
        return taskStart >= monthStart && taskStart < monthEnd;
      } else {
        return taskStart < monthEnd;
      }
    }
    return false;
  });

  const sortedTasks = [...filteredTasks].sort((a, b) => {
    let aCompleted = false;
    let bCompleted = false;
    if (viewMode === 'daily') {
      aCompleted = a.type === 'recurring' ? (a.completedDates || []).includes(activeId) : a.completed;
      bCompleted = b.type === 'recurring' ? (b.completedDates || []).includes(activeId) : b.completed;
    } else {
      aCompleted = a.type === 'single' && a.completed;
      bCompleted = b.type === 'single' && b.completed;
    }
    if (aCompleted === bCompleted) return 0;
    return aCompleted ? 1 : -1;
  });

  return (
    <div className="app-container" style={{ position: 'relative', overflow: 'hidden' }}>
      <AnimatePresence>
        {ripple && (
          <motion.div
            key={ripple.id}
            initial={{ scale: 0, opacity: 0.8 }}
            animate={{ scale: 30, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            style={{
              position: 'fixed', top: ripple.y, left: ripple.x,
              width: 40, height: 40, borderRadius: '50%',
              backgroundColor: 'var(--primary)', zIndex: 1000,
              pointerEvents: 'none', transform: 'translate(-50%, -50%)'
            }}
          />
        )}
      </AnimatePresence>

      <header className="header" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '16px', position: 'relative', zIndex: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="header-text" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1><span style={{ color: 'var(--primary)' }}>E</span>mber</h1>
            <div className="view-switcher-btn" onClick={handleViewSwitch}>
              {viewMode.charAt(0).toUpperCase() + viewMode.slice(1)} <RefreshCcw size={16} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className={`cloud-status ${syncStatus}`}>
              {syncStatus === 'synced' && <Cloud size={20} />}
              {syncStatus === 'syncing' && <RefreshCw size={20} />}
            </div>
            <button onClick={() => FirebaseAuthentication.signOut()} style={{ background: 'none', border: 'none', color: 'var(--text-main)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
              <LogOut size={20} />
            </button>
            <div 
              className="view-switcher-btn" 
              onClick={handleResetToToday} 
              style={{ 
                padding: '6px', 
                borderRadius: '50%',
                opacity: isResetDisabled ? 0.3 : 1,
                pointerEvents: isResetDisabled ? 'none' : 'auto'
              }}
            >
              <RotateCcw size={16} />
            </div>
          </div>
        </div>
      </header>

      {/* Date Slider */}
      <div className="calendar-slider" ref={sliderRef}>
        {activeDataArray.map((item, index) => {
          const isActive = item.id === activeId;
          return (
            <div 
              key={item.id + index} 
              data-id={item.id}
              className={`date-pill ${isActive ? 'active' : ''}`}
              onClick={() => handlePillClick(item.id)}
            >
              <span className="pill-top">{item.top}</span>
              <span className="pill-mid">{item.mid}</span>
              <span className="pill-bot">{item.bot}</span>
            </div>
          );
        })}
      </div>

      <div className="task-list">
        <DndContext collisionDetection={closestCenter} onDragStart={() => triggerHaptic(ImpactStyle.Medium)} onDragEnd={handleDragEnd}>
          <SortableContext items={filteredTasks} strategy={verticalListSortingStrategy}>
            <AnimatePresence>
              {sortedTasks.map(task => (
                <motion.div
                  key={task.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.2 }}
                >
                  <SortableTask 
                    task={task} 
                    viewMode={viewMode}
                    selectedId={activeId} 
                    selectedItem={activeItem}
                    toggleTask={toggleTask} 
                    deleteTask={deleteTask} 
                  />
                </motion.div>
              ))}
            </AnimatePresence>
            {filteredTasks.length === 0 && (
              <div className="empty-state">
                <Check size={48} opacity={0.5} />
                <p>Nothing scheduled for this time.</p>
              </div>
            )}
          </SortableContext>
        </DndContext>
      </div>

      <button className="floating-add-btn" onClick={() => setIsModalOpen(true)}>
        <Plus size={32} strokeWidth={2.5} />
      </button>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <motion.div 
            className="modal-content" 
            onClick={e => e.stopPropagation()}
            initial={{ y: 200, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 200, opacity: 0 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: 'var(--text-main)' }}>New Task</h3>
              <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={24} />
              </button>
            </div>
            
            <input 
              autoFocus
              className="modal-input"
              type="text" 
              placeholder="What needs to be done?" 
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
            />
            
            <div style={{ display: 'flex', flexDirection: 'row', gap: '16px', margin: '20px 0' }}>
              <RelativeScrubber value={newTaskTime} onChange={setNewTaskTime} />
              
              <SwipeSelect 
                value={newTaskRecurrence} 
                onChange={setNewTaskRecurrence}
                options={[
                  { value: 'none', label: 'One-off' },
                  { value: 'daily', label: 'Daily' },
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'monthly', label: 'Monthly' },
                ]}
              />
            </div>

            <div className="modal-row" style={{ justifyContent: 'flex-start' }}>
               <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)', fontSize: '15px', fontWeight: '500' }}>
                 <input 
                   type="checkbox" 
                   checked={newTaskReminder}
                   onChange={e => setNewTaskReminder(e.target.checked)}
                   style={{ width: '20px', height: '20px', accentColor: 'var(--primary)' }}
                 />
                 Remind me 15m before
               </label>
            </div>
            
            <button className="modal-action-btn" onClick={addTask}>Save Task</button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
