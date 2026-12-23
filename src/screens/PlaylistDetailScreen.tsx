import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ArrowLeft, Music, Play, Shuffle, Trash2 } from 'lucide-react';
import { TrackRow } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import { YuriPlaylist } from '../types/models';

export const PlaylistDetailScreen: React.FC<{ playlist: YuriPlaylist }> = ({ playlist }) => {
  const {
    palette,
    setOpenPlaylist,
    playTrack,
    addToQueue,
    navigateToArtist,
    removeTrackFromPlaylist,
    renamePlaylist,
  } = useYuri();

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(playlist.title);

  const playAll = (shuffled = false) => {
    if (playlist.tracks.length === 0) return;
    const list = shuffled
      ? [...playlist.tracks].sort(() => Math.random() - 0.5)
      : playlist.tracks;
    playTrack(list[0], list, 0);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.container}
    >
      <TouchableOpacity onPress={() => setOpenPlaylist(null)} style={styles.backBtn}>
        <ArrowLeft size={18} color={palette.ink} />
        <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginLeft: 6 }}>
          Back
        </Text>
      </TouchableOpacity>

      <View style={styles.header}>
        {playlist.thumbnailUrl ? (
          <Image source={{ uri: playlist.thumbnailUrl }} style={styles.cover} />
        ) : (
          <View
            style={[
              styles.cover,
              { backgroundColor: palette.surface, alignItems: 'center', justifyContent: 'center' },
            ]}
          >
            <Music size={44} color={palette.muted} />
          </View>
        )}

        <View style={{ flex: 1, marginLeft: 20 }}>
          {editingTitle && playlist.isLocal ? (
            <TextInput
              value={titleDraft}
              onChangeText={setTitleDraft}
              onSubmitEditing={() => {
                renamePlaylist(playlist.id, titleDraft);
                setEditingTitle(false);
              }}
              autoFocus
              style={{
                color: palette.ink,
                fontSize: 26,
                fontWeight: '900',
                borderBottomWidth: 1,
                borderColor: palette.accent,
                paddingBottom: 4,
              }}
            />
          ) : (
            <TouchableOpacity
              disabled={!playlist.isLocal}
              onPress={() => {
                setTitleDraft(playlist.title);
                setEditingTitle(true);
              }}
            >
              <Text style={{ color: palette.ink, fontSize: 28, fontWeight: '900' }}>
                {playlist.title}
              </Text>
            </TouchableOpacity>
          )}
          <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>
            {playlist.subtitle || `${playlist.tracks.length} tracks`}
          </Text>

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={() => playAll(false)}
              style={[styles.playBtn, { backgroundColor: palette.accent }]}
            >
              <Play size={15} color={palette.onAccent} fill={palette.onAccent} />
              <Text style={{ color: palette.onAccent, fontSize: 13, fontWeight: '800', marginLeft: 6 }}>
                Play All
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => playAll(true)}
              style={[styles.playBtn, { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border }]}
            >
              <Shuffle size={15} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginLeft: 6 }}>
                Shuffle
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {playlist.tracks.map((t, idx) => (
        <TrackRow
          key={`${t.id}_${idx}`}
          track={t}
          index={idx}
          onPress={() => playTrack(t, playlist.tracks, idx)}
          onArtistPress={() => navigateToArtist(t.artist, t.artistBrowseId)}
          onAddToQueue={() => addToQueue(t)}
          rightExtra={
            playlist.isLocal ? (
              <TouchableOpacity
                onPress={() => removeTrackFromPlaylist(playlist.id, t.id)}
                style={{ padding: 6 }}
              >
                <Trash2 size={15} color={palette.alertRed} />
              </TouchableOpacity>
            ) : undefined
          }
        />
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingBottom: 40,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  cover: {
    width: 150,
    height: 150,
    borderRadius: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
});
