import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Copy, Music } from 'lucide-react';
import { useYuri } from '../context/YuriContext';
import { LyricsDisplayMode, TARGET_LANGUAGES } from '../types/models';

export const LyricsScreen: React.FC = () => {
  const {
    palette,
    store,
    currentTrack,
    positionMs,
    seekTo,
    syncedLyrics,
    plainLyrics,
    lyricsLoading,
    lyricsMode,
    setLyricsMode,
    lyricsTargetLang,
    setLyricsTargetLang,
    translatedLines,
    artworkTint,
  } = useYuri();

  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const activeLineRef = useRef<HTMLDivElement>(null);

  const activeLyricIdx = useMemo(() => {
    if (syncedLyrics.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLyrics.length; i++) {
      if (positionMs >= syncedLyrics[i].timeMs) idx = i;
      else break;
    }
    return idx;
  }, [syncedLyrics, positionMs]);

  useEffect(() => {
    if (activeLyricIdx >= 0 && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIdx]);

  const fontScale =
    store.lyricsFontScale === 'COMPACT' ? 0.86 : store.lyricsFontScale === 'LARGE' ? 1.18 : 1.0;

  if (!currentTrack) {
    return (
      <View style={[styles.empty, { backgroundColor: palette.surfaceContainerLow }]}>
        <Music size={40} color={palette.muted} />
        <Text style={{ color: palette.ink, fontSize: 18, fontWeight: '800', marginTop: 14 }}>
          No track playing
        </Text>
        <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>
          Play a song to view synced lyrics here.
        </Text>
      </View>
    );
  }

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsg(label);
    window.setTimeout(() => setCopiedMsg(null), 1500);
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: artworkTint || palette.surfaceContainerLow,
          backgroundImage: artworkTint
            ? `linear-gradient(180deg, ${artworkTint} 0%, ${palette.surfaceContainerLow} 100%)`
            : undefined,
        } as unknown as object,
      ]}
    >
      {/* Top Lyrics Controls */}
      <View style={styles.toolbar}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '900' }}>
            {currentTrack.title}
          </Text>
          <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>
            {currentTrack.artist}
          </Text>
        </View>

        <View style={styles.modeRow}>
          {(['ORIGINAL', 'ROMAJI', 'TRANSLATE'] as LyricsDisplayMode[]).map((m) => {
            const active = lyricsMode === m;
            return (
              <TouchableOpacity
                key={m}
                onPress={() => setLyricsMode(m)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? '#FFFFFF' : 'rgba(0,0,0,0.35)',
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#000000' : '#FFFFFF',
                    fontSize: 11,
                    fontWeight: '800',
                  }}
                >
                  {m}
                </Text>
              </TouchableOpacity>
            );
          })}

          {(syncedLyrics.length > 0 || plainLyrics) && (
            <TouchableOpacity
              onPress={() => {
                const all =
                  syncedLyrics.length > 0
                    ? syncedLyrics.map((l) => l.text).join('\n')
                    : plainLyrics || '';
                copyText(all, 'Copied lyrics');
              }}
              style={[styles.pill, { backgroundColor: 'rgba(0,0,0,0.35)' }]}
            >
              <Copy size={13} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {lyricsMode === 'TRANSLATE' && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ maxHeight: 42, paddingHorizontal: 28 }}
          contentContainerStyle={{ gap: 6, alignItems: 'center' }}
        >
          {TARGET_LANGUAGES.map((lang) => {
            const active = lyricsTargetLang === lang.code;
            return (
              <TouchableOpacity
                key={lang.code}
                onPress={() => setLyricsTargetLang(lang.code)}
                style={[
                  styles.pill,
                  { backgroundColor: active ? palette.primary : 'rgba(0,0,0,0.35)' },
                ]}
              >
                <Text
                  style={{
                    color: active ? palette.onPrimary : '#FFFFFF',
                    fontSize: 11,
                    fontWeight: '700',
                  }}
                >
                  {lang.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {copiedMsg && (
        <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '800', paddingHorizontal: 28, marginTop: 6 }}>
          {copiedMsg}
        </Text>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.lyricsScroll}
        showsVerticalScrollIndicator={false}
      >
        {lyricsLoading ? (
          <ActivityIndicator size="large" color="#FFFFFF" style={{ marginTop: 60 }} />
        ) : syncedLyrics.length > 0 ? (
          syncedLyrics.map((line, idx) => {
            const active = idx === activeLyricIdx;
            const past = idx < activeLyricIdx;
            const display = translatedLines?.[idx] || line.text;
            return (
              <div
                key={`${line.timeMs}_${idx}`}
                ref={active ? activeLineRef : undefined}
              >
                <TouchableOpacity
                  onPress={() => seekTo(line.timeMs)}
                  onLongPress={() => copyText(display, 'Copied line')}
                  activeOpacity={0.75}
                  style={{ paddingVertical: 10 }}
                >
                  <Text
                    style={{
                      color: active
                        ? '#FFFFFF'
                        : past
                        ? 'rgba(255,255,255,0.55)'
                        : 'rgba(255,255,255,0.42)',
                      fontSize: (active ? 28 : 23) * fontScale,
                      fontWeight: '900',
                      lineHeight: (active ? 36 : 30) * fontScale,
                    }}
                  >
                    {display}
                  </Text>
                </TouchableOpacity>
              </div>
            );
          })
        ) : plainLyrics ? (
          <Text
            style={{
              color: '#FFFFFF',
              fontSize: 20 * fontScale,
              fontWeight: '700',
              lineHeight: 32 * fontScale,
            }}
          >
            {translatedLines ? translatedLines.join('\n') : plainLyrics}
          </Text>
        ) : (
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 18, fontWeight: '700', marginTop: 40 }}>
            Looks like we don't have the lyrics for this song yet.
          </Text>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 20,
    paddingBottom: 12,
    gap: 12,
    flexWrap: 'wrap',
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  lyricsScroll: {
    paddingHorizontal: 42,
    paddingTop: 20,
    paddingBottom: 80,
    maxWidth: 860,
  },
});
