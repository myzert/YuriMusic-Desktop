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
import { Play, Link } from 'lucide-react';
import { tauriApi } from '../api/tauriBridge';
import { useYuri } from '../context/YuriContext';
import { getHighResThumbnail, VIDEO_CATEGORIES, YuriTrack } from '../types/models';

function extractYouTubeVideoId(raw: string): string | null {
  const m = raw.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw.trim())) return raw.trim();
  return null;
}

export const VideosScreen: React.FC = () => {
  const { palette, playTrack, setPlayerMode, setFullPlayerOpen } = useYuri();
  const [selectedCat, setSelectedCat] = useState(VIDEO_CATEGORIES[0]);
  const [videos, setVideos] = useState<YuriTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [videoUrlInput, setVideoUrlInput] = useState('');

  useEffect(() => {
    setLoading(true);
    tauriApi
      .fetchVideoHome(selectedCat.query, selectedCat.isMv)
      .then(setVideos)
      .catch(() => setVideos([]))
      .finally(() => setLoading(false));
  }, [selectedCat]);

  const handlePlayUrl = () => {
    const id = extractYouTubeVideoId(videoUrlInput);
    if (!id) return;
    const track: YuriTrack = {
      id,
      title: `YouTube Video (${id})`,
      artist: 'YouTube',
      album: '',
      durationText: '',
      durationSeconds: 0,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      isVideo: true,
      isGeneralVideo: true,
      viewCountText: '',
    };
    setPlayerMode('VIDEO');
    playTrack(track, undefined, undefined, true);
    setFullPlayerOpen(true);
    setVideoUrlInput('');
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.container}
    >
      <Text style={{ color: palette.ink, fontSize: 26, fontWeight: '900', marginBottom: 14 }}>
        Music Videos & YouTube
      </Text>

      {/* Play Video URL bar */}
      <View
        style={[
          styles.urlBar,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Link size={16} color={palette.muted} />
        <TextInput
          value={videoUrlInput}
          onChangeText={setVideoUrlInput}
          onSubmitEditing={handlePlayUrl}
          placeholder="Paste a YouTube video URL or 11-char ID to watch..."
          placeholderTextColor={palette.muted}
          style={[styles.input, { color: palette.ink }]}
        />
        <TouchableOpacity
          onPress={handlePlayUrl}
          style={[styles.watchBtn, { backgroundColor: palette.accent }]}
        >
          <Play size={14} color={palette.onAccent} fill={palette.onAccent} />
          <Text style={{ color: palette.onAccent, fontSize: 12, fontWeight: '800', marginLeft: 4 }}>
            Watch
          </Text>
        </TouchableOpacity>
      </View>

      {/* Category chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginVertical: 16 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {VIDEO_CATEGORIES.map((cat) => {
          const active = selectedCat.label === cat.label;
          return (
            <TouchableOpacity
              key={cat.label}
              onPress={() => setSelectedCat(cat)}
              style={[
                styles.catChip,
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
                {cat.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator size="large" color={palette.accent} style={{ marginTop: 40 }} />
      ) : (
        <View style={styles.grid}>
          {videos.map((v, idx) => (
            <TouchableOpacity
              key={`${v.id}_${idx}`}
              onPress={() => {
                setPlayerMode('VIDEO');
                playTrack(v, videos, idx, true);
                setFullPlayerOpen(true);
              }}
              activeOpacity={0.8}
              style={[
                styles.videoCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Image source={{ uri: getHighResThumbnail(v) }} style={styles.videoThumb} />
              <View style={{ padding: 10 }}>
                <Text numberOfLines={2} style={{ color: palette.ink, fontSize: 13, fontWeight: '700' }}>
                  {v.title}
                </Text>
                <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12, marginTop: 4 }}>
                  {v.artist} {v.viewCountText ? `• ${v.viewCountText}` : ''}
                </Text>
              </View>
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
  urlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 13,
    outlineStyle: 'none' as unknown as undefined,
  },
  watchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  videoCard: {
    width: 260,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  videoThumb: {
    width: '100%',
    height: 146,
  },
});
