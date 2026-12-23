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
import { Clock, Search, Trash2, X } from 'lucide-react';
import { tauriApi } from '../api/tauriBridge';
import { TrackRow } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import { SEARCH_FILTERS, SearchFilter, SearchResults } from '../types/models';

export const SearchScreen: React.FC = () => {
  const {
    palette,
    store,
    playTrack,
    addToQueue,
    navigateToArtist,
    navigateToPlaylist,
    addSearchHistory,
    removeSearchHistory,
    clearSearchHistory,
  } = useYuri();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('ALL');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);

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

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.container}
    >
      {/* Search Input */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Search size={18} color={palette.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => runSearch(query)}
          placeholder="Search songs, artists, albums, or YouTube videos..."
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
            { backgroundColor: palette.surface, borderColor: palette.border },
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
                  backgroundColor: active ? palette.accent : palette.surface,
                  borderColor: active ? palette.accent : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? palette.onAccent : palette.ink,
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

      {loading && <ActivityIndicator size="large" color={palette.accent} style={{ marginTop: 40 }} />}

      {/* Search Results */}
      {!loading && results && (
        <View style={{ gap: 22 }}>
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
                    style={[
                      styles.artistCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Image
                      source={{ uri: ar.thumbnailUrl }}
                      style={{ width: 96, height: 96, borderRadius: 48 }}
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
                    style={[
                      styles.playlistCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Image source={{ uri: pl.thumbnailUrl }} style={{ width: 124, height: 124, borderRadius: 8 }} />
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

          {results.tracks.length > 0 && (
            <View>
              <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
                Tracks
              </Text>
              {results.tracks.map((t, idx) => (
                <TrackRow
                  key={`${t.id}_${idx}`}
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
          )}
        </View>
      )}

      {/* Search History */}
      {!loading && !results && store.searchHistory.length > 0 && (
        <View style={{ marginTop: 8 }}>
          <View style={styles.historyHeader}>
            <Text style={{ color: palette.ink, fontSize: 17, fontWeight: '800' }}>
              Recent searches
            </Text>
            <TouchableOpacity onPress={clearSearchHistory} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Trash2 size={14} color={palette.muted} />
              <Text style={{ color: palette.muted, fontSize: 12, marginLeft: 4 }}>Clear all</Text>
            </TouchableOpacity>
          </View>

          {store.searchHistory.map((h) => (
            <TouchableOpacity
              key={h.key}
              onPress={() => {
                if (h.type === 'TRACK' && h.track) playTrack(h.track);
                else if (h.type === 'ARTIST' && h.artist) navigateToArtist(h.artist.name, h.artist.browseId);
                else if (h.type === 'PLAYLIST' && h.playlist) navigateToPlaylist(h.playlist);
                else if (h.query) runSearch(h.query);
              }}
              style={[styles.historyRow, { borderBottomColor: palette.border }]}
            >
              {h.thumbnailUrl ? (
                <Image
                  source={{ uri: h.thumbnailUrl }}
                  style={{ width: 40, height: 40, borderRadius: h.type === 'ARTIST' ? 20 : 6 }}
                />
              ) : (
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 6,
                    backgroundColor: palette.surface,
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
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingBottom: 40,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    outlineStyle: 'none' as unknown as undefined,
  },
  suggestionsBox: {
    marginTop: 6,
    borderRadius: 10,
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
    borderRadius: 18,
    borderWidth: 1,
  },
  artistCard: {
    width: 132,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  playlistCard: {
    width: 148,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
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
});
