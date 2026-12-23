import React from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Download,
  Heart,
  Home,
  Library,
  Maximize2,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Video,
  Volume2,
  Music,
  Check,
} from 'lucide-react';
import { useYuri } from '../context/YuriContext';
import { getHighResThumbnail, YuriTrack } from '../types/models';
import launcherIcon from '../assets/ic_yuri_launcher.jpg';

export function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const BrutalistBox: React.FC<{
  children: React.ReactNode;
  style?: object;
  elevated?: boolean;
}> = ({ children, style, elevated }) => {
  const { palette } = useYuri();
  return (
    <View
      style={[
        {
          backgroundColor: elevated ? palette.surfaceElevated : palette.surface,
          borderColor: palette.border,
          borderWidth: 1,
          borderRadius: 10,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

export const BrutalistSticker: React.FC<{ label: string; style?: object }> = ({ label, style }) => {
  const { palette } = useYuri();
  return (
    <View
      style={[
        {
          backgroundColor: palette.accent,
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: 4,
          alignSelf: 'flex-start',
        },
        style,
      ]}
    >
      <Text
        style={{
          color: palette.onAccent,
          fontSize: 10,
          fontWeight: '800',
          letterSpacing: 0.8,
        }}
      >
        {label}
      </Text>
    </View>
  );
};

export const TrackRow: React.FC<{
  track: YuriTrack;
  index?: number;
  onPress: () => void;
  onArtistPress?: () => void;
  onAddToQueue?: () => void;
  rightExtra?: React.ReactNode;
}> = ({ track, index, onPress, onArtistPress, onAddToQueue, rightExtra }) => {
  const { palette, currentTrack, isLiked, toggleLike, store, downloadTrackOffline, downloadingIds } =
    useYuri();
  const isCurrent = currentTrack?.id === track.id;
  const liked = isLiked(track.id);
  const isDownloaded = store.downloadedTracks.some((d) => d.track.id === track.id);
  const isDownloading = !!downloadingIds[track.id];

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[
        styles.trackRow,
        {
          backgroundColor: isCurrent ? palette.surfaceElevated : 'transparent',
          borderColor: isCurrent ? palette.accent : 'transparent',
          borderWidth: isCurrent ? 1 : 0,
        },
      ]}
    >
      {typeof index === 'number' && (
        <Text
          style={{
            width: 26,
            textAlign: 'center',
            color: isCurrent ? palette.accent : palette.muted,
            fontSize: 12,
            fontWeight: '700',
          }}
        >
          {index + 1}
        </Text>
      )}
      <Image
        source={{ uri: getHighResThumbnail(track) }}
        style={[styles.trackThumb, { backgroundColor: palette.surfaceElevated }]}
      />
      <View style={styles.trackMeta}>
        <Text
          numberOfLines={1}
          style={{
            color: isCurrent ? palette.accent : palette.ink,
            fontSize: 14,
            fontWeight: '700',
          }}
        >
          {track.title}
        </Text>
        <TouchableOpacity
          disabled={!onArtistPress}
          onPress={onArtistPress}
          activeOpacity={0.7}
        >
          <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
            {track.artist}
            {track.album ? ` • ${track.album}` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.trackActions}>
        {isDownloaded && <Check size={14} color={palette.accent} />}
        {!isDownloaded && (
          <TouchableOpacity
            onPress={() => downloadTrackOffline(track)}
            style={styles.iconBtn}
            disabled={isDownloading}
          >
            {isDownloading ? (
              <ActivityIndicator size="small" color={palette.accent} />
            ) : (
              <Download size={16} color={palette.muted} />
            )}
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={() => toggleLike(track)} style={styles.iconBtn}>
          <Heart
            size={16}
            color={liked ? palette.accent : palette.muted}
            fill={liked ? palette.accent : 'none'}
          />
        </TouchableOpacity>
        {onAddToQueue && (
          <TouchableOpacity onPress={onAddToQueue} style={styles.iconBtn}>
            <Plus size={16} color={palette.muted} />
          </TouchableOpacity>
        )}
        {rightExtra}
        {track.durationText ? (
          <Text style={{ color: palette.muted, fontSize: 12, minWidth: 40, textAlign: 'right' }}>
            {track.durationText}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

export const Sidebar: React.FC = () => {
  const {
    palette,
    activeTab,
    setActiveTab,
    setOpenArtist,
    setOpenPlaylist,
    store,
    navigateToPlaylist,
  } = useYuri();

  const navItems: { key: 'HOME' | 'SEARCH' | 'VIDEOS' | 'LIBRARY' | 'SETTINGS'; label: string; icon: React.ReactNode }[] = [
    { key: 'HOME', label: 'Home', icon: <Home size={18} color={activeTab === 'HOME' ? palette.onAccent : palette.ink} /> },
    { key: 'SEARCH', label: 'Search', icon: <Search size={18} color={activeTab === 'SEARCH' ? palette.onAccent : palette.ink} /> },
    { key: 'VIDEOS', label: 'Videos', icon: <Video size={18} color={activeTab === 'VIDEOS' ? palette.onAccent : palette.ink} /> },
    { key: 'LIBRARY', label: 'Your Library', icon: <Library size={18} color={activeTab === 'LIBRARY' ? palette.onAccent : palette.ink} /> },
    { key: 'SETTINGS', label: 'Settings', icon: <Settings size={18} color={activeTab === 'SETTINGS' ? palette.onAccent : palette.ink} /> },
  ];

  const handleTab = (tab: 'HOME' | 'SEARCH' | 'VIDEOS' | 'LIBRARY' | 'SETTINGS') => {
    setOpenArtist(null);
    setOpenPlaylist(null);
    setActiveTab(tab);
  };

  const pinnedPlaylists = store.playlists.filter((p) => p.isPinned);

  return (
    <View
      style={[
        styles.sidebar,
        { backgroundColor: palette.surface, borderRightColor: palette.border },
      ]}
    >
      <View style={styles.brandHeader}>
        <Image source={{ uri: launcherIcon }} style={styles.brandLogo} />
        <View>
          <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '900', letterSpacing: -0.4 }}>
            YuriMusic
          </Text>
          <BrutalistSticker label="DESKTOP" style={{ marginTop: 2 }} />
        </View>
      </View>

      <View style={styles.navGroup}>
        {navItems.map((item) => {
          const active = activeTab === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              onPress={() => handleTab(item.key)}
              style={[
                styles.navItem,
                {
                  backgroundColor: active ? palette.accent : 'transparent',
                },
              ]}
            >
              {item.icon}
              <Text
                style={{
                  color: active ? palette.onAccent : palette.ink,
                  fontSize: 14,
                  fontWeight: active ? '800' : '600',
                  marginLeft: 12,
                }}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={[styles.divider, { backgroundColor: palette.border }]} />

      <Text style={{ color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1, paddingHorizontal: 14, marginBottom: 8 }}>
        PINNED & QUICK
      </Text>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 8 }}>
        <TouchableOpacity
          onPress={() => handleTab('LIBRARY')}
          style={[styles.pinnedRow, { backgroundColor: palette.surfaceElevated }]}
        >
          <Heart size={15} color={palette.accent} fill={palette.accent} />
          <View style={{ marginLeft: 10, flex: 1 }}>
            <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '700' }}>
              Liked Songs
            </Text>
            <Text style={{ color: palette.muted, fontSize: 11 }}>
              {store.likedTracks.length} tracks
            </Text>
          </View>
        </TouchableOpacity>

        {pinnedPlaylists.map((pl) => (
          <TouchableOpacity
            key={pl.id}
            onPress={() => navigateToPlaylist(pl)}
            style={styles.pinnedRow}
          >
            {pl.thumbnailUrl ? (
              <Image source={{ uri: pl.thumbnailUrl }} style={styles.pinnedThumb} />
            ) : (
              <View style={[styles.pinnedThumb, { backgroundColor: palette.surfaceElevated, alignItems: 'center', justifyContent: 'center' }]}>
                <Music size={14} color={palette.muted} />
              </View>
            )}
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                {pl.title}
              </Text>
              <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
                {pl.tracks.length} tracks
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

export const MiniPlayerBar: React.FC = () => {
  const {
    palette,
    currentTrack,
    isPlaying,
    isBuffering,
    positionMs,
    durationMs,
    volume,
    setVolume,
    playerMode,
    setPlayerMode,
    shuffle,
    toggleShuffle,
    repeatMode,
    cycleRepeat,
    togglePlayPause,
    skipNext,
    skipPrev,
    seekTo,
    isLiked,
    toggleLike,
    setFullPlayerOpen,
    navigateToArtist,
  } = useYuri();

  if (!currentTrack) {
    return (
      <View
        style={[
          styles.miniPlayer,
          { backgroundColor: palette.surface, borderTopColor: palette.border, justifyContent: 'center' },
        ]}
      >
        <Text style={{ color: palette.muted, fontSize: 13, fontWeight: '600' }}>
          Select a track to start listening on YuriMusic Desktop
        </Text>
      </View>
    );
  }

  const liked = isLiked(currentTrack.id);
  const progressPct = durationMs > 0 ? Math.min(100, (positionMs / durationMs) * 100) : 0;

  return (
    <View
      style={[
        styles.miniPlayer,
        { backgroundColor: palette.surface, borderTopColor: palette.border },
      ]}
    >
      {/* Left: Track info */}
      <View style={styles.miniLeft}>
        <TouchableOpacity onPress={() => setFullPlayerOpen(true)} activeOpacity={0.8}>
          <Image
            source={{ uri: getHighResThumbnail(currentTrack) }}
            style={styles.miniCover}
          />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <TouchableOpacity onPress={() => setFullPlayerOpen(true)}>
            <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 14, fontWeight: '800' }}>
              {currentTrack.title}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigateToArtist(currentTrack.artist, currentTrack.artistBrowseId)}
          >
            <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
              {currentTrack.artist}
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => toggleLike(currentTrack)} style={styles.iconBtn}>
          <Heart
            size={18}
            color={liked ? palette.accent : palette.muted}
            fill={liked ? palette.accent : 'none'}
          />
        </TouchableOpacity>
      </View>

      {/* Center: Controls & Seekbar */}
      <View style={styles.miniCenter}>
        <View style={styles.controlsRow}>
          <TouchableOpacity onPress={toggleShuffle} style={styles.iconBtn}>
            <Shuffle size={16} color={shuffle ? palette.accent : palette.muted} />
          </TouchableOpacity>
          <TouchableOpacity onPress={skipPrev} style={styles.iconBtn}>
            <SkipBack size={20} color={palette.ink} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={togglePlayPause}
            style={[styles.playCircle, { backgroundColor: palette.accent }]}
          >
            {isBuffering ? (
              <ActivityIndicator size="small" color={palette.onAccent} />
            ) : isPlaying ? (
              <Pause size={18} color={palette.onAccent} fill={palette.onAccent} />
            ) : (
              <Play size={18} color={palette.onAccent} fill={palette.onAccent} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={skipNext} style={styles.iconBtn}>
            <SkipForward size={20} color={palette.ink} />
          </TouchableOpacity>
          <TouchableOpacity onPress={cycleRepeat} style={styles.iconBtn}>
            <Repeat
              size={16}
              color={repeatMode !== 'OFF' ? palette.accent : palette.muted}
            />
            {repeatMode === 'ONE' && (
              <Text style={{ color: palette.accent, fontSize: 9, fontWeight: '900', marginLeft: 2 }}>
                1
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.seekRow}>
          <Text style={{ color: palette.muted, fontSize: 11, width: 38, textAlign: 'right' }}>
            {formatMs(positionMs)}
          </Text>
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <input
              type="range"
              min={0}
              max={durationMs || 1000}
              value={positionMs}
              onChange={(e) => seekTo(Number(e.target.value))}
              style={{
                width: '100%',
                accentColor: palette.accent,
                cursor: 'pointer',
                height: 4,
              }}
            />
          </View>
          <Text style={{ color: palette.muted, fontSize: 11, width: 38 }}>
            {formatMs(durationMs)}
          </Text>
        </View>
      </View>

      {/* Right: Mode, Volume, Expand */}
      <View style={styles.miniRight}>
        <TouchableOpacity
          onPress={() => setPlayerMode(playerMode === 'AUDIO' ? 'VIDEO' : 'AUDIO')}
          style={[
            styles.modeBadge,
            {
              backgroundColor: playerMode === 'VIDEO' ? palette.accent : palette.surfaceElevated,
              borderColor: palette.border,
            },
          ]}
        >
          <Text
            style={{
              color: playerMode === 'VIDEO' ? palette.onAccent : palette.ink,
              fontSize: 10,
              fontWeight: '800',
            }}
          >
            {playerMode === 'VIDEO' ? 'VIDEO' : 'SONG'}
          </Text>
        </TouchableOpacity>

        <View style={styles.volumeBox}>
          <Volume2 size={16} color={palette.muted} />
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            style={{ width: 80, marginLeft: 6, accentColor: palette.accent, cursor: 'pointer' }}
          />
        </View>

        <TouchableOpacity onPress={() => setFullPlayerOpen(true)} style={styles.iconBtn}>
          <Maximize2 size={18} color={palette.ink} />
        </TouchableOpacity>
      </View>

      {/* Thin top progress indicator */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          height: 2,
          width: `${progressPct}%` as unknown as number,
          backgroundColor: palette.accent,
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  sidebar: {
    width: 230,
    borderRightWidth: 1,
    paddingTop: 18,
    paddingBottom: 12,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 20,
    gap: 10,
  },
  brandLogo: {
    width: 38,
    height: 38,
    borderRadius: 8,
  },
  navGroup: {
    paddingHorizontal: 10,
    gap: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  divider: {
    height: 1,
    marginVertical: 14,
    marginHorizontal: 14,
  },
  pinnedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
    marginBottom: 4,
  },
  pinnedThumb: {
    width: 34,
    height: 34,
    borderRadius: 6,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginBottom: 4,
    gap: 10,
  },
  trackThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  trackMeta: {
    flex: 1,
  },
  trackActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniPlayer: {
    height: 82,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    position: 'relative',
  },
  miniLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 320,
  },
  miniCover: {
    width: 52,
    height: 52,
    borderRadius: 8,
  },
  miniCenter: {
    flex: 2,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 4,
  },
  playCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 520,
  },
  miniRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    maxWidth: 280,
  },
  modeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  volumeBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
