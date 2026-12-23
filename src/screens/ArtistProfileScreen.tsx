import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowLeft, Play, UserCheck, UserPlus } from 'lucide-react';
import { TrackRow } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import { YuriArtist } from '../types/models';

export const ArtistProfileScreen: React.FC<{ artist: YuriArtist }> = ({ artist }) => {
  const {
    palette,
    setOpenArtist,
    playTrack,
    addToQueue,
    isFollowingArtist,
    toggleFollowArtist,
    navigateToPlaylist,
  } = useYuri();

  const following = isFollowingArtist(artist.id);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.container}
    >
      <TouchableOpacity onPress={() => setOpenArtist(null)} style={styles.backBtn}>
        <ArrowLeft size={18} color={palette.ink} />
        <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginLeft: 6 }}>
          Back
        </Text>
      </TouchableOpacity>

      <View style={styles.header}>
        {artist.thumbnailUrl ? (
          <Image source={{ uri: artist.thumbnailUrl }} style={styles.avatar} />
        ) : null}
        <View style={{ flex: 1, marginLeft: 20 }}>
          <Text style={{ color: palette.ink, fontSize: 32, fontWeight: '900' }}>
            {artist.name}
          </Text>
          {artist.subscriberCount ? (
            <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>
              {artist.subscriberCount}
            </Text>
          ) : null}

          <View style={styles.actions}>
            {artist.topTracks.length > 0 && (
              <TouchableOpacity
                onPress={() => playTrack(artist.topTracks[0], artist.topTracks, 0)}
                style={[styles.btn, { backgroundColor: palette.accent }]}
              >
                <Play size={15} color={palette.onAccent} fill={palette.onAccent} />
                <Text style={{ color: palette.onAccent, fontSize: 13, fontWeight: '800', marginLeft: 6 }}>
                  Play Top Songs
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => toggleFollowArtist(artist)}
              style={[
                styles.btn,
                {
                  backgroundColor: following ? palette.surfaceElevated : palette.surface,
                  borderWidth: 1,
                  borderColor: following ? palette.accent : palette.border,
                },
              ]}
            >
              {following ? (
                <UserCheck size={15} color={palette.accent} />
              ) : (
                <UserPlus size={15} color={palette.ink} />
              )}
              <Text
                style={{
                  color: following ? palette.accent : palette.ink,
                  fontSize: 13,
                  fontWeight: '700',
                  marginLeft: 6,
                }}
              >
                {following ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {artist.topTracks.length > 0 && (
        <View style={{ marginBottom: 24 }}>
          <Text style={{ color: palette.ink, fontSize: 18, fontWeight: '800', marginBottom: 10 }}>
            Popular Songs
          </Text>
          {artist.topTracks.map((t, idx) => (
            <TrackRow
              key={`${t.id}_${idx}`}
              track={t}
              index={idx}
              onPress={() => playTrack(t, artist.topTracks, idx)}
              onAddToQueue={() => addToQueue(t)}
            />
          ))}
        </View>
      )}

      {artist.albums.length > 0 && (
        <View style={{ marginBottom: 24 }}>
          <Text style={{ color: palette.ink, fontSize: 18, fontWeight: '800', marginBottom: 10 }}>
            Discography
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
            {artist.albums.map((al, idx) => (
              <TouchableOpacity
                key={`${al.id}_${idx}`}
                onPress={() => navigateToPlaylist(al)}
                style={[
                  styles.albumCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Image source={{ uri: al.thumbnailUrl }} style={styles.albumCover} />
                <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '700', marginTop: 8 }}>
                  {al.title}
                </Text>
                <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
                  {al.subtitle}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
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
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 26,
  },
  avatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
  albumCard: {
    width: 156,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  albumCover: {
    width: 134,
    height: 134,
    borderRadius: 8,
  },
});
