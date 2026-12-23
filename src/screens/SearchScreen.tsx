import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Clock, Play, Search, Trash2, X } from 'lucide-react';
import { tauriApi } from '../api/tauriBridge';
import { BrutalistSticker, TrackRow } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import {
  BROWSE_TILES,
  getHighResThumbnail,
  SEARCH_FILTERS,
  SearchFilter,
  SearchResults,
} from '../types/models';

export const SearchScreen: React.FC = () => {
  const {
    palette,
    store,
    globalSearchQuery,
    setGlobalSearchQuery,
    playTrack,
    addToQueue,
    navigateToArtist,
    navigateToPlaylist,
    addSearchHistory,
    removeSearchHistory,
    clearSearchHistory,
  } = useYuri();

  const [query, setQuery] = useState(globalSearchQuery);
  const [filter, setFilter] = useState<SearchFilter>('ALL');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (globalSearchQuery && globalSearchQuery !== query) {
      setQuery(globalSearchQuery);
      runSearch(globalSearchQuery, filter);
    }
  }, [globalSearchQuery]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      tauriApi
        .getSearchSuggestions(trimmed)
        .then(setSuggestions)
        .catch(() => {});
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const runSearch = async (q: string, f: SearchFilter = filter) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setSuggestions([]);
    setLoading(true);
    addSearchHistory({
      key: `q_${trimmed.toLowerCase()}`,
      type: 'QUERY',
      title: trimmed,
      subtitle: 'Search query',
      thumbnailUrl: '',
      query: trimmed,
    });
    try {
      const res = await tauriApi.searchMusic(trimmed, f);
      setResults(res);
    } finally {
      setLoading(false);
    }
  };

  const topTrack = results?.tracks?.[0];

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Material 3 Pill Search Bar */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: palette.surfaceContainerHigh },
        ]}
      >
        <Search size={18} color={palette.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => runSearch(query)}
          placeholder="What do you want to play?"
          placeholderTextColor={palette.muted}
          style={[styles.input, { color: palette.ink }]}
        />
        {query.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              setQuery('');
              setResults(null);
              setSuggestions([]);
            }}
          >
            <X size={18} color={palette.muted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Suggestions */}
      {suggestions.length > 0 && !results && (
        <View
          style={[
            styles.suggestionsBox,
            { backgroundColor: palette.surfaceContainer, borderColor: palette.outlineVariant },
          ]}
        >
          {suggestions.slice(0, 6).map((s, idx) => (
            <TouchableOpacity
              key={`${s}_${idx}`}
              onPress={() => runSearch(s)}
              style={styles.suggestionRow}
            >
              <Search size={14} color={palette.muted} />
              <Text style={{ color: palette.ink, fontSize: 13, marginLeft: 10 }}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginVertical: 14 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {SEARCH_FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => {
                setFilter(f.key);
                if (query.trim()) runSearch(query, f.key);
              }}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? palette.primary : palette.surfaceContainerHigh,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? palette.onPrimary : palette.ink,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading && <ActivityIndicator size="large" color={palette.primary} style={{ marginTop: 40 }} />}

      {/* Search Results */}
      {!loading && results && (
        <View style={{ gap: 22 }}>
          {/* Spotify PC Top Result + Songs split */}
          {topTrack && (
            <View style={styles.topResultRow}>
              <TouchableOpacity
                onPress={() => playTrack(topTrack, results.tracks, 0)}
                activeOpacity={0.85}
                style={[styles.topResultCard, { backgroundColor: palette.surfaceContainer }]}
              >
                <BrutalistSticker label="TOP RESULT" style={{ marginBottom: 12 }} />
                <Image
                  source={{ uri: getHighResThumbnail(topTrack) }}
                  style={{ width: 96, height: 96, borderRadius: 12 }}
                />
                <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 22, fontWeight: '900', marginTop: 14 }}>
                  {topTrack.title}
                </Text>
                <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>
                  Song • {topTrack.artist}
                </Text>
                <View style={[styles.topPlayFab, { backgroundColor: palette.primary }]}>
                  <Play size={18} color={palette.onPrimary} fill={palette.onPrimary} />
                </View>
              </TouchableOpacity>

              <View style={{ flex: 1.5, minWidth: 280 }}>
                <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '800', marginBottom: 8 }}>
                  Songs
                </Text>
                {results.tracks.slice(0, 4).map((t, idx) => (
                  <TrackRow
                    key={`top_${t.id}_${idx}`}
                    track={t}
                    onPress={() => {
                      addSearchHistory({
                        key: `tr_${t.id}`,
                        type: 'TRACK',
                        title: t.title,
                        subtitle: t.artist,
                        thumbnailUrl: t.thumbnailUrl,
                        track: t,
                      });
                      playTrack(t, results.tracks, idx);
                    }}
                    onArtistPress={() => navigateToArtist(t.artist, t.artistBrowseId)}
                    onAddToQueue={() => addToQueue(t)}
                  />
                ))}
              </View>
            </View>
          )}

          {results.artists.length > 0 && (
            <View>
              <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
                Artists
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {results.artists.map((ar) => (
                  <TouchableOpacity
                    key={ar.id}
                    onPress={() => {
                      addSearchHistory({
                        key: `ar_${ar.id}`,
                        type: 'ARTIST',
                        title: ar.name,
                        subtitle: ar.subtitle || 'Artist',
                        thumbnailUrl: ar.thumbnailUrl,
                        artist: ar,
                      });
                      navigateToArtist(ar.name, ar.browseId);
                    }}
                    style={[styles.artistCard, { backgroundColor: palette.surfaceContainer }]}
                  >
                    <Image
                      source={{ uri: ar.thumbnailUrl }}
                      style={{ width: 100, height: 100, borderRadius: 50 }}
                    />
                    <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginTop: 8 }}>
                      {ar.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {results.playlists.length > 0 && (
            <View>
              <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
                Albums & Playlists
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {results.playlists.map((pl) => (
                  <TouchableOpacity
                    key={pl.id}
                    onPress={() => {
                      addSearchHistory({
                        key: `pl_${pl.id}`,
                        type: 'PLAYLIST',
                        title: pl.title,
                        subtitle: pl.subtitle || 'Playlist',
                        thumbnailUrl: pl.thumbnailUrl,
                        playlist: pl,
                      });
                      navigateToPlaylist(pl);
                    }}
                    style={[styles.playlistCard, { backgroundColor: palette.surfaceContainer }]}
                  >
                    <Image source={{ uri: pl.thumbnailUrl }} style={{ width: 126, height: 126, borderRadius: 10 }} />
                    <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginTop: 8 }}>
                      {pl.title}
                    </Text>
                    <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
                      {pl.subtitle}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {results.tracks.length > 4 && (
            <View>
              <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
                More Results
              </Text>
              {results.tracks.slice(4).map((t, idx) => (
                <TrackRow
                  key={`${t.id}_${idx + 4}`}
                  track={t}
                  onPress={() => playTrack(t, results.tracks, idx + 4)}
                  onArtistPress={() => navigateToArtist(t.artist, t.artistBrowseId)}
                  onAddToQueue={() => addToQueue(t)}
                />
              ))}
            </View>
          )}
        </View>
      )}

      {/* Search History & Browse All Grid (when search is empty) */}
      {!loading && !results && (
        <View style={{ gap: 24 }}>
          {store.searchHistory.length > 0 && (
            <View>
              <View style={styles.historyHeader}>
                <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '800' }}>
                  Recent searches
                </Text>
                <TouchableOpacity onPress={clearSearchHistory} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Trash2 size={14} color={palette.muted} />
                  <Text style={{ color: palette.muted, fontSize: 12, marginLeft: 4 }}>Clear all</Text>
                </TouchableOpacity>
              </View>

              {store.searchHistory.slice(0, 6).map((h) => (
                <TouchableOpacity
                  key={h.key}
                  onPress={() => {
                    if (h.type === 'TRACK' && h.track) playTrack(h.track);
                    else if (h.type === 'ARTIST' && h.artist) navigateToArtist(h.artist.name, h.artist.browseId);
                    else if (h.type === 'PLAYLIST' && h.playlist) navigateToPlaylist(h.playlist);
                    else if (h.query) runSearch(h.query);
                  }}
                  style={[styles.historyRow, { borderBottomColor: palette.outlineVariant }]}
                >
                  {h.thumbnailUrl ? (
                    <Image
                      source={{ uri: h.thumbnailUrl }}
                      style={{ width: 40, height: 40, borderRadius: h.type === 'ARTIST' ? 20 : 8 }}
                    />
                  ) : (
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 8,
                        backgroundColor: palette.surfaceContainer,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Clock size={16} color={palette.muted} />
                    </View>
                  )}
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>
                      {h.title}
                    </Text>
                    <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12 }}>
                      {h.subtitle}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => removeSearchHistory(h.key)} style={{ padding: 6 }}>
                    <X size={16} color={palette.muted} />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Spotify-style Browse All Tiles */}
          <View>
            <Text style={{ color: palette.ink, fontSize: 18, fontWeight: '900', marginBottom: 12 }}>
              Browse all
            </Text>
            <View style={styles.browseGrid}>
              {BROWSE_TILES.map((tile) => (
                <TouchableOpacity
                  key={tile.title}
                  onPress={() => runSearch(tile.query, 'SONGS')}
                  activeOpacity={0.85}
                  style={[styles.browseTile, { backgroundColor: tile.color }]}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '900' }}>
                    {tile.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 40,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    height: 48,
    borderRadius: 24,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    outlineStyle: 'none' as unknown as undefined,
  },
  suggestionsBox: {
    marginTop: 6,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  topResultRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
  },
  topResultCard: {
    flex: 1,
    minWidth: 250,
    padding: 20,
    borderRadius: 16,
    position: 'relative',
  },
  topPlayFab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistCard: {
    width: 140,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  playlistCard: {
    width: 152,
    padding: 12,
    borderRadius: 16,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  browseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  browseTile: {
    width: 165,
    height: 86,
    borderRadius: 14,
    padding: 14,
    justifyContent: 'flex-start',
    flexGrow: 1,
  },
});
