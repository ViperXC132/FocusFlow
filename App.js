import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Animated, FlatList, Keyboard, KeyboardAvoidingView, Modal, PanResponder,
  Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, AudioLines, Check, CheckCheck,
  ChevronDown, Circle, Clock3, Command, Flame, Inbox, ListTodo, Mic, Moon,
  MoreHorizontal, Plus, Search, Settings2, Sparkles, Sun, Trash2, X, Zap
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { formatDue, parseTaskInput } from './src/taskParser';

const STORAGE_KEY = '@focusflow/tasks-v1';
const THEME_KEY = '@focusflow/theme-v1';

const palettes = {
  light: {
    bg: '#F5F5F2', surface: '#FFFFFF', surface2: '#ECEDE9', text: '#171916',
    muted: '#858A82', line: '#E7E9E3', accent: '#506B55', accentSoft: '#E7EEE6',
    card: '#FFFFFF', shadow: '#182018', input: '#F0F1ED', danger: '#C45D55',
    high: '#B86B50', medium: '#9B874C', low: '#64816A'
  },
  dark: {
    bg: '#101210', surface: '#191D19', surface2: '#242A24', text: '#F2F4EF',
    muted: '#929A91', line: '#2B322B', accent: '#A9C5A7', accentSoft: '#26352A',
    card: '#191D19', shadow: '#000000', input: '#222822', danger: '#E17A70',
    high: '#E09A7D', medium: '#D7BE78', low: '#A9C5A7'
  }
};

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const isSameDay = (a, b) => {
  const x = new Date(a), y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};

function IconButton({ children, onPress, style, accessibilityLabel }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.iconButton, style, pressed && { opacity: 0.65, transform: [{ scale: 0.96 }] }]}>{children}</Pressable>;
}

function TaskCard({ task, theme, colors, onComplete, onDelete, onMove, onEdit }) {
  const pan = useRef(new Animated.ValueXY()).current;
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, gesture) => {
      Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false, speed: 24 }).start();
      if (gesture.dy > 42) onMove(task.id, 1);
      if (gesture.dy < -42) onMove(task.id, -1);
    },
    onPanResponderTerminate: () => Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start()
  }), [task.id, onMove, pan]);

  const energyColor = task.energy === 'high' ? colors.high : task.energy === 'low' ? colors.low : colors.medium;
  return (
    <Animated.View style={[styles.taskCard, { backgroundColor: colors.card, shadowColor: colors.shadow, transform: pan.getTranslateTransform() }]}>
      <View style={styles.cardTop}>
        <Pressable onPress={() => onComplete(task.id)} style={styles.checkHit} accessibilityRole="button" accessibilityLabel={task.done ? 'Mark task active' : 'Complete task'}>
          <View style={[styles.checkCircle, { borderColor: task.done ? colors.accent : colors.line, backgroundColor: task.done ? colors.accent : 'transparent' }]}>
            {task.done ? <Check size={14} color={theme === 'dark' ? '#101210' : '#FFFFFF'} strokeWidth={2.8} /> : null}
          </View>
        </Pressable>
        <Pressable style={styles.taskMain} onPress={() => onEdit(task)}>
          <Text numberOfLines={2} style={[styles.taskTitle, { color: colors.text }, task.done && styles.completedText]}>{task.title}</Text>
          <View style={styles.metaRow}>
            <Clock3 size={12} color={colors.muted} />
            <Text style={[styles.metaText, { color: colors.muted }]}>{formatDue(task.dueAt)}</Text>
            <View style={[styles.metaDot, { backgroundColor: colors.line }]} />
            <Text style={[styles.metaText, { color: colors.muted }]}>{task.duration} min</Text>
          </View>
        </Pressable>
        <View {...responder.panHandlers} style={styles.dragHandle}>
          <View style={[styles.dragLine, { backgroundColor: colors.muted }]} /><View style={[styles.dragLine, { backgroundColor: colors.muted }]} /><View style={[styles.dragLine, { backgroundColor: colors.muted }]} />
        </View>
      </View>
      <View style={styles.cardBottom}>
        <View style={[styles.energyPill, { backgroundColor: colors.surface2 }]}>
          <View style={[styles.energyDot, { backgroundColor: energyColor }]} />
          <Text style={[styles.energyText, { color: colors.muted }]}>{task.energy} energy</Text>
        </View>
        <View style={styles.cardActions}>
          <IconButton style={styles.smallAction} accessibilityLabel="Move task earlier or later" onPress={() => onMove(task.id, 1)}><ArrowDown size={14} color={colors.muted} /></IconButton>
          <IconButton style={styles.smallAction} accessibilityLabel="Delete task" onPress={() => onDelete(task.id)}><Trash2 size={14} color={colors.muted} /></IconButton>
        </View>
      </View>
    </Animated.View>
  );
}

