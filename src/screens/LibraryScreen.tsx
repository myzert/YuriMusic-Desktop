import React, { useState } from 'react';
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
import { Download, Heart, Link, Music, Pin, Plus, Trash2 } from 'lucide-react';
import { BrutalistBox, TrackRow } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';

type LibrarySection = 'LIKED' | 'DOWNLOADS' | 'PLAYLISTS' | 'ARTISTS' | 'RECENT';

export const LibraryScreen: React.FC = () => {
  const {
    palette,
    store,
    playTrack,
    addToQueue,
    navigateToArtist,
    navigateToPlaylist,
    createPlaylist,
    importPlaylistUrl,
    togglePinPlaylist,
    deletePlaylist,
    removeOfflineDownload,
  } = useYuri();

  const [section, setSection] = useState<LibrarySection>('LIKED');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const handleCreate = () => {
    if (!newPlaylistName.trim()) return;
    createPlaylist(newPlaylistName);
    setNewPlaylistName('');
  };

  const handleImport = async () => {
    if (!importUrl.trim()) return;
    setImporting(true);
    setImportMessage(null);
    try {
      const pl = await importPlaylistUrl(importUrl);
      if (pl) {
        setImportUrl('');
        setImportMessage(`Imported "${pl.title}" (${pl.tracks.length} tracks)`);
      } else {
        setImportMessage('Could not import playlist from that URL');
      }
    } catch {
      setImportMessage('Import failed');
    } finally {
      setImporting(false);
    }
  };

  const tabs: { key: LibrarySection; label: string }[] = [
    { key: 'LIKED', label: `Liked (${store.likedTracks.length})` },
    { key: 'DOWNLOADS', label: `Downloads (${store.downloadedTracks.length})` },
    { key: 'PLAYLISTS', label: `Playlists (${store.playlists.length})` },
    { key: 'ARTISTS', label: `Artists (${store.followedArtists.length})` },
    { key: 'RECENT', label: `Recent (${store.recentTracks.length})` },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.container}
    >
      <Text style={{ color: palette.ink, fontSize: 26, fontWeight: '900', marginBottom: 14 }}>
        Your Library
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 20 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {tabs.map((t) => {
          const active = section === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setSection(t.key)}
              style={[
                styles.tabChip,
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
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {section === 'LIKED' && (
        <View>
          {store.likedTracks.length === 0 ? (
            <BrutalistBox style={styles.emptyBox}>
              <Heart size={28} color={palette.accent} />
              <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '700', marginTop: 10 }}>
                No liked songs yet
              </Text>
              <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>
                Tap the heart icon on any track to save it here.
              </Text>
            </BrutalistBox>
          ) : (
            store.likedTracks.map((t, idx) => (
              <TrackRow
                key={`${t.id}_${idx}`}
                track={t}
                index={idx}
                onPress={() => playTrack(t, store.likedTracks, idx)}
                onArtistPress={() => navigateToArtist(t.artist, t.artistBrowseId)}
                onAddToQueue={() => addToQueue(t)}
              />
            ))
          )}
        </View>
      )}

      {section === 'DOWNLOADS' && (
        <View>
          {store.downloadedTracks.length === 0 ? (
            <BrutalistBox style={styles.emptyBox}>
              <Download size={28} color={palette.accent} />
              <Text style={{ color: palette.ink, fontSize: 15, fontWeight: '700', marginTop: 10 }}>
                No offline downloads
              </Text>
              <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>
                Download tracks using the download icon to listen offline.
              </Text>
            </BrutalistBox>
          ) : (
            store.downloadedTracks.map((d, idx) => (
              <TrackRow
                key={`${d.track.id}_${idx}`}
                track={d.track}
                index={idx}
                onPress={() =>
                  playTrack(
                    d.track,
                    store.downloadedTracks.map((x) => x.track),
                    idx
                  )
                }
                onArtistPress={() => navigateToArtist(d.track.artist, d.track.artistBrowseId)}
                rightExtra={
                  <TouchableOpacity
                    onPress={() => removeOfflineDownload(d.track.id)}
                    style={{ padding: 6 }}
                  >
                    <Trash2 size={15} color={palette.alertRed} />
                  </TouchableOpacity>
                }
              />
            ))
          )}
        </View>
      )}

      {section === 'PLAYLISTS' && (
        <View style={{ gap: 16 }}>
          {/* Create & Import */}
          <BrutalistBox style={{ padding: 14, gap: 10 }}>
            <View style={styles.inputRow}>
              <TextInput
                value={newPlaylistName}
                onChangeText={setNewPlaylistName}
                onSubmitEditing={handleCreate}
                placeholder="New playlist title..."
                placeholderTextColor={palette.muted}
                style={[styles.input, { color: palette.ink, borderColor: palette.border }]}
              />
              <TouchableOpacity
                onPress={handleCreate}
                style={[styles.actionBtn, { backgroundColor: palette.accent }]}
              >
                <Plus size={15} color={palette.onAccent} />
                <Text style={{ color: palette.onAccent, fontSize: 12, fontWeight: '800', marginLeft: 4 }}>
                  Create
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inputRow}>
              <TextInput
                value={importUrl}
                onChangeText={setImportUrl}
                onSubmitEditing={handleImport}
                placeholder="Import from YouTube, Spotify, or Deezer playlist URL..."
                placeholderTextColor={palette.muted}
                style={[styles.input, { color: palette.ink, borderColor: palette.border }]}
              />
              <TouchableOpacity
                onPress={handleImport}
                disabled={importing}
                style={[styles.actionBtn, { backgroundColor: palette.surfaceElevated, borderWidth: 1, borderColor: palette.border }]}
              >
                {importing ? (
                  <ActivityIndicator size="small" color={palette.accent} />
                ) : (
                  <>
                    <Link size={14} color={palette.ink} />
                    <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '700', marginLeft: 4 }}>
                      Import
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
            {importMessage && (
              <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>
                {importMessage}
              </Text>
            )}
          </BrutalistBox>

          {store.playlists.map((pl) => (
            <TouchableOpacity
              key={pl.id}
              onPress={() => navigateToPlaylist(pl)}
              style={[
                styles.plRow,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              {pl.thumbnailUrl ? (
                <Image source={{ uri: pl.thumbnailUrl }} style={styles.plThumb} />
              ) : (
                <View
                  style={[
                    styles.plThumb,
                    { backgroundColor: palette.surfaceElevated, alignItems: 'center', justifyContent: 'center' },
                  ]}
                >
                  <Music size={20} color={palette.muted} />
                </View>
              )}
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 15, fontWeight: '800' }}>
                  {pl.title}
                </Text>
                <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
                  {pl.subtitle || `${pl.tracks.length} tracks`}
                </Text>
              </View>
              <TouchableOpacity onPress={() => togglePinPlaylist(pl.id)} style={{ padding: 8 }}>
                <Pin size={16} color={pl.isPinned ? palette.accent : palette.muted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => deletePlaylist(pl.id)} style={{ padding: 8 }}>
                <Trash2 size={16} color={palette.alertRed} />
              </TouchableOpacity>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {section === 'ARTISTS' && (
        <View style={styles.artistGrid}>
          {store.followedArtists.map((ar) => (
            <TouchableOpacity
              key={ar.id}
              onPress={() => navigateToArtist(ar.name, ar.browseId)}
              style={[
                styles.artistCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Image source={{ uri: ar.thumbnailUrl }} style={styles.artistImg} />
              <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 14, fontWeight: '700', marginTop: 8 }}>
                {ar.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {section === 'RECENT' && (
        <View>
          {store.recentTracks.map((t, idx) => (
            <TrackRow
              key={`${t.id}_${idx}`}
              track={t}
              index={idx}
              onPress={() => playTrack(t, store.recentTracks, idx)}
              onArtistPress={() => navigateToArtist(t.artist, t.artistBrowseId)}
              onAddToQueue={() => addToQueue(t)}
            />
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
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  emptyBox: {
    padding: 36,
    alignItems: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    outlineStyle: 'none' as unknown as undefined,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderRadius: 8,
    height: 40,
  },
  plRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  plThumb: {
    width: 54,
    height: 54,
    borderRadius: 8,
  },
  artistGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  artistCard: {
    width: 150,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  artistImg: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
});
