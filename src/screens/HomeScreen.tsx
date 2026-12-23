import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { tauriApi } from '../api/tauriBridge';
import { BrutalistBox, BrutalistSticker, TrackRow } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import { getHighResThumbnail, HomeShelf, MOOD_PRESETS, YuriTrack } from '../types/models';

export const HomeScreen: React.FC = () => {
  const {
    palette,
    store,
    updateStore,
    playTrack,
    addToQueue,
    navigateToArtist,
    navigateToPlaylist,
  } = useYuri();

  const [shelves, setShelves] = useState<HomeShelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [moodTracks, setMoodTracks] = useState<YuriTrack[]>([]);
  const [moodLoading, setMoodLoading] = useState(false);

  const loadHome = useCallback(async () => {
    setLoading(true);
    try {
      const res = await tauriApi.fetchHome(store.selectedArtists, store.selectedGenres);
      setShelves(res);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [store.selectedArtists, store.selectedGenres]);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  const handleMood = async (label: string, query: string) => {
    if (selectedMood === label) {
      setSelectedMood(null);
      setMoodTracks([]);
      return;
    }
    setSelectedMood(label);
    setMoodLoading(true);
    try {
      const res = await tauriApi.searchMusic(query, 'SONGS');
      setMoodTracks(res.tracks);
    } finally {
      setMoodLoading(false);
    }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const todayEpochDay = Math.floor(Date.now() / 86_400_000);
  const showDailyMix = store.dailyMixDismissedDay !== todayEpochDay && shelves.length > 0;
  const dailyMixTrack = shelves[0]?.items?.[0];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.container}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={{ color: palette.ink, fontSize: 28, fontWeight: '900', letterSpacing: -0.6 }}>
            {greeting}
          </Text>
          <Text style={{ color: palette.muted, fontSize: 13, marginTop: 2 }}>
            Ad-free YouTube Music streaming • Manga ink edition
          </Text>
        </View>
        <TouchableOpacity
          onPress={loadHome}
          style={[styles.refreshBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
        >
          <RefreshCw size={15} color={palette.ink} />
          <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '700', marginLeft: 6 }}>
            Refresh
          </Text>
        </TouchableOpacity>
      </View>

      {/* Mood chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 20 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {MOOD_PRESETS.map((m) => {
          const active = selectedMood === m.label;
          return (
            <TouchableOpacity
              key={m.label}
              onPress={() => handleMood(m.label, m.query)}
              style={[
                styles.moodChip,
                {
                  backgroundColor: active ? palette.accent : palette.surface,
                  borderColor: active ? palette.accent : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? palette.onAccent : palette.ink,
                  fontSize: 13,
                  fontWeight: '700',
                }}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Daily Mix Hero Card */}
      {showDailyMix && dailyMixTrack && !selectedMood && (
        <BrutalistBox elevated style={styles.dailyMixCard}>
          <Image
            source={{ uri: getHighResThumbnail(dailyMixTrack) }}
            style={styles.dailyMixCover}
          />
          <View style={{ flex: 1, marginLeft: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <BrutalistSticker label="DAILY MIX" />
              <TouchableOpacity
                onPress={() => updateStore((p) => ({ ...p, dailyMixDismissedDay: todayEpochDay }))}
              >
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: palette.ink, fontSize: 20, fontWeight: '900', marginTop: 8 }}>
              {shelves[0].title}
            </Text>
            <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>
              Featuring {dailyMixTrack.artist} and {shelves[0].items.length} curated tracks
            </Text>
            <TouchableOpacity
              onPress={() => playTrack(dailyMixTrack, shelves[0].items, 0)}
              style={[styles.playHeroBtn, { backgroundColor: palette.accent }]}
            >
              <Sparkles size={15} color={palette.onAccent} />
              <Text style={{ color: palette.onAccent, fontSize: 13, fontWeight: '800', marginLeft: 6 }}>
                Play Daily Mix
              </Text>
            </TouchableOpacity>
          </View>
        </BrutalistBox>
      )}

      {/* Mood results */}
      {selectedMood && (
        <View style={{ marginBottom: 24 }}>
          <Text style={{ color: palette.ink, fontSize: 18, fontWeight: '800', marginBottom: 12 }}>
            {selectedMood} Mix
          </Text>
          {moodLoading ? (
            <ActivityIndicator color={palette.accent} style={{ marginVertical: 20 }} />
          ) : (
            moodTracks.map((t, idx) => (
              <TrackRow
                key={`${t.id}_${idx}`}
                track={t}
                index={idx}
                onPress={() => playTrack(t, moodTracks, idx)}
                onArtistPress={() => navigateToArtist(t.artist, t.artistBrowseId)}
                onAddToQueue={() => addToQueue(t)}
              />
            ))
          )}
        </View>
      )}

      {/* Home Shelves */}
      {loading ? (
        <View style={{ paddingVertical: 60, alignItems: 'center' }}>
          <ActivityIndicator size="large" color={palette.accent} />
          <Text style={{ color: palette.muted, marginTop: 12, fontSize: 13 }}>
            Loading YouTube Music feed...
          </Text>
        </View>
      ) : (
        !selectedMood &&
        shelves.map((shelf, sIdx) => (
          <View key={`${shelf.title}_${sIdx}`} style={{ marginBottom: 28 }}>
            <View style={styles.shelfHeader}>
              <Text style={{ color: palette.ink, fontSize: 19, fontWeight: '900' }}>
                {shelf.title}
              </Text>
              <BrutalistSticker label={shelf.badge || 'YTM'} />
            </View>

            {shelf.items.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 14 }}
              >
                {shelf.items.map((track, idx) => (
                  <TouchableOpacity
                    key={`${track.id}_${idx}`}
                    onPress={() => playTrack(track, shelf.items, idx)}
                    activeOpacity={0.8}
                    style={[
                      styles.cardItem,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Image
                      source={{ uri: getHighResThumbnail(track) }}
                      style={styles.cardThumb}
                    />
                    <Text
                      numberOfLines={1}
                      style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginTop: 8 }}
                    >
                      {track.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}
                    >
                      {track.artist}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {shelf.playlists.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 14 }}
                style={{ marginTop: shelf.items.length > 0 ? 12 : 0 }}
              >
                {shelf.playlists.map((pl, idx) => (
                  <TouchableOpacity
                    key={`${pl.id}_${idx}`}
                    onPress={() => navigateToPlaylist(pl)}
                    activeOpacity={0.8}
                    style={[
                      styles.cardItem,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Image source={{ uri: pl.thumbnailUrl }} style={styles.cardThumb} />
                    <Text
                      numberOfLines={1}
                      style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginTop: 8 }}
                    >
                      {pl.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}
                    >
                      {pl.subtitle || 'Playlist'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {shelf.artists.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 14 }}
                style={{ marginTop: 12 }}
              >
                {shelf.artists.map((ar, idx) => (
                  <TouchableOpacity
                    key={`${ar.id}_${idx}`}
                    onPress={() => navigateToArtist(ar.name, ar.browseId)}
                    activeOpacity={0.8}
                    style={[
                      styles.cardItem,
                      { backgroundColor: palette.surface, borderColor: palette.border, alignItems: 'center' },
                    ]}
                  >
                    <Image
                      source={{ uri: ar.thumbnailUrl }}
                      style={[styles.cardThumb, { borderRadius: 75 }]}
                    />
                    <Text
                      numberOfLines={1}
                      style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginTop: 8 }}
                    >
                      {ar.name}
                    </Text>
                    <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
                      Artist
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  moodChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  dailyMixCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 24,
  },
  dailyMixCover: {
    width: 110,
    height: 110,
    borderRadius: 8,
  },
  playHeroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 12,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  cardItem: {
    width: 168,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  cardThumb: {
    width: 146,
    height: 146,
    borderRadius: 8,
  },
});