function TaskEditor({ visible, onClose, onSave, initial, colors, theme }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [dateText, setDateText] = useState(initial ? formatDue(initial.dueAt) : 'Today');
  const [duration, setDuration] = useState(String(initial?.duration || 30));
  const [energy, setEnergy] = useState(initial?.energy || 'medium');
  useEffect(() => {
    setTitle(initial?.title || '');
    setDateText(initial ? formatDue(initial.dueAt) : 'Today');
    setDuration(String(initial?.duration || 30));
    setEnergy(initial?.energy || 'medium');
  }, [initial, visible]);
  const save = () => {
    if (!title.trim()) return;
    let dueAt = initial?.dueAt || new Date(Date.now() + 60 * 60 * 1000).toISOString();
    if (!initial && dateText.toLowerCase().includes('tomorrow')) dueAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    onSave({ title: title.trim(), dueAt, duration: Math.max(5, Number(duration) || 30), energy });
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalShade}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}><Text style={[styles.sheetTitle, { color: colors.text }]}>{initial ? 'Edit task' : 'New task'}</Text><IconButton onPress={onClose}><X size={20} color={colors.muted} /></IconButton></View>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>WHAT NEEDS TO GET DONE?</Text>
          <TextInput autoFocus placeholder="e.g. Finish the project brief" placeholderTextColor={colors.muted} value={title} onChangeText={setTitle} multiline style={[styles.titleInput, { color: colors.text, backgroundColor: colors.input }]} />
          <View style={styles.fieldRow}>
            <View style={{ flex: 1 }}><Text style={[styles.fieldLabel, { color: colors.muted }]}>DURATION · MIN</Text><TextInput keyboardType="number-pad" value={duration} onChangeText={setDuration} style={[styles.compactInput, { color: colors.text, backgroundColor: colors.input }]} /></View>
            <View style={{ flex: 1.6 }}><Text style={[styles.fieldLabel, { color: colors.muted }]}>SCHEDULE</Text><View style={[styles.compactInput, { backgroundColor: colors.input, justifyContent: 'center' }]}><Text style={{ color: colors.text }}>{dateText}</Text></View></View>
          </View>
          <Text style={[styles.fieldLabel, { color: colors.muted, marginTop: 20 }]}>ENERGY REQUIRED</Text>
          <View style={styles.energyChoices}>{['low', 'medium', 'high'].map(level => <Pressable key={level} onPress={() => setEnergy(level)} style={[styles.energyChoice, { backgroundColor: energy === level ? colors.accentSoft : colors.input }]}><Text style={{ color: energy === level ? colors.accent : colors.muted, fontWeight: '600', textTransform: 'capitalize' }}>{level}</Text></Pressable>)}</View>
          <Pressable onPress={save} style={[styles.primaryButton, { backgroundColor: colors.accent }]}><Text style={[styles.primaryButtonText, { color: theme === 'dark' ? '#101210' : '#FFFFFF' }]}>{initial ? 'Save changes' : 'Create task'}</Text><ArrowRight size={17} color={theme === 'dark' ? '#101210' : '#FFFFFF'} /></Pressable>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [theme, setTheme] = useState('light');
  const [tab, setTab] = useState('Today');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState(false);
  const [editing, setEditing] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const colors = palettes[theme];

  useEffect(() => {
    (async () => {
      try {
        const [savedTasks, savedTheme] = await Promise.all([AsyncStorage.getItem(STORAGE_KEY), AsyncStorage.getItem(THEME_KEY)]);
        if (savedTasks) setTasks(JSON.parse(savedTasks));
        if (savedTheme === 'dark' || savedTheme === 'light') setTheme(savedTheme);
      } catch (error) { console.warn('Unable to restore FocusFlow data', error); }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => { if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)).catch(() => {}); }, [tasks, loaded]);
  useEffect(() => { if (loaded) AsyncStorage.setItem(THEME_KEY, theme).catch(() => {}); }, [theme, loaded]);

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', event => {
    const value = event.results?.[0]?.transcript || '';
    setTranscript(value);
  });
  useSpeechRecognitionEvent('error', event => {
    setListening(false);
    Alert.alert('Voice capture unavailable', event.message || 'Try typing your task instead.');
  });

  const today = new Date();
  const activeTasks = tasks.filter(task => !task.done);
  const doneTasks = tasks.filter(task => task.done);
  const todayTasks = activeTasks.filter(task => isSameDay(task.dueAt, today));
  const upcomingTasks = activeTasks.filter(task => !isSameDay(task.dueAt, today));
  const visibleTasks = useMemo(() => {
    const base = tab === 'Done' ? doneTasks : tab === 'Upcoming' ? upcomingTasks : todayTasks;
    return base.filter(task => task.title.toLowerCase().includes(query.toLowerCase()));
  }, [tasks, tab, query]);

  const buzz = useCallback((kind = 'selection') => {
    if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.selectionAsync().catch(() => {});
  }, []);

  const addTask = (parsed) => {
    setTasks(prev => [{ ...parsed, id: uid(), done: false, order: Date.now() }, ...prev]);
    buzz('success');
  };
  const saveEditor = (data) => {
    if (editing) setTasks(prev => prev.map(task => task.id === editing.id ? { ...task, ...data } : task));
    else addTask({ ...data, createdAt: new Date().toISOString() });
    setEditing(null);
  };
  const completeTask = id => {
    setTasks(prev => prev.map(task => task.id === id ? { ...task, done: !task.done, completedAt: !task.done ? new Date().toISOString() : null } : task));
    buzz('success');
  };
  const deleteTask = id => Alert.alert('Delete task?', 'This task will be removed from FocusFlow.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => setTasks(prev => prev.filter(task => task.id !== id)) }
  ]);
  const moveTask = (id, direction) => {
    setTasks(prev => {
      const copy = [...prev];
      const index = copy.findIndex(item => item.id === id);
      if (index < 0) return prev;
      const next = Math.max(0, Math.min(copy.length - 1, index + direction));
      [copy[index], copy[next]] = [copy[next], copy[index]];
      return copy;
    });
    buzz();
  };
  const openEditor = task => { setEditing(task || null); setEditor(true); };
  const createFromText = value => {
    const parsed = parseTaskInput(value);
    if (!parsed) return;
    addTask(parsed);
    setTranscript('');
    Keyboard.dismiss();
    setEditor(false);
  };
  const startVoice = async () => {
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Microphone permission needed', 'Allow microphone and speech recognition access to create tasks by voice.');
        return;
      }
      setTranscript('');
      ExpoSpeechRecognitionModule.start({ lang: 'en-US', interimResults: true, continuous: false });
    } catch (error) {
      Alert.alert('Voice capture unavailable', 'Speech recognition is not available on this device. You can still type tasks normally.');
    }
  };
  const stopVoice = () => {
    try { ExpoSpeechRecognitionModule.stop(); } catch (_) {}
    setListening(false);
    if (transcript.trim()) createFromText(transcript);
  };

  const completedToday = doneTasks.filter(task => task.completedAt && isSameDay(task.completedAt, today)).length;
  const progress = todayTasks.length + completedToday > 0 ? completedToday / (todayTasks.length + completedToday) : 0;
  const greeting = today.getHours() < 12 ? 'Good morning' : today.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const dateLabel = today.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  if (!loaded) return <View style={[styles.loading, { backgroundColor: colors.bg }]}><Sparkles size={26} color={colors.accent} /><Text style={{ color: colors.muted, marginTop: 12 }}>Getting things in order…</Text></View>;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <ExpoStatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.header}>
        <View style={styles.brand}><View style={[styles.brandMark, { backgroundColor: colors.accent }]}><Command size={17} color={theme === 'dark' ? '#101210' : '#FFFFFF'} /></View><Text style={[styles.brandName, { color: colors.text }]}>focusflow</Text></View>
        <View style={styles.headerActions}>
          <IconButton onPress={() => { setTheme(theme === 'light' ? 'dark' : 'light'); buzz(); }} accessibilityLabel="Toggle theme">{theme === 'light' ? <Moon size={19} color={colors.text} /> : <Sun size={19} color={colors.text} />}</IconButton>
          <IconButton onPress={() => setShowSettings(true)} accessibilityLabel="Settings"><Settings2 size={19} color={colors.text} /></IconButton>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.greetingBlock}>
          <Text style={[styles.dateLabel, { color: colors.muted }]}>{dateLabel.toUpperCase()}</Text>
          <Text style={[styles.greeting, { color: colors.text }]}>{greeting}.</Text>
          <Text style={[styles.subGreeting, { color: colors.muted }]}>Make space for what matters.</Text>
        </View>

        <View style={[styles.focusCard, { backgroundColor: colors.surface }]}>
          <View style={styles.focusTop}><View><Text style={[styles.focusEyebrow, { color: colors.muted }]}>YOUR DAILY FOCUS</Text><Text style={[styles.focusNumber, { color: colors.text }]}>{completedToday}<Text style={[styles.focusTotal, { color: colors.muted }]}> / {todayTasks.length + completedToday}</Text></Text><Text style={[styles.focusCaption, { color: colors.muted }]}>tasks completed today</Text></View><View style={[styles.progressRing, { borderColor: colors.surface2 }]}><Text style={[styles.progressValue, { color: colors.accent }]}>{Math.round(progress * 100)}%</Text></View></View>
          <View style={[styles.progressTrack, { backgroundColor: colors.surface2 }]}><View style={[styles.progressFill, { width: (progress * 100) + '%', backgroundColor: colors.accent }]} /></View>
        </View>

        <View style={styles.captureHeader}><Text style={[styles.sectionTitle, { color: colors.text }]}>Quick capture</Text><Text style={[styles.captureHint, { color: colors.muted }]}>Just say it. We’ll sort it out.</Text></View>
        <View style={[styles.captureBox, { backgroundColor: colors.surface }]}>
          <View style={[styles.captureIcon, { backgroundColor: colors.accentSoft }]}><Sparkles size={17} color={colors.accent} /></View>
          <TextInput value={transcript} onChangeText={setTranscript} placeholder="Add a task or try “Call mum tomorrow at 5”" placeholderTextColor={colors.muted} style={[styles.captureInput, { color: colors.text }]} returnKeyType="done" onSubmitEditing={() => createFromText(transcript)} />
          <IconButton onPress={listening ? stopVoice : startVoice} style={[styles.micButton, { backgroundColor: listening ? colors.danger : colors.accent }]} accessibilityLabel={listening ? 'Stop voice capture' : 'Create task by voice'}><Mic size={17} color="#FFFFFF" /></IconButton>
        </View>
        {listening ? <View style={styles.listeningRow}><AudioLines size={13} color={colors.accent} /><Text style={[styles.listeningLabel, { color: colors.accent }]}>Listening… tap the mic when you’re done.</Text></View> : null}
        <View style={styles.quickActions}><Pressable onPress={() => createFromText(transcript)} style={[styles.addTextButton, { backgroundColor: colors.accent }]}><Plus size={15} color={theme === 'dark' ? '#101210' : '#FFFFFF'} /><Text style={[styles.addText, { color: theme === 'dark' ? '#101210' : '#FFFFFF' }]}>Add task</Text></Pressable><View style={styles.offlineNote}><Zap size={12} color={colors.muted} /><Text style={{ color: colors.muted, fontSize: 11 }}>Saved on this device</Text></View></View>

        <View style={styles.boardHeader}><View><Text style={[styles.sectionTitle, { color: colors.text }]}>Your board</Text><Text style={[styles.boardSubtitle, { color: colors.muted }]}>{activeTasks.length} things in motion</Text></View><IconButton onPress={() => openEditor(null)} style={[styles.addCircle, { backgroundColor: colors.accent }]}><Plus size={20} color={theme === 'dark' ? '#101210' : '#FFFFFF'} /></IconButton></View>
        <View style={[styles.tabs, { backgroundColor: colors.surface2 }]}>
          {['Today', 'Upcoming', 'Done'].map(name => <Pressable key={name} onPress={() => { setTab(name); buzz(); }} style={[styles.tab, tab === name && { backgroundColor: colors.surface }]}><Text style={[styles.tabText, { color: tab === name ? colors.text : colors.muted }]}>{name}</Text><Text style={[styles.tabCount, { color: tab === name ? colors.accent : colors.muted }]}>{name === 'Today' ? todayTasks.length : name === 'Upcoming' ? upcomingTasks.length : doneTasks.length}</Text></Pressable>)}
        </View>
        <View style={[styles.searchBox, { backgroundColor: colors.surface }]}>
          <Search size={16} color={colors.muted} /><TextInput value={query} onChangeText={setQuery} placeholder="Find a task…" placeholderTextColor={colors.muted} style={[styles.searchInput, { color: colors.text }]} />
          {query ? <IconButton onPress={() => setQuery('')}><X size={15} color={colors.muted} /></IconButton> : null}
        </View>

        {visibleTasks.length ? <View style={styles.taskList}>{visibleTasks.map(task => <TaskCard key={task.id} task={task} theme={theme} colors={colors} onComplete={completeTask} onDelete={deleteTask} onMove={moveTask} onEdit={openEditor} />)}</View> : (
          <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>{tab === 'Done' ? <CheckCheck size={24} color={colors.accent} /> : tab === 'Upcoming' ? <Clock3 size={24} color={colors.accent} /> : <Inbox size={24} color={colors.accent} />}</View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{query ? 'Nothing found' : tab === 'Done' ? 'A clean slate.' : tab === 'Upcoming' ? 'Nothing on the horizon.' : 'Start with one thing.'}</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>{query ? 'Try another search term.' : tab === 'Done' ? 'Completed tasks will find their home here.' : 'Capture a task above and make today count.'}</Text>
            {!query && tab !== 'Done' ? <Pressable onPress={() => openEditor(null)} style={styles.emptyLink}><Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700' }}>Create your first task</Text><ArrowRight size={13} color={colors.accent} /></Pressable> : null}
          </View>
        )}
        <View style={styles.footer}><Text style={[styles.footerText, { color: colors.muted }]}>FOCUS ON WHAT MATTERS</Text><View style={[styles.footerLine, { backgroundColor: colors.line }]} /></View>
      </ScrollView>

      <TaskEditor visible={editor} initial={editing} colors={colors} theme={theme} onClose={() => { setEditor(false); setEditing(null); }} onSave={saveEditor} />
      <Modal visible={showSettings} transparent animationType="fade" onRequestClose={() => setShowSettings(false)}>
        <View style={styles.modalShade}><Pressable style={StyleSheet.absoluteFill} onPress={() => setShowSettings(false)} /><View style={[styles.settingsSheet, { backgroundColor: colors.surface }]}>
          <View style={styles.sheetHeader}><Text style={[styles.sheetTitle, { color: colors.text }]}>Preferences</Text><IconButton onPress={() => setShowSettings(false)}><X size={20} color={colors.muted} /></IconButton></View>
          <Text style={[styles.fieldLabel, { color: colors.muted }]}>APPEARANCE</Text>
          <View style={styles.energyChoices}><Pressable onPress={() => setTheme('light')} style={[styles.energyChoice, { backgroundColor: theme === 'light' ? colors.accentSoft : colors.input }]}><Sun size={16} color={colors.text} /><Text style={{ color: colors.text }}>Light</Text></Pressable><Pressable onPress={() => setTheme('dark')} style={[styles.energyChoice, { backgroundColor: theme === 'dark' ? colors.accentSoft : colors.input }]}><Moon size={16} color={colors.text} /><Text style={{ color: colors.text }}>Dark</Text></Pressable></View>
          <View style={[styles.settingsInfo, { backgroundColor: colors.input }]}><Zap size={17} color={colors.accent} /><View style={{ flex: 1 }}><Text style={[styles.settingsInfoTitle, { color: colors.text }]}>Private by design</Text><Text style={[styles.settingsInfoText, { color: colors.muted }]}>Your tasks stay on this device. No account, ads, subscriptions, or API keys.</Text></View></View>
          <Pressable onPress={() => Alert.alert('Clear all tasks?', 'This permanently removes all tasks stored on this device.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear tasks', style: 'destructive', onPress: () => { setTasks([]); setShowSettings(false); } }])} style={styles.clearButton}><Trash2 size={16} color={colors.danger} /><Text style={{ color: colors.danger, fontWeight: '600' }}>Clear all tasks</Text></Pressable>
          <Text style={[styles.versionText, { color: colors.muted }]}>FOCUSFLOW · VERSION 1.0.0</Text>
        </View></View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { height: 58, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: { width: 29, height: 29, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 18, fontWeight: '800', letterSpacing: -0.8 },
  headerActions: { flexDirection: 'row', gap: 6 },
  iconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  scrollContent: { paddingHorizontal: 22, paddingBottom: 44 },
  greetingBlock: { marginTop: 24, marginBottom: 23 },
  dateLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.7 },
  greeting: { fontSize: 35, fontWeight: '800', letterSpacing: -1.7, marginTop: 7 },
  subGreeting: { fontSize: 14, marginTop: 4 },
  focusCard: { borderRadius: 22, padding: 20, shadowOpacity: 0.035, shadowRadius: 20, shadowOffset: { width: 0, height: 7 }, elevation: 2 },
  focusTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  focusEyebrow: { fontSize: 10, letterSpacing: 1.4, fontWeight: '700' },
  focusNumber: { fontSize: 33, fontWeight: '800', letterSpacing: -1.4, marginTop: 8 },
  focusTotal: { fontSize: 20, fontWeight: '500' },
  focusCaption: { fontSize: 12, marginTop: 0 },
  progressRing: { width: 66, height: 66, borderWidth: 5, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  progressValue: { fontSize: 15, fontWeight: '800' },
  progressTrack: { height: 5, borderRadius: 4, overflow: 'hidden', marginTop: 19 },
  progressFill: { height: 5, borderRadius: 4 },
  captureHeader: { marginTop: 28, marginBottom: 12 },
  sectionTitle: { fontSize: 19, fontWeight: '800', letterSpacing: -0.55 },
  captureHint: { fontSize: 12, marginTop: 4 },
  captureBox: { borderRadius: 17, minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, gap: 10 },
  captureIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  captureInput: { flex: 1, fontSize: 13, minHeight: 50, paddingVertical: 8 },
  micButton: { width: 39, height: 39, borderRadius: 13 },
  listeningRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, marginLeft: 3 },
  listeningLabel: { fontSize: 11 },
  quickActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 11 },
  addTextButton: { height: 34, borderRadius: 10, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 6 },
  addText: { fontSize: 12, fontWeight: '700' },
  offlineNote: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  boardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 34, marginBottom: 15 },
  boardSubtitle: { fontSize: 12, marginTop: 4 },
  addCircle: { width: 42, height: 42, borderRadius: 15 },
  tabs: { flexDirection: 'row', borderRadius: 14, padding: 4, marginBottom: 13 },
  tab: { flex: 1, minHeight: 38, borderRadius: 11, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 12, fontWeight: '700' },
  tabCount: { fontSize: 10, fontWeight: '800' },
  searchBox: { minHeight: 43, borderRadius: 13, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 9 },
  searchInput: { flex: 1, fontSize: 12, minHeight: 42 },
  taskList: { gap: 10, marginTop: 13 },
  taskCard: { borderRadius: 17, padding: 15, shadowOpacity: 0.035, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  checkHit: { paddingTop: 2 },
  checkCircle: { width: 21, height: 21, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  taskMain: { flex: 1 },
  taskTitle: { fontSize: 14, lineHeight: 20, fontWeight: '700', letterSpacing: -0.2 },
  completedText: { textDecorationLine: 'line-through', opacity: 0.55 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  metaText: { fontSize: 10, fontWeight: '500' },
  metaDot: { width: 3, height: 3, borderRadius: 2, marginHorizontal: 1 },
  dragHandle: { width: 23, height: 26, alignItems: 'center', justifyContent: 'center', gap: 3, paddingTop: 2 },
  dragLine: { width: 13, height: 1.5, borderRadius: 2, opacity: 0.55 },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingLeft: 32 },
  energyPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  energyDot: { width: 6, height: 6, borderRadius: 3 },
  energyText: { fontSize: 10, textTransform: 'capitalize', fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: 1 },
  smallAction: { width: 28, height: 25 },
  emptyState: { borderRadius: 18, paddingHorizontal: 22, paddingVertical: 29, alignItems: 'center', marginTop: 13 },
  emptyIcon: { width: 50, height: 50, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginTop: 14 },
  emptyText: { fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 5, maxWidth: 235 },
  emptyLink: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 15 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 13, marginTop: 31 },
  footerText: { fontSize: 9, fontWeight: '800', letterSpacing: 1.5 },
  footerLine: { height: 1, flex: 1 },
  modalShade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 23, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 35 : 25 },
  sheetHandle: { width: 38, height: 4, borderRadius: 3, backgroundColor: '#A0A49D', opacity: 0.4, alignSelf: 'center', marginBottom: 15 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  sheetTitle: { fontSize: 21, fontWeight: '800', letterSpacing: -0.6 },
  fieldLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 1.3, marginBottom: 8 },
  titleInput: { minHeight: 72, borderRadius: 13, padding: 13, fontSize: 14, textAlignVertical: 'top' },
  fieldRow: { flexDirection: 'row', gap: 11, marginTop: 18 },
  compactInput: { minHeight: 44, borderRadius: 11, paddingHorizontal: 12, fontSize: 13 },
  energyChoices: { flexDirection: 'row', gap: 8 },
  energyChoice: { flex: 1, minHeight: 42, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  primaryButton: { minHeight: 50, borderRadius: 14, marginTop: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  primaryButtonText: { fontSize: 13, fontWeight: '800' },
  settingsSheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 23, paddingTop: 25, paddingBottom: 34 },
  settingsInfo: { flexDirection: 'row', gap: 12, padding: 15, borderRadius: 14, marginTop: 23, alignItems: 'flex-start' },
  settingsInfoTitle: { fontSize: 13, fontWeight: '700' },
  settingsInfoText: { fontSize: 11, lineHeight: 17, marginTop: 4 },
  clearButton: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 19 },
  versionText: { fontSize: 9, fontWeight: '700', letterSpacing: 1.2, textAlign: 'center', marginTop: 3 }
});