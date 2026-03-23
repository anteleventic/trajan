import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Constants ────────────────────────────────────────────────────────────────

const { width: SW } = Dimensions.get('window');

const PILLARS = [
  { key: 'doomscroll', name: 'Doomscroll', emoji: '😈' },
  { key: 'steps',      name: 'Steps',      emoji: '👟' },
  { key: 'reading',    name: 'Reading',    emoji: '📖' },
  { key: 'sleep',      name: 'Sleep',      emoji: '🌙' },
];

const WHY_TEXT =
  "You said: 'I want to stop wasting my mornings. My family is my why.'";

const C = {
  bg:        '#0a0a0a',
  surface:   '#1a1a1a',
  surface2:  '#252525',
  text:      '#ffffff',
  muted:     '#888888',
  border:    '#2a2a2a',
  green:     '#1D9E75',
  red:       '#E24B4A',
  purple:    '#7C3AED',
  cellEmpty: '#1e1e1e',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toDateKey(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// AsyncStorage key: "YYYY-MM-DD-pillarkey"
function sKey(dateKey, pillarKey) {
  return `${dateKey}-${pillarKey}`;
}

function formatDate(d) {
  return d.toLocaleDateString(undefined, {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
  });
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function coerce(v) {
  return v === 'pass' || v === 'fail' ? v : 'none';
}

// ─── App (root — owns all data state) ────────────────────────────────────────

export default function App() {
  const today    = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);
  const year     = today.getFullYear();
  const month    = today.getMonth();

  // Flat map: { "YYYY-MM-DD-pillar": "pass" | "fail" | "none" }
  const [data, setData]           = useState({});
  const [screen, setScreen]       = useState('home');
  const [activePillarKey, setActivePillarKey] = useState(null);

  // Load every pillar-day for the current month
  const loadAll = useCallback(async () => {
    const dim  = daysInMonth(year, month);
    const keys = [];
    for (let d = 1; d <= dim; d++) {
      const dk = toDateKey(new Date(year, month, d));
      for (const p of PILLARS) keys.push(sKey(dk, p.key));
    }
    try {
      const pairs = await AsyncStorage.multiGet(keys);
      const next  = {};
      for (const [k, v] of pairs) next[k] = coerce(v);
      setData(next);
    } catch {}
  }, [year, month]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const setStatus = useCallback(async (pillarKey, status) => {
    const k = sKey(todayKey, pillarKey);
    try {
      if (status === 'none') await AsyncStorage.removeItem(k);
      else await AsyncStorage.setItem(k, status);
      setData(prev => ({ ...prev, [k]: status }));
    } catch {}
  }, [todayKey]);

  const goDetail = useCallback((pk) => {
    setActivePillarKey(pk);
    setScreen('detail');
  }, []);

  const goHome = useCallback(() => {
    setScreen('home');
    setActivePillarKey(null);
  }, []);

  const activePillar = useMemo(
    () => PILLARS.find(p => p.key === activePillarKey) ?? null,
    [activePillarKey],
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      {screen === 'home' || !activePillar ? (
        <HomeScreen
          today={today}
          todayKey={todayKey}
          year={year}
          month={month}
          data={data}
          onNavigate={goDetail}
        />
      ) : (
        <DetailScreen
          pillar={activePillar}
          today={today}
          todayKey={todayKey}
          year={year}
          month={month}
          data={data}
          onSetStatus={setStatus}
          onBack={goHome}
        />
      )}
    </View>
  );
}

// ─── HomeScreen ───────────────────────────────────────────────────────────────

function HomeScreen({ today, todayKey, year, month, data, onNavigate }) {
  // Total stats across ALL pillar-days this month
  const stats = useMemo(() => {
    let pass = 0, fail = 0;
    for (const v of Object.values(data)) {
      if (v === 'pass') pass++;
      else if (v === 'fail') fail++;
    }
    return { pass, fail, total: pass + fail };
  }, [data]);

  // Consecutive pass days ending today, per pillar
  const streaks = useMemo(() => {
    const result = {};
    for (const p of PILLARS) {
      let streak = 0;
      const d = new Date(today);
      while (true) {
        if (data[sKey(toDateKey(d), p.key)] === 'pass') {
          streak++;
          d.setDate(d.getDate() - 1);
        } else break;
      }
      result[p.key] = streak;
    }
    return result;
  }, [data, today]);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={S.homeScroll}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={S.homeHeader}>
        <Text style={[S.appTitle, { color: C.text }]}>Trajan</Text>
        <Text style={[S.subDate, { color: C.muted }]}>{formatDate(today)}</Text>
      </View>

      {/* Stats card */}
      <View style={[S.statsCard, { backgroundColor: C.surface, borderColor: C.border }]}>
        <Text style={[S.statsCardLabel, { color: C.muted }]}>THIS MONTH</Text>
        <Text style={[S.statsTotal, { color: C.text }]}>
          {'\u20AC'}{stats.total}
        </Text>
        <View style={S.statsSplit}>
          <Text style={[S.statsSplitItem, { color: C.green }]}>
            {'\u20AC'}{stats.pass}{' \u2192 charity'}
          </Text>
          <Text style={[S.statsSplitItem, { color: C.purple }]}>
            {'\u20AC'}{stats.fail}{' \u2192 Lewi'}
          </Text>
        </View>
      </View>

      {/* Pillar cards */}
      <Text style={[S.sectionLabel, { color: C.muted }]}>TODAY'S PILLARS</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={S.pillarScroll}
      >
        {PILLARS.map(p => {
          const status  = data[sKey(todayKey, p.key)] ?? 'none';
          const dotColor =
            status === 'pass' ? C.green : status === 'fail' ? C.red : C.muted;
          return (
            <Pressable
              key={p.key}
              style={({ pressed }) => [
                S.pillarCard,
                {
                  backgroundColor: C.surface,
                  borderColor: C.border,
                  width: SW * 0.58,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
              onPress={() => onNavigate(p.key)}
            >
              <Text style={S.pillarEmoji}>{p.emoji}</Text>
              <Text style={[S.pillarName, { color: C.text }]}>{p.name}</Text>
              <View style={[S.statusDot, { backgroundColor: dotColor }]} />
              <Text style={[S.streakLabel, { color: C.muted }]}>
                {streaks[p.key] > 0
                  ? `${streaks[p.key]} day streak`
                  : 'No streak yet'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ height: 52 }} />
    </ScrollView>
  );
}

// ─── DetailScreen ─────────────────────────────────────────────────────────────

function DetailScreen({ pillar, today, todayKey, year, month, data, onSetStatus, onBack }) {
  const [showWhy, setShowWhy] = useState(false);

  const currentStatus = data[sKey(todayKey, pillar.key)] ?? 'none';

  // Animated button backgrounds: 0 = neutral, 1 = active color
  const passAnim = useRef(new Animated.Value(currentStatus === 'pass' ? 1 : 0)).current;
  const failAnim = useRef(new Animated.Value(currentStatus === 'fail' ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(passAnim, {
      toValue: currentStatus === 'pass' ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
    Animated.timing(failAnim, {
      toValue: currentStatus === 'fail' ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [currentStatus, passAnim, failAnim]);

  const passBg      = passAnim.interpolate({ inputRange: [0, 1], outputRange: [C.surface, C.green] });
  const failBg      = failAnim.interpolate({ inputRange: [0, 1], outputRange: [C.surface, C.red]   });
  const passBorder  = passAnim.interpolate({ inputRange: [0, 1], outputRange: [C.border, C.green]  });
  const failBorder  = failAnim.interpolate({ inputRange: [0, 1], outputRange: [C.border, C.red]    });
  const passTextCol = passAnim.interpolate({ inputRange: [0, 1], outputRange: [C.muted,  C.text]   });
  const failTextCol = failAnim.interpolate({ inputRange: [0, 1], outputRange: [C.muted,  C.text]   });

  const handlePass = useCallback(() => {
    onSetStatus(pillar.key, currentStatus === 'pass' ? 'none' : 'pass');
  }, [currentStatus, onSetStatus, pillar.key]);

  const handleFail = useCallback(() => {
    if (currentStatus === 'fail') {
      // Tap active fail → reset to unlogged
      onSetStatus(pillar.key, 'none');
    } else {
      setShowWhy(true);
    }
  }, [currentStatus, onSetStatus, pillar.key]);

  const confirmFail = useCallback(() => {
    setShowWhy(false);
    onSetStatus(pillar.key, 'fail');
  }, [onSetStatus, pillar.key]);

  // Calendar cells for current month
  const calCells = useMemo(() => {
    const monthStart = new Date(year, month, 1);
    const dim        = daysInMonth(year, month);
    const offset     = (monthStart.getDay() + 6) % 7;
    const cellCount  = Math.ceil((offset + dim) / 7) * 7;
    return Array.from({ length: cellCount }, (_, i) => {
      const dayNum = i - offset + 1;
      if (dayNum < 1 || dayNum > dim) return null;
      const dk = toDateKey(new Date(year, month, dayNum));
      return {
        dayNumber: dayNum,
        dateKey:   dk,
        isToday:   dk === todayKey,
        status:    data[sKey(dk, pillar.key)] ?? 'none',
      };
    });
  }, [year, month, todayKey, data, pillar.key]);

  // Stats row — only count days 1 → today
  const pillarStats = useMemo(() => {
    const todayNum = today.getDate();
    let pass = 0, fail = 0, none = 0;
    for (let d = 1; d <= todayNum; d++) {
      const s = data[sKey(toDateKey(new Date(year, month, d)), pillar.key)] ?? 'none';
      if      (s === 'pass') pass++;
      else if (s === 'fail') fail++;
      else                   none++;
    }
    return { pass, fail, none };
  }, [data, pillar.key, year, month, today]);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={S.detailScroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={S.detailHeader}>
          <Pressable onPress={onBack} hitSlop={16} style={S.backBtn}>
            <Text style={[S.backArrow, { color: C.text }]}>{'←'}</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[S.detailTitle, { color: C.text }]}>
              {pillar.emoji}{'  '}{pillar.name}
            </Text>
            <Text style={[S.subDate, { color: C.muted }]}>{formatDate(today)}</Text>
          </View>
        </View>

        {/* Pass / Fail buttons */}
        <View style={S.actionRow}>
          <Animated.View
            style={[S.actionBtn, { backgroundColor: passBg, borderColor: passBorder }]}
          >
            <Pressable style={S.actionBtnInner} onPress={handlePass}>
              <Animated.Text style={[S.actionBtnText, { color: passTextCol }]}>
                Pass ✓
              </Animated.Text>
            </Pressable>
          </Animated.View>

          <Animated.View
            style={[S.actionBtn, { backgroundColor: failBg, borderColor: failBorder }]}
          >
            <Pressable style={S.actionBtnInner} onPress={handleFail}>
              <Animated.Text style={[S.actionBtnText, { color: failTextCol }]}>
                Fail ✗
              </Animated.Text>
            </Pressable>
          </Animated.View>
        </View>

        {/* Monthly calendar */}
        <View style={[S.calendarWrap, { backgroundColor: C.surface, borderColor: C.border }]}>
          <Text style={[S.calMonthLabel, { color: C.muted }]}>
            {new Date(year, month, 1).toLocaleDateString(undefined, {
              month: 'long', year: 'numeric',
            })}
          </Text>

          <View style={S.weekHeaderRow}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(l => (
              <Text key={l} style={[S.weekHeaderCell, { color: C.muted }]}>{l}</Text>
            ))}
          </View>

          <View style={S.calendarGrid}>
            {calCells.map((cell, idx) => {
              if (!cell) {
                return <View key={`e-${idx}`} style={{ flex: 1, aspectRatio: 1 }} />;
              }
              const bg =
                cell.status === 'pass' ? C.green :
                cell.status === 'fail' ? C.red   : C.cellEmpty;
              const numColor = cell.status === 'none' ? C.muted : '#fff';
              return (
                <View key={cell.dateKey} style={{ flex: 1, aspectRatio: 1, padding: 3 }}>
                  <View style={[
                    S.dayCell,
                    { backgroundColor: bg },
                    cell.isToday && { borderColor: C.text, borderWidth: 2 },
                  ]}>
                    <Text style={[S.dayCellText, { color: numColor }]}>
                      {cell.dayNumber}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Stats row */}
        <View style={[S.statsRow, { backgroundColor: C.surface, borderColor: C.border }]}>
          <View style={S.statsRowItem}>
            <Text style={[S.statsRowNum, { color: C.green }]}>{pillarStats.pass}</Text>
            <Text style={[S.statsRowLabel, { color: C.muted }]}>days clean</Text>
          </View>
          <View style={[S.statsRowDivider, { backgroundColor: C.border }]} />
          <View style={S.statsRowItem}>
            <Text style={[S.statsRowNum, { color: C.red }]}>{pillarStats.fail}</Text>
            <Text style={[S.statsRowLabel, { color: C.muted }]}>days failed</Text>
          </View>
          <View style={[S.statsRowDivider, { backgroundColor: C.border }]} />
          <View style={S.statsRowItem}>
            <Text style={[S.statsRowNum, { color: C.muted }]}>{pillarStats.none}</Text>
            <Text style={[S.statsRowLabel, { color: C.muted }]}>not logged</Text>
          </View>
        </View>

        <View style={{ height: 52 }} />
      </ScrollView>

      {/* WHY vault modal — shown before confirming fail */}
      <Modal
        visible={showWhy}
        transparent
        animationType="fade"
        onRequestClose={() => setShowWhy(false)}
      >
        <View style={S.modalOverlay}>
          <View style={[S.modalCard, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Text style={[S.modalTitle, { color: C.text }]}>Your Why</Text>
            <Text style={[S.modalBody, { color: C.muted }]}>{WHY_TEXT}</Text>
            <View style={S.modalBtns}>
              <Pressable
                style={[S.modalBtn, { backgroundColor: C.surface2, borderColor: C.border }]}
                onPress={() => setShowWhy(false)}
              >
                <Text style={[S.modalBtnText, { color: C.text }]}>Go back</Text>
              </Pressable>
              <Pressable
                style={[S.modalBtn, { backgroundColor: C.red, borderColor: C.red }]}
                onPress={confirmFail}
              >
                <Text style={[S.modalBtnText, { color: C.text }]}>Log fail anyway</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  // ── Home ──
  homeScroll:      { padding: 16, paddingTop: 62 },
  homeHeader:      { marginBottom: 24, gap: 5 },
  appTitle:        { fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  subDate:         { fontSize: 13 },

  statsCard:       { borderWidth: 1, borderRadius: 20, padding: 22, marginBottom: 28, gap: 8 },
  statsCardLabel:  { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  statsTotal:      { fontSize: 52, fontWeight: '800', letterSpacing: -2 },
  statsSplit:      { flexDirection: 'row', gap: 18, flexWrap: 'wrap' },
  statsSplitItem:  { fontSize: 14, fontWeight: '700' },

  sectionLabel:    { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 14 },
  pillarScroll:    { gap: 12, paddingRight: 16 },
  pillarCard:      { borderWidth: 1, borderRadius: 20, padding: 20, gap: 10 },
  pillarEmoji:     { fontSize: 34 },
  pillarName:      { fontSize: 17, fontWeight: '800' },
  statusDot:       { width: 10, height: 10, borderRadius: 10 },
  streakLabel:     { fontSize: 12, fontWeight: '600' },

  // ── Detail ──
  detailScroll:    { padding: 16, paddingTop: 62 },
  detailHeader:    { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 28 },
  backBtn:         { padding: 4 },
  backArrow:       { fontSize: 26 },
  detailTitle:     { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },

  actionRow:       { gap: 12, marginBottom: 28 },
  actionBtn:       { borderWidth: 1.5, borderRadius: 18, overflow: 'hidden' },
  actionBtnInner:  { paddingVertical: 24, alignItems: 'center', justifyContent: 'center' },
  actionBtnText:   { fontSize: 22, fontWeight: '800' },

  calendarWrap:    { borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 14 },
  calMonthLabel:   { fontSize: 13, fontWeight: '700', marginBottom: 14 },
  weekHeaderRow:   { flexDirection: 'row', marginBottom: 4 },
  weekHeaderCell:  {
    flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '700', paddingVertical: 3,
  },
  calendarGrid:    { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    flex: 1, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', paddingVertical: 8,
  },
  dayCellText:     { fontSize: 12, fontWeight: '700' },

  statsRow: {
    borderWidth: 1, borderRadius: 20, padding: 20,
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
  },
  statsRowItem:    { alignItems: 'center', gap: 4 },
  statsRowNum:     { fontSize: 28, fontWeight: '800' },
  statsRowLabel:   { fontSize: 11, fontWeight: '600' },
  statsRowDivider: { width: 1, height: 40 },

  // ── Modal ──
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  modalCard:    { width: '100%', borderWidth: 1, borderRadius: 22, padding: 26, gap: 16 },
  modalTitle:   { fontSize: 20, fontWeight: '800' },
  modalBody:    { fontSize: 15, lineHeight: 23 },
  modalBtns:    { flexDirection: 'row', gap: 12, marginTop: 4 },
  modalBtn: {
    flex: 1, borderWidth: 1, borderRadius: 14,
    paddingVertical: 15, alignItems: 'center',
  },
  modalBtnText: { fontSize: 14, fontWeight: '800' },
});
