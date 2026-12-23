import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ChevronDown,
  Copy,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Timer,
  FileText,
} from 'lucide-react';
import { BrutalistBox, formatMs, TrackRow } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import {
  EQ_BANDS_HZ,
  EQ_PRESETS,
  getHighResThumbnail,
  LyricsDisplayMode,
  TARGET_LANGUAGES,
} from '../types/models';

type RightTab = 'LYRICS' | 'QUEUE' | 'EQ_TOOLS';

export const FullPlayerModal: React.FC = () => {
  const {
    palette,
    store,
    updateStore,
    fullPlayerOpen,
    setFullPlayerOpen,
    currentTrack,
    currentStream,
    isPlaying,
    positionMs,
    durationMs,
    playerMode,
    setPlayerMode,
    shuffle,
    toggleShuffle,
    repeatMode,
    cycleRepeat,
    togglePlayPause,
    seekTo,
    skipNext,
    skipPrev,
    isLiked,
    toggleLike,
    queue,
    playTrack,
    syncedLyrics,
    plainLyrics,
    lyricsLoading,
    lyricsMode,
    setLyricsMode,
    lyricsTargetLang,
    setLyricsTargetLang,
    translatedLines,
    loopA,
    loopB,
    setLoopA,
    setLoopB,
    sleepTimerMinutes,
    setSleepTimer,
    navigateToArtist,
    artworkTint,
    proxyVideoUrl,
  } = useYuri();

  const [rightTab, setRightTab] = useState<RightTab>('LYRICS');
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const modalVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const mv = modalVideoRef.current;
    if (!mv || playerMode !== 'VIDEO' || !fullPlayerOpen) return;
    if (Math.abs(mv.currentTime * 1000 - positionMs) > 900) {
      mv.currentTime = positionMs / 1000;
    }
    if (isPlaying && mv.paused) {
      mv.play().catch(() => {});
    } else if (!isPlaying && !mv.paused) {
      mv.pause();
    }
  }, [isPlaying, positionMs, playerMode, fullPlayerOpen]);

  // Sync active lyric line index
  const activeLyricIdx = useMemo(() => {
    if (syncedLyrics.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLyrics.length; i++) {
      if (positionMs >= syncedLyrics[i].timeMs) idx = i;
      else break;
    }
    return idx;
  }, [syncedLyrics, positionMs]);

  if (!fullPlayerOpen || !currentTrack) return null;

  const liked = isLiked(currentTrack.id);
  const fontScale =
    store.lyricsFontScale === 'COMPACT' ? 0.86 : store.lyricsFontScale === 'LARGE' ? 1.18 : 1.0;

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsg(label);
    window.setTimeout(() => setCopiedMsg(null), 1500);
  };

  return (
    <Modal visible={fullPlayerOpen} animationType="slide" transparent={false}>
      <View
        style={[
          styles.root,
          {
            backgroundColor: palette.background,
            backgroundImage: artworkTint
              ? `linear-gradient(160deg, ${artworkTint}33 0%, ${palette.background} 55%)`
              : undefined,
          } as unknown as object,
        ]}
      >
        {/* Top bar */}
        <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
          <TouchableOpacity onPress={() => setFullPlayerOpen(false)} style={styles.closeBtn}>
            <ChevronDown size={22} color={palette.ink} />
            <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginLeft: 4 }}>
              Minimize
            </Text>
          </TouchableOpacity>

          <View style={styles.modeSwitch}>
            {(['AUDIO', 'VIDEO'] as const).map((m) => {
              const active = playerMode === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => setPlayerMode(m)}
                  style={[
                    styles.modePill,
                    { backgroundColor: active ? palette.accent : palette.surfaceElevated },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? palette.onAccent : palette.ink,
                      fontSize: 11,
                      fontWeight: '800',
                    }}
                  >
                    {m === 'AUDIO' ? 'SONG' : 'VIDEO'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={{ width: 90 }} />
        </View>

        {/* Main 2-column split */}
        <View style={styles.body}>
          {/* Left column: Artwork / Video + Controls */}
          <View style={styles.leftCol}>
            {playerMode === 'VIDEO' && proxyVideoUrl ? (
              <div
                style={{
                  width: '100%',
                  maxWidth: 460,
                  aspectRatio: '16 / 9',
                  borderRadius: 12,
                  overflow: 'hidden',
                  backgroundColor: '#000',
                }}
              >
                <video
                  ref={modalVideoRef}
                  src={proxyVideoUrl}
                  autoPlay={isPlaying}
                  muted
                  playsInline
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              </div>
            ) : (
              <Image
                source={{ uri: getHighResThumbnail(currentTrack) }}
                style={styles.bigCover}
              />
            )}

            <View style={styles.trackHeader}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={{ color: palette.ink, fontSize: 22, fontWeight: '900' }}>
                  {currentTrack.title}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setFullPlayerOpen(false);
                    navigateToArtist(currentTrack.artist, currentTrack.artistBrowseId);
                  }}
                >
                  <Text style={{ color: palette.muted, fontSize: 14, marginTop: 4 }}>
                    {currentTrack.artist}
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => toggleLike(currentTrack)} style={{ padding: 8 }}>
                <Heart
                  size={22}
                  color={liked ? palette.accent : palette.muted}
                  fill={liked ? palette.accent : 'none'}
                />
              </TouchableOpacity>
            </View>

            {/* Seekbar */}
            <View style={{ width: '100%', maxWidth: 420, marginTop: 14 }}>
              <input
                type="range"
                min={0}
                max={durationMs || 1000}
                value={positionMs}
                onChange={(e) => seekTo(Number(e.target.value))}
                style={{ width: '100%', accentColor: palette.accent, cursor: 'pointer' }}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <Text style={{ color: palette.muted, fontSize: 11 }}>{formatMs(positionMs)}</Text>
                <Text style={{ color: palette.muted, fontSize: 11 }}>{formatMs(durationMs)}</Text>
              </View>
            </View>

            {/* Playback buttons */}
            <View style={styles.controls}>
              <TouchableOpacity onPress={toggleShuffle}>
                <Shuffle size={20} color={shuffle ? palette.accent : palette.muted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={skipPrev}>
                <SkipBack size={26} color={palette.ink} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={togglePlayPause}
                style={[styles.bigPlayBtn, { backgroundColor: palette.accent }]}
              >
                {isPlaying ? (
                  <Pause size={26} color={palette.onAccent} fill={palette.onAccent} />
                ) : (
                  <Play size={26} color={palette.onAccent} fill={palette.onAccent} />
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={skipNext}>
                <SkipForward size={26} color={palette.ink} />
              </TouchableOpacity>
              <TouchableOpacity onPress={cycleRepeat}>
                <Repeat size={20} color={repeatMode !== 'OFF' ? palette.accent : palette.muted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Right column: Lyrics / Queue / EQ & Tools */}
          <View style={[styles.rightCol, { borderLeftColor: palette.border }]}>
            <View style={[styles.tabBar, { borderBottomColor: palette.border }]}>
              {(
                [
                  { key: 'LYRICS', label: 'Lyrics', icon: <FileText size={14} color={rightTab === 'LYRICS' ? palette.onAccent : palette.ink} /> },
                  { key: 'QUEUE', label: `Queue (${queue.length})`, icon: <ListMusic size={14} color={rightTab === 'QUEUE' ? palette.onAccent : palette.ink} /> },
                  { key: 'EQ_TOOLS', label: 'EQ & Tools', icon: <Sliders size={14} color={rightTab === 'EQ_TOOLS' ? palette.onAccent : palette.ink} /> },
                ] as const
              ).map((t) => {
                const active = rightTab === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => setRightTab(t.key)}
                    style={[
                      styles.tabPill,
                      { backgroundColor: active ? palette.accent : palette.surfaceElevated },
                    ]}
                  >
                    {t.icon}
                    <Text
                      style={{
                        color: active ? palette.onAccent : palette.ink,
                        fontSize: 12,
                        fontWeight: '800',
                        marginLeft: 6,
                      }}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* LYRICS TAB */}
            {rightTab === 'LYRICS' && (
              <View style={{ flex: 1 }}>
                <View style={styles.lyricsToolbar}>
                  {(['ORIGINAL', 'ROMAJI', 'TRANSLATE'] as LyricsDisplayMode[]).map((m) => {
                    const active = lyricsMode === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        onPress={() => setLyricsMode(m)}
                        style={[
                          styles.smallChip,
                          {
                            backgroundColor: active ? palette.accent : palette.surface,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? palette.onAccent : palette.ink,
                            fontSize: 11,
                            fontWeight: '800',
                          }}
                        >
                          {m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                  {lyricsMode === 'TRANSLATE' && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                      {TARGET_LANGUAGES.map((lang) => {
                        const active = lyricsTargetLang === lang.code;
                        return (
                          <TouchableOpacity
                            key={lang.code}
                            onPress={() => setLyricsTargetLang(lang.code)}
                            style={[
                              styles.smallChip,
                              {
                                backgroundColor: active ? palette.accent : palette.surface,
                                borderColor: palette.border,
                              },
                            ]}
                          >
                            <Text style={{ color: active ? palette.onAccent : palette.muted, fontSize: 11 }}>
                              {lang.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}

                  {store.copyLyricsEnabled && (syncedLyrics.length > 0 || plainLyrics) && (
                    <TouchableOpacity
                      onPress={() => {
                        const all =
                          syncedLyrics.length > 0
                            ? syncedLyrics.map((l) => l.text).join('\n')
                            : plainLyrics || '';
                        copyText(all, 'Copied all lyrics');
                      }}
                      style={[styles.smallChip, { backgroundColor: palette.surface, borderColor: palette.border }]}
                    >
                      <Copy size={12} color={palette.ink} />
                    </TouchableOpacity>
                  )}
                </View>

                {copiedMsg && (
                  <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '800', paddingHorizontal: 16 }}>
                    {copiedMsg}
                  </Text>
                )}

                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18 }}>
                  {lyricsLoading ? (
                    <ActivityIndicator color={palette.accent} style={{ marginTop: 40 }} />
                  ) : syncedLyrics.length > 0 ? (
                    syncedLyrics.map((line, idx) => {
                      const active = idx === activeLyricIdx;
                      const display = translatedLines?.[idx] || line.text;
                      return (
                        <TouchableOpacity
                          key={`${line.timeMs}_${idx}`}
                          onPress={() => seekTo(line.timeMs)}
                          onLongPress={() => {
                            if (store.copyLyricsEnabled) copyText(display, 'Copied line');
                          }}
                          style={{ paddingVertical: 8 }}
                        >
                          <Text
                            style={{
                              color: active ? palette.accent : palette.muted,
                              fontSize: (active ? 20 : 16) * fontScale,
                              fontWeight: active ? '900' : '600',
                            }}
                          >
                            {display}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  ) : plainLyrics ? (
                    <Text
                      style={{
                        color: palette.ink,
                        fontSize: 15 * fontScale,
                        lineHeight: 24 * fontScale,
                      }}
                    >
                      {translatedLines ? translatedLines.join('\n') : plainLyrics}
                    </Text>
                  ) : (
                    <Text style={{ color: palette.muted, fontSize: 14, marginTop: 30, textAlign: 'center' }}>
                      No lyrics found for this track.
                    </Text>
                  )}
                </ScrollView>
              </View>
            )}

            {/* QUEUE TAB */}
            {rightTab === 'QUEUE' && (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
                {queue.map((t, idx) => (
                  <TrackRow
                    key={`${t.id}_${idx}`}
                    track={t}
                    index={idx}
                    onPress={() => playTrack(t, queue, idx)}
                  />
                ))}
              </ScrollView>
            )}

            {/* EQ & TOOLS TAB */}
            {rightTab === 'EQ_TOOLS' && (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18, gap: 16 }}>
                <BrutalistBox style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '800' }}>
                      5-Band Parametric Equalizer
                    </Text>
                    <TouchableOpacity
                      onPress={() => updateStore((p) => ({ ...p, eqEnabled: !p.eqEnabled }))}
                      style={[
                        styles.smallChip,
                        { backgroundColor: store.eqEnabled ? palette.accent : palette.surfaceElevated, borderColor: palette.border },
                      ]}
                    >
                      <Text style={{ color: store.eqEnabled ? palette.onAccent : palette.ink, fontSize: 11, fontWeight: '800' }}>
                        {store.eqEnabled ? 'ENABLED' : 'BYPASSED'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
                    {EQ_PRESETS.map((preset) => (
                      <TouchableOpacity
                        key={preset.id}
                        onPress={() =>
                          updateStore((p) => ({
                            ...p,
                            eqEnabled: true,
                            eqGainsDb: [...preset.gainsDb] as [number, number, number, number, number],
                          }))
                        }
                        style={[styles.smallChip, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
                      >
                        <Text style={{ color: palette.ink, fontSize: 11, fontWeight: '700' }}>{preset.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {EQ_BANDS_HZ.map((hz, idx) => {
                    const gain = store.eqGainsDb[idx] ?? 0;
                    return (
                      <View key={hz} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                        <Text style={{ color: palette.muted, fontSize: 11, width: 56 }}>
                          {hz >= 1000 ? `${hz / 1000}kHz` : `${hz}Hz`}
                        </Text>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={gain}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            updateStore((p) => {
                              const next = [...p.eqGainsDb] as [number, number, number, number, number];
                              next[idx] = val;
                              return { ...p, eqEnabled: true, eqGainsDb: next };
                            });
                          }}
                          style={{ flex: 1, accentColor: palette.accent }}
                        />
                        <Text style={{ color: palette.ink, fontSize: 11, width: 48, textAlign: 'right' }}>
                          {gain > 0 ? `+${gain}` : gain} dB
                        </Text>
                      </View>
                    );
                  })}
                </BrutalistBox>

                {/* Speed / Nightcore / Slowed */}
                <BrutalistBox style={{ padding: 14 }}>
                  <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '800', marginBottom: 10 }}>
                    Speed / Nightcore / Slowed ({store.playbackSpeed.toFixed(2)}x)
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    {[
                      { label: 'Slowed (0.85x)', speed: 0.85 },
                      { label: 'Normal (1.0x)', speed: 1.0 },
                      { label: 'Nightcore (1.22x)', speed: 1.22 },
                    ].map((sp) => (
                      <TouchableOpacity
                        key={sp.label}
                        onPress={() => updateStore((p) => ({ ...p, playbackSpeed: sp.speed }))}
                        style={[
                          styles.smallChip,
                          {
                            backgroundColor:
                              Math.abs(store.playbackSpeed - sp.speed) < 0.01
                                ? palette.accent
                                : palette.surfaceElevated,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color:
                              Math.abs(store.playbackSpeed - sp.speed) < 0.01
                                ? palette.onAccent
                                : palette.ink,
                            fontSize: 11,
                            fontWeight: '700',
                          }}
                        >
                          {sp.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </BrutalistBox>

                {/* A-B Loop & Sleep Timer */}
                <BrutalistBox style={{ padding: 14, gap: 10 }}>
                  <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '800' }}>
                    A-B Loop & Sleep Timer
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    <TouchableOpacity
                      onPress={() => setLoopA(positionMs)}
                      style={[styles.smallChip, { backgroundColor: loopA !== null ? palette.accent : palette.surfaceElevated, borderColor: palette.border }]}
                    >
                      <Text style={{ color: loopA !== null ? palette.onAccent : palette.ink, fontSize: 11, fontWeight: '700' }}>
                        {loopA !== null ? `A: ${formatMs(loopA)}` : 'Set A'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setLoopB(positionMs)}
                      style={[styles.smallChip, { backgroundColor: loopB !== null ? palette.accent : palette.surfaceElevated, borderColor: palette.border }]}
                    >
                      <Text style={{ color: loopB !== null ? palette.onAccent : palette.ink, fontSize: 11, fontWeight: '700' }}>
                        {loopB !== null ? `B: ${formatMs(loopB)}` : 'Set B'}
                      </Text>
                    </TouchableOpacity>
                    {(loopA !== null || loopB !== null) && (
                      <TouchableOpacity
                        onPress={() => {
                          setLoopA(null);
                          setLoopB(null);
                        }}
                        style={[styles.smallChip, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
                      >
                        <Text style={{ color: palette.alertRed, fontSize: 11, fontWeight: '700' }}>Clear Loop</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <Timer size={15} color={palette.muted} />
                    {[15, 30, 60].map((m) => (
                      <TouchableOpacity
                        key={m}
                        onPress={() => setSleepTimer(sleepTimerMinutes === m ? null : m)}
                        style={[
                          styles.smallChip,
                          {
                            backgroundColor: sleepTimerMinutes === m ? palette.accent : palette.surfaceElevated,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <Text style={{ color: sleepTimerMinutes === m ? palette.onAccent : palette.ink, fontSize: 11, fontWeight: '700' }}>
                          {m}m
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </BrutalistBox>
              </ScrollView>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    height: 54,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modeSwitch: {
    flexDirection: 'row',
    gap: 6,
  },
  modePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
  },
  leftCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  bigCover: {
    width: 320,
    height: 320,
    borderRadius: 16,
  },
  trackHeader: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginTop: 18,
  },
  bigPlayBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightCol: {
    flex: 1.1,
    borderLeftWidth: 1,
  },
  tabBar: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    borderBottomWidth: 1,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  lyricsToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    flexWrap: 'wrap',
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
});
