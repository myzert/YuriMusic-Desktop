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
import { Play, RefreshCw, Sparkles, X } from 'lucide-react';
import { tauriApi } from '../api/tauriBridge';
import {
  BrutalistBox,
  BrutalistSticker,
  LikedSongsArt,
  NowPlayingOverlay,
  TrackRow,
} from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import { getHighResThumbnail, HomeShelf, MOOD_PRESETS, YuriTrack } from '../types/models';

export const HomeScreen: React.FC = () => {
  const {
    palette,
    store,
    updateStore,
    currentTrack,
    isPlaying,
    playTrack,
    addToQueue,
    navigateToArtist,
    navigateToPlaylist,
    setActiveTab,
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
  const quickItems = shelves[0]?.items.slice(0, 5) ?? [];
  const dailyMixTrack = shelves[0]?.items?.[0];

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={{ color: palette.ink, fontSize: 28, fontWeight: '900', letterSpacing: -0.6 }}>
            {greeting}
          </Text>
          <Text style={{ color: palette.muted, fontSize: 13, marginTop: 2 }}>
            Ad-free YouTube Music • Material 3
          </Text>
        </View>
        <TouchableOpacity
          onPress={loadHome}
          style={[
            styles.refreshBtn,
            { backgroundColor: palette.surfaceContainerHigh, borderColor: palette.outlineVariant },
          ]}
        >
          <RefreshCw size={14} color={palette.ink} />
          <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '700', marginLeft: 6 }}>
            Refresh
          </Text>
        </TouchableOpacity>
      </View>

      {/* Mood chips (Material 3 Filter Chips) */}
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
                  backgroundColor: active ? palette.primary : palette.surfaceContainerHigh,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? palette.onPrimary : palette.ink,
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

      {/* Spotify-style Quick Grid (Liked Songs + Quick Picks) */}
      {!selectedMood && !loading && (quickItems.length > 0 || store.likedTracks.length > 0) && (
        <View style={styles.quickGrid}>
          <TouchableOpacity
            onPress={() => setActiveTab('LIBRARY')}
            activeOpacity={0.8}
            style={[styles.quickTile, { backgroundColor: palette.surfaceContainerHigh }]}
          >
            <LikedSongsArt size={52} iconSize={20} radius={8} />
            <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '800', marginLeft: 12, flex: 1 }}>
              Liked Songs
            </Text>
          </TouchableOpacity>

          {quickItems.map((t, idx) => {
            const isCurrent = currentTrack?.id === t.id;
            return (
              <TouchableOpacity
                key={`quick_${t.id}_${idx}`}
                onPress={() => playTrack(t, shelves[0].items, idx)}
                activeOpacity={0.8}
                style={[
                  styles.quickTile,
                  {
                    backgroundColor: isCurrent ? palette.primaryContainer : palette.surfaceContainerHigh,
                  },
                ]}
              >
                <View style={{ position: 'relative' }}>
                  <Image
                    source={{ uri: getHighResThumbnail(t) }}
                    style={{ width: 52, height: 52, borderRadius: 8 }}
                  />
                  {isCurrent && <NowPlayingOverlay isPlaying={isPlaying} accent={palette.primary} />}
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: isCurrent ? palette.primary : palette.ink,
                      fontSize: 13,
                      fontWeight: '700',
                    }}
                  >
                    {t.title}
                  </Text>
                  <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
                    {t.artist}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Daily Mix Hero Card */}
      {showDailyMix && dailyMixTrack && !selectedMood && (
        <BrutalistBox elevated style={styles.dailyMixCard}>
          <Image source={{ uri: getHighResThumbnail(dailyMixTrack) }} style={styles.dailyMixCover} />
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
              style={[styles.playHeroBtn, { backgroundColor: palette.primary }]}
            >
              <Sparkles size={15} color={palette.onPrimary} />
              <Text style={{ color: palette.onPrimary, fontSize: 13, fontWeight: '800', marginLeft: 6 }}>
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
            <ActivityIndicator color={palette.primary} style={{ marginVertical: 20 }} />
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
          <ActivityIndicator size="large" color={palette.primary} />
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
                {shelf.items.map((track, idx) => {
                  const isCurrent = currentTrack?.id === track.id;
                  return (
                    <TouchableOpacity
                      key={`${track.id}_${idx}`}
                      onPress={() => playTrack(track, shelf.items, idx)}
                      activeOpacity={0.8}
                      style={[
                        styles.cardItem,
                        {
                          backgroundColor: isCurrent
                            ? palette.primaryContainer
                            : palette.surfaceContainer,
                        },
                      ]}
                    >
                      <View style={{ position: 'relative' }}>
                        <Image
                          source={{ uri: getHighResThumbnail(track) }}
                          style={styles.cardThumb}
                        />
                        {isCurrent && (
                          <NowPlayingOverlay isPlaying={isPlaying} accent={palette.primary} />
                        )}
                        <View
                          style={[
                            styles.hoverPlayFab,
                            { backgroundColor: palette.primary },
                          ]}
                        >
                          <Play size={14} color={palette.onPrimary} fill={palette.onPrimary} />
                        </View>
                      </View>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: isCurrent ? palette.primary : palette.ink,
                          fontSize: 13,
                          fontWeight: '700',
                          marginTop: 10,
                        }}
                      >
                        {track.title}
                      </Text>
                      <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
                        {track.artist}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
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
                    style={[styles.cardItem, { backgroundColor: palette.surfaceContainer }]}
                  >
                    <Image source={{ uri: pl.thumbnailUrl }} style={styles.cardThumb} />
                    <Text
                      numberOfLines={1}
                      style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginTop: 10 }}
                    >
                      {pl.title}
                    </Text>
                    <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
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
                      { backgroundColor: palette.surfaceContainer, alignItems: 'center' },
                    ]}
                  >
                    <Image
                      source={{ uri: ar.thumbnailUrl }}
                      style={[styles.cardThumb, { borderRadius: 75 }]}
                    />
                    <Text
                      numberOfLines={1}
                      style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginTop: 10 }}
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
    padding: 20,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  moodChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 22,
  },
  quickTile: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    overflow: 'hidden',
    paddingRight: 12,
    minWidth: 210,
    flex: 1,
    maxWidth: 340,
  },
  dailyMixCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 24,
  },
  dailyMixCover: {
    width: 112,
    height: 112,
    borderRadius: 12,
  },
  playHeroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 24,
    marginTop: 12,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  cardItem: {
    width: 172,
    padding: 12,
    borderRadius: 16,
  },
  cardThumb: {
    width: 148,
    height: 148,
    borderRadius: 10,
  },
  hoverPlayFab: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
