import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Check,
  ChevronLeft,
  Copy,
  Download,
  Heart,
  Home,
  Library,
  ListPlus,
  Maximize2,
  Mic2,
  MoreHorizontal,
  Music,
  PanelRight,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  User,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppTab, useYuri } from '../context/YuriContext';
import { getHighResThumbnail, YuriTrack } from '../types/models';
import launcherIcon from '../assets/ic_yuri_launcher.jpg';

export function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const LikedSongsArt: React.FC<{ size?: number; iconSize?: number; radius?: number }> = ({
  size = 48,
  iconSize = 22,
  radius = 10,
}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: radius,
      background: 'linear-gradient(135deg, #450AF5 0%, #8E8EE5 55%, #C4EFD9 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    }}
  >
    <Heart size={iconSize} color="#FFFFFF" fill="#FFFFFF" />
  </div>
);

export const NowPlayingOverlay: React.FC<{ isPlaying: boolean; accent: string }> = ({
  isPlaying,
  accent,
}) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      backgroundColor: 'rgba(0,0,0,0.48)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      borderRadius: 8,
    }}
  >
    {[10, 16, 12].map((h, i) => (
      <div
        key={i}
        style={{
          width: 3,
          height: isPlaying ? h : 5,
          backgroundColor: accent,
          borderRadius: 2,
          transition: 'height 0.2s ease',
        }}
      />
    ))}
  </div>
);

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
          backgroundColor: elevated ? palette.surfaceContainerHigh : palette.surfaceContainer,
          borderColor: palette.outlineVariant,
          borderWidth: 1,
          borderRadius: 12,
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
          backgroundColor: palette.primaryContainer,
          paddingHorizontal: 9,
          paddingVertical: 3,
          borderRadius: 999,
          alignSelf: 'flex-start',
        },
        style,
      ]}
    >
      <Text
        style={{
          color: palette.onPrimaryContainer,
          fontSize: 10,
          fontWeight: '800',
          letterSpacing: 0.7,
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
  const {
    palette,
    currentTrack,
    isPlaying,
    isLiked,
    toggleLike,
    store,
    downloadTrackOffline,
    removeOfflineDownload,
    downloadingIds,
    addToQueue,
    addTrackToPlaylist,
    createPlaylist,
    playTrack,
    navigateToArtist,
  } = useYuri();

  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentTrack?.id === track.id;
  const liked = isLiked(track.id);
  const isDownloaded = store.downloadedTracks.some((d) => d.track.id === track.id);
  const isDownloading = !!downloadingIds[track.id];

  return (
    <>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.75}
        style={[
          styles.trackRow,
          {
            backgroundColor: isCurrent ? palette.primaryContainer : 'transparent',
            borderRadius: 8,
          },
        ]}
      >
        {typeof index === 'number' && (
          <Text
            style={{
              width: 26,
              textAlign: 'center',
              color: isCurrent ? palette.primary : palette.muted,
              fontSize: 12,
              fontWeight: '700',
            }}
          >
            {index + 1}
          </Text>
        )}
        <View style={{ position: 'relative' }}>
          <Image
            source={{ uri: getHighResThumbnail(track) }}
            style={[styles.trackThumb, { backgroundColor: palette.surfaceContainerHigh }]}
          />
          {isCurrent && <NowPlayingOverlay isPlaying={isPlaying} accent={palette.primary} />}
        </View>

        <View style={styles.trackMeta}>
          <Text
            numberOfLines={1}
            style={{
              color: isCurrent ? palette.primary : palette.ink,
              fontSize: 14,
              fontWeight: '700',
            }}
          >
            {track.title}
          </Text>
          <TouchableOpacity disabled={!onArtistPress} onPress={onArtistPress} activeOpacity={0.7}>
            <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
              {track.artist}
              {track.album ? ` • ${track.album}` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.trackActions}>
          {isDownloaded ? (
            <View style={[styles.badgeCircle, { backgroundColor: palette.primaryContainer }]}>
              <Check size={12} color={palette.primary} />
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => downloadTrackOffline(track)}
              style={styles.iconBtn}
              disabled={isDownloading}
            >
              {isDownloading ? (
                <ActivityIndicator size="small" color={palette.primary} />
              ) : (
                <Download size={15} color={palette.muted} />
              )}
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => toggleLike(track)} style={styles.iconBtn}>
            <Heart
              size={15}
              color={liked ? palette.primary : palette.muted}
              fill={liked ? palette.primary : 'none'}
            />
          </TouchableOpacity>
          {rightExtra}
          {track.durationText ? (
            <Text style={{ color: palette.muted, fontSize: 12, minWidth: 38, textAlign: 'right' }}>
              {track.durationText}
            </Text>
          ) : null}
          <TouchableOpacity onPress={() => setMenuOpen(true)} style={styles.iconBtn}>
            <MoreHorizontal size={16} color={palette.muted} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      {/* Spotify PC Track Options Modal Menu */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setMenuOpen(false)}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.contextCard,
              { backgroundColor: palette.surfaceContainerHigh, borderColor: palette.outlineVariant },
            ]}
          >
            <View style={styles.contextHeader}>
              <Image source={{ uri: getHighResThumbnail(track) }} style={{ width: 42, height: 42, borderRadius: 6 }} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 14, fontWeight: '800' }}>
                  {track.title}
                </Text>
                <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12 }}>
                  {track.artist}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setMenuOpen(false)}>
                <X size={18} color={palette.muted} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => {
                (onAddToQueue || (() => addToQueue(track)))();
                setMenuOpen(false);
              }}
              style={styles.contextItem}
            >
              <ListPlus size={16} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600', marginLeft: 12 }}>
                Add to queue
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                playTrack(track, undefined, undefined, true);
                setMenuOpen(false);
              }}
              style={styles.contextItem}
            >
              <Video size={16} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600', marginLeft: 12 }}>
                Watch music video
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                toggleLike(track);
                setMenuOpen(false);
              }}
              style={styles.contextItem}
            >
              <Heart size={16} color={liked ? palette.primary : palette.ink} fill={liked ? palette.primary : 'none'} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600', marginLeft: 12 }}>
                {liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                if (isDownloaded) removeOfflineDownload(track.id);
                else downloadTrackOffline(track);
                setMenuOpen(false);
              }}
              style={styles.contextItem}
            >
              <Download size={16} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600', marginLeft: 12 }}>
                {isDownloaded ? 'Remove offline download' : 'Download for offline'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setMenuOpen(false);
                navigateToArtist(track.artist, track.artistBrowseId);
              }}
              style={styles.contextItem}
            >
              <User size={16} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600', marginLeft: 12 }}>
                Go to artist
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                navigator.clipboard?.writeText(`https://music.youtube.com/watch?v=${track.id}`).catch(() => {});
                setMenuOpen(false);
              }}
              style={styles.contextItem}
            >
              <Copy size={16} color={palette.ink} />
              <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '600', marginLeft: 12 }}>
                Copy YouTube Music link
              </Text>
            </TouchableOpacity>

            <View style={{ height: 1, backgroundColor: palette.outlineVariant, marginVertical: 6 }} />
            <Text style={{ color: palette.muted, fontSize: 11, fontWeight: '800', paddingHorizontal: 10, marginBottom: 4 }}>
              ADD TO PLAYLIST
            </Text>
            <ScrollView style={{ maxHeight: 140 }}>
              <TouchableOpacity
                onPress={() => {
                  const pl = createPlaylist(track.title.slice(0, 24));
                  addTrackToPlaylist(pl.id, track);
                  setMenuOpen(false);
                }}
                style={styles.contextItem}
              >
                <Plus size={16} color={palette.primary} />
                <Text style={{ color: palette.primary, fontSize: 13, fontWeight: '700', marginLeft: 12 }}>
                  New playlist with this song
                </Text>
              </TouchableOpacity>
              {store.playlists.map((pl) => (
                <TouchableOpacity
                  key={pl.id}
                  onPress={() => {
                    addTrackToPlaylist(pl.id, track);
                    setMenuOpen(false);
                  }}
                  style={styles.contextItem}
                >
                  <Music size={15} color={palette.muted} />
                  <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, marginLeft: 12 }}>
                    {pl.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

export const TopBar: React.FC = () => {
  const {
    palette,
    activeTab,
    setActiveTab,
    openArtist,
    openPlaylist,
    setOpenArtist,
    setOpenPlaylist,
    globalSearchQuery,
    setGlobalSearchQuery,
    store,
    updateStore,
  } = useYuri();
  const [draftSearch, setDraftSearch] = useState(globalSearchQuery);
  const canGoBack = Boolean(openArtist || openPlaylist || activeTab === 'LYRICS');

  const goTab = (tab: AppTab) => {
    setOpenArtist(null);
    setOpenPlaylist(null);
    setActiveTab(tab);
  };

  return (
    <View style={[styles.spotifyHeader, { backgroundColor: palette.background }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <TouchableOpacity onPress={() => goTab('HOME')}>
          <Image source={{ uri: launcherIcon }} style={{ width: 32, height: 32, borderRadius: 16 }} />
        </TouchableOpacity>
        {canGoBack && (
          <TouchableOpacity
            onPress={() => {
              if (activeTab === 'LYRICS') {
                setActiveTab('HOME');
              } else {
                setOpenArtist(null);
                setOpenPlaylist(null);
              }
            }}
            style={[styles.circleIconBtn, { backgroundColor: palette.surfaceContainerHigh }]}
          >
            <ChevronLeft size={18} color={palette.ink} />
          </TouchableOpacity>
        )}
      </View>

      {/* Spotify PC Center: Home circle + Real Interactive Search Pill */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          flex: 1,
          maxWidth: 540,
          marginHorizontal: 16,
        }}
      >
        <TouchableOpacity
          onPress={() => goTab('HOME')}
          style={[styles.homeCircleBtn, { backgroundColor: palette.surfaceContainerHigh }]}
        >
          <Home size={20} color={activeTab === 'HOME' ? palette.ink : palette.muted} />
        </TouchableOpacity>

        <View
          style={[
            styles.globalSearchPill,
            {
              backgroundColor: palette.surfaceContainerHigh,
              borderColor: activeTab === 'SEARCH' ? palette.ink : 'transparent',
              borderWidth: 1,
            },
          ]}
        >
          <Search size={18} color={palette.muted} />
          <TextInput
            value={draftSearch}
            onFocus={() => goTab('SEARCH')}
            onChangeText={(txt: string) => {
              setDraftSearch(txt);
              if (activeTab !== 'SEARCH') goTab('SEARCH');
            }}
            onSubmitEditing={() => {
              goTab('SEARCH');
              setGlobalSearchQuery(draftSearch);
            }}
            placeholder="What do you want to play?"
            placeholderTextColor={palette.muted}
            style={{
              flex: 1,
              marginLeft: 10,
              color: palette.ink,
              fontSize: 13,
              fontWeight: '600',
              outlineStyle: 'none' as unknown as undefined,
            }}
          />
          {draftSearch.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setDraftSearch('');
                setGlobalSearchQuery('');
              }}
            >
              <X size={16} color={palette.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {store.privateSession && <BrutalistSticker label="PRIVATE" />}
        <TouchableOpacity
          onPress={() => goTab('VIDEOS')}
          style={[
            styles.m3Chip,
            {
              backgroundColor:
                activeTab === 'VIDEOS' ? palette.primary : palette.surfaceContainerHigh,
            },
          ]}
        >
          <Text
            style={{
              color: activeTab === 'VIDEOS' ? palette.onPrimary : palette.ink,
              fontSize: 12,
              fontWeight: '700',
            }}
          >
            Videos
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => updateStore((p) => ({ ...p, isMangaLight: !p.isMangaLight }))}
          style={[styles.m3Chip, { backgroundColor: palette.surfaceContainerHigh }]}
        >
          <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '700' }}>
            {store.isMangaLight ? 'Light' : 'Dark'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => goTab('SETTINGS')}
          style={[styles.circleIconBtn, { backgroundColor: palette.surfaceContainerHigh }]}
        >
          <Settings size={16} color={activeTab === 'SETTINGS' ? palette.primary : palette.ink} />
        </TouchableOpacity>
      </View>
    </View>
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
    createPlaylist,
  } = useYuri();

  const handleTab = (tab: AppTab) => {
    setOpenArtist(null);
    setOpenPlaylist(null);
    setActiveTab(tab);
  };

  return (
    <View style={styles.sidebarShell}>
      <View
        style={[
          styles.sidebarCard,
          { flex: 1, backgroundColor: palette.surfaceContainerLow, paddingBottom: 8 },
        ]}
      >
        <View style={styles.libHeader}>
          <TouchableOpacity
            onPress={() => handleTab('LIBRARY')}
            style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
          >
            <Library size={18} color={activeTab === 'LIBRARY' ? palette.primary : palette.muted} />
            <Text
              style={{
                color: activeTab === 'LIBRARY' ? palette.primary : palette.ink,
                fontSize: 14,
                fontWeight: '800',
                marginLeft: 10,
              }}
            >
              Your Library
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              const pl = createPlaylist(`My Playlist #${store.playlists.length + 1}`);
              navigateToPlaylist(pl);
            }}
            style={[styles.circleIconBtn, { backgroundColor: palette.surfaceContainerHigh }]}
          >
            <Plus size={16} color={palette.ink} />
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <TouchableOpacity
            onPress={() => handleTab('LIBRARY')}
            style={[styles.libRow, { backgroundColor: palette.surfaceContainer }]}
          >
            <LikedSongsArt size={44} iconSize={18} radius={6} />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '700' }}>
                Liked Songs
              </Text>
              <Text style={{ color: palette.muted, fontSize: 11 }}>
                Playlist • {store.likedTracks.length} songs
              </Text>
            </View>
          </TouchableOpacity>

          {store.downloadedTracks.length > 0 && (
            <TouchableOpacity onPress={() => handleTab('LIBRARY')} style={styles.libRow}>
              <View
                style={[
                  styles.pinnedThumb,
                  {
                    backgroundColor: palette.primaryContainer,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
              >
                <Download size={16} color={palette.primary} />
              </View>
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                  Offline Downloads
                </Text>
                <Text style={{ color: palette.muted, fontSize: 11 }}>
                  {store.downloadedTracks.length} tracks
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {store.playlists.map((pl) => (
            <TouchableOpacity
              key={pl.id}
              onPress={() => navigateToPlaylist(pl)}
              style={styles.libRow}
            >
              {pl.thumbnailUrl ? (
                <Image source={{ uri: pl.thumbnailUrl }} style={styles.pinnedThumb} />
              ) : (
                <View
                  style={[
                    styles.pinnedThumb,
                    {
                      backgroundColor: palette.surfaceContainerHigh,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                  ]}
                >
                  <Music size={15} color={palette.muted} />
                </View>
              )}
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '600' }}>
                  {pl.title}
                </Text>
                <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
                  {pl.isPinned ? 'Pinned • ' : ''}
                  {pl.tracks.length} songs
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  );
};

export const NowPlayingPanel: React.FC = () => {
  const {
    palette,
    currentTrack,
    queue,
    currentIndex,
    playTrack,
    syncedLyrics,
    positionMs,
    playerMode,
    setPlayerMode,
    setFullPlayerOpen,
    setActiveTab,
    navigateToArtist,
    artworkTint,
  } = useYuri();

  if (!currentTrack) return null;

  const activeLyricIdx = syncedLyrics.findIndex((l, i) => {
    const next = syncedLyrics[i + 1];
    return positionMs >= l.timeMs && (!next || positionMs < next.timeMs);
  });
  const upcoming = queue.slice(currentIndex + 1, currentIndex + 6);

  return (
    <View style={[styles.nowPlayingPanel, { backgroundColor: palette.surfaceContainerLow }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 14, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '800' }}>Now Playing</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <TouchableOpacity
              onPress={() => setPlayerMode(playerMode === 'AUDIO' ? 'VIDEO' : 'AUDIO')}
              style={[
                styles.modeBadge,
                {
                  backgroundColor:
                    playerMode === 'VIDEO' ? palette.primary : palette.surfaceContainerHigh,
                  borderColor: 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  color: playerMode === 'VIDEO' ? palette.onPrimary : palette.ink,
                  fontSize: 10,
                  fontWeight: '800',
                }}
              >
                {playerMode === 'VIDEO' ? 'Switch to audio' : 'Switch to video'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setFullPlayerOpen(true)} style={{ padding: 4 }}>
              <Maximize2 size={14} color={palette.muted} />
            </TouchableOpacity>
          </View>
        </View>

        <View
          style={{
            borderRadius: 12,
            overflow: 'hidden',
            backgroundColor: artworkTint || palette.surfaceContainerHigh,
            padding: 10,
          }}
        >
          {playerMode === 'VIDEO' ? (
            <div
              id="yuri-video-slot-panel"
              style={{
                width: '100%',
                aspectRatio: '16 / 9',
                borderRadius: 8,
                backgroundColor: '#000',
              }}
            />
          ) : (
            <Image
              source={{ uri: getHighResThumbnail(currentTrack) }}
              style={{ width: '100%', aspectRatio: 1, borderRadius: 8 }}
            />
          )}
          <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '900', marginTop: 10 }}>
            {currentTrack.title}
          </Text>
          <TouchableOpacity onPress={() => navigateToArtist(currentTrack.artist, currentTrack.artistBrowseId)}>
            <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13, marginTop: 2 }}>
              {currentTrack.artist}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Synced Lyrics Preview */}
        {syncedLyrics.length > 0 && (
          <TouchableOpacity
            onPress={() => setActiveTab('LYRICS')}
            style={[styles.npCard, { backgroundColor: palette.surfaceContainer }]}
          >
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '800', marginBottom: 6 }}>
              LIVE LYRICS • CLICK TO OPEN
            </Text>
            <Text numberOfLines={3} style={{ color: palette.ink, fontSize: 14, fontWeight: '700', lineHeight: 20 }}>
              {activeLyricIdx >= 0 ? syncedLyrics[activeLyricIdx].text : syncedLyrics[0].text}
            </Text>
          </TouchableOpacity>
        )}

        {/* Next in Queue */}
        {upcoming.length > 0 && (
          <View style={[styles.npCard, { backgroundColor: palette.surfaceContainer }]}>
            <Text style={{ color: palette.muted, fontSize: 11, fontWeight: '800', marginBottom: 8 }}>
              NEXT IN QUEUE
            </Text>
            {upcoming.map((t, idx) => (
              <TouchableOpacity
                key={`${t.id}_${idx}`}
                onPress={() => playTrack(t, queue, currentIndex + 1 + idx)}
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 10 }}
              >
                <Image source={{ uri: getHighResThumbnail(t) }} style={{ width: 38, height: 38, borderRadius: 6 }} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 12, fontWeight: '700' }}>
                    {t.title}
                  </Text>
                  <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
                    {t.artist}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

export const MobileBottomNav: React.FC = () => {
  const { palette, activeTab, setActiveTab, setOpenArtist, setOpenPlaylist } = useYuri();
  const items: { key: AppTab; label: string; icon: (a: boolean) => React.ReactNode }[] = [
    { key: 'HOME', label: 'Home', icon: (a) => <Home size={20} color={a ? palette.primary : palette.muted} /> },
    { key: 'SEARCH', label: 'Search', icon: (a) => <Search size={20} color={a ? palette.primary : palette.muted} /> },
    { key: 'VIDEOS', label: 'Videos', icon: (a) => <Video size={20} color={a ? palette.primary : palette.muted} /> },
    { key: 'LIBRARY', label: 'Library', icon: (a) => <Library size={20} color={a ? palette.primary : palette.muted} /> },
  ];

  return (
    <View
      style={[
        styles.mobileNav,
        { backgroundColor: palette.surfaceContainerLow, borderTopColor: palette.outlineVariant },
      ]}
    >
      {items.map((it) => {
        const active = activeTab === it.key;
        return (
          <TouchableOpacity
            key={it.key}
            onPress={() => {
              setOpenArtist(null);
              setOpenPlaylist(null);
              setActiveTab(it.key);
            }}
            style={styles.mobileNavItem}
          >
            <View
              style={[
                styles.mobileNavPill,
                { backgroundColor: active ? palette.primaryContainer : 'transparent' },
              ]}
            >
              {it.icon(active)}
            </View>
            <Text style={{ color: active ? palette.ink : palette.muted, fontSize: 11, fontWeight: active ? '800' : '600', marginTop: 2 }}>
              {it.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export const MiniPlayerBar: React.FC<{ isMobile?: boolean }> = ({ isMobile }) => {
  const {
    palette,
    activeTab,
    setActiveTab,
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
    nowPlayingOpen,
    setNowPlayingOpen,
    navigateToArtist,
  } = useYuri();

  if (!currentTrack) {
    return (
      <View
        style={[
          styles.miniPlayer,
          { backgroundColor: palette.background, justifyContent: 'center', height: isMobile ? 54 : 74 },
        ]}
      >
        <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '600' }}>
          Pick a track to start listening on YuriMusic
        </Text>
      </View>
    );
  }

  const liked = isLiked(currentTrack.id);
  const progressPct = durationMs > 0 ? Math.min(100, (positionMs / durationMs) * 100) : 0;

  if (isMobile) {
    return (
      <TouchableOpacity
        onPress={() => setFullPlayerOpen(true)}
        activeOpacity={0.9}
        style={[
          styles.mobileMiniPlayer,
          { backgroundColor: palette.surfaceContainerHigh, borderColor: palette.outlineVariant },
        ]}
      >
        <Image source={{ uri: getHighResThumbnail(currentTrack) }} style={{ width: 44, height: 44, borderRadius: 8 }} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 13, fontWeight: '800' }}>
            {currentTrack.title}
          </Text>
          <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
            {currentTrack.artist}
          </Text>
        </View>
        <TouchableOpacity onPress={() => toggleLike(currentTrack)} style={{ padding: 8 }}>
          <Heart size={18} color={liked ? palette.primary : palette.muted} fill={liked ? palette.primary : 'none'} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={togglePlayPause}
          style={[styles.playCircle, { backgroundColor: palette.primary }]}
        >
          {isPlaying ? (
            <Pause size={16} color={palette.onPrimary} fill={palette.onPrimary} />
          ) : (
            <Play size={16} color={palette.onPrimary} fill={palette.onPrimary} />
          )}
        </TouchableOpacity>
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 8,
            right: 8,
            height: 2,
            backgroundColor: palette.outlineVariant,
            borderRadius: 2,
            overflow: 'hidden',
          }}
        >
          <View style={{ height: 2, width: `${progressPct}%` as unknown as number, backgroundColor: palette.primary }} />
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.miniPlayer, { backgroundColor: palette.background }]}>
      {/* Left: Track info */}
      <View style={styles.miniLeft}>
        <TouchableOpacity onPress={() => setFullPlayerOpen(true)} activeOpacity={0.8}>
          <Image source={{ uri: getHighResThumbnail(currentTrack) }} style={styles.miniCover} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <TouchableOpacity onPress={() => setFullPlayerOpen(true)}>
            <Text numberOfLines={1} style={{ color: palette.ink, fontSize: 14, fontWeight: '800' }}>
              {currentTrack.title}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigateToArtist(currentTrack.artist, currentTrack.artistBrowseId)}>
            <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
              {currentTrack.artist}
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => toggleLike(currentTrack)} style={styles.iconBtn}>
          <Heart
            size={18}
            color={liked ? palette.primary : palette.muted}
            fill={liked ? palette.primary : 'none'}
          />
        </TouchableOpacity>
      </View>

      {/* Center: Spotify PC Controls */}
      <View style={styles.miniCenter}>
        <View style={styles.controlsRow}>
          <TouchableOpacity onPress={toggleShuffle} style={styles.iconBtn}>
            <Shuffle size={16} color={shuffle ? palette.primary : palette.muted} />
          </TouchableOpacity>
          <TouchableOpacity onPress={skipPrev} style={styles.iconBtn}>
            <SkipBack size={20} color={palette.ink} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={togglePlayPause}
            style={[styles.playCircle, { backgroundColor: palette.primary }]}
          >
            {isBuffering ? (
              <ActivityIndicator size="small" color={palette.onPrimary} />
            ) : isPlaying ? (
              <Pause size={18} color={palette.onPrimary} fill={palette.onPrimary} />
            ) : (
              <Play size={18} color={palette.onPrimary} fill={palette.onPrimary} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={skipNext} style={styles.iconBtn}>
            <SkipForward size={20} color={palette.ink} />
          </TouchableOpacity>
          <TouchableOpacity onPress={cycleRepeat} style={styles.iconBtn}>
            <Repeat size={16} color={repeatMode !== 'OFF' ? palette.primary : palette.muted} />
            {repeatMode === 'ONE' && (
              <Text style={{ color: palette.primary, fontSize: 9, fontWeight: '900', marginLeft: 2 }}>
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
                accentColor: palette.primary,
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

      {/* Right: Lyrics Mic, Now Playing toggle, Mode, Volume, Expand */}
      <View style={styles.miniRight}>
        <TouchableOpacity
          onPress={() => setActiveTab(activeTab === 'LYRICS' ? 'HOME' : 'LYRICS')}
          style={styles.iconBtn}
        >
          <Mic2 size={17} color={activeTab === 'LYRICS' ? palette.primary : palette.muted} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setNowPlayingOpen(!nowPlayingOpen)}
          style={styles.iconBtn}
        >
          <PanelRight size={17} color={nowPlayingOpen ? palette.primary : palette.muted} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setPlayerMode(playerMode === 'AUDIO' ? 'VIDEO' : 'AUDIO')}
          style={[
            styles.modeBadge,
            {
              backgroundColor: playerMode === 'VIDEO' ? palette.primaryContainer : palette.surfaceContainerHigh,
              borderColor: playerMode === 'VIDEO' ? palette.primary : palette.outlineVariant,
            },
          ]}
        >
          <Text
            style={{
              color: playerMode === 'VIDEO' ? palette.onPrimaryContainer : palette.ink,
              fontSize: 10,
              fontWeight: '800',
            }}
          >
            {playerMode === 'VIDEO' ? 'VIDEO' : 'SONG'}
          </Text>
        </TouchableOpacity>

        <View style={styles.volumeBox}>
          <TouchableOpacity onPress={() => setVolume(volume > 0 ? 0 : 0.85)} style={{ padding: 2 }}>
            {volume === 0 ? (
              <VolumeX size={16} color={palette.muted} />
            ) : (
              <Volume2 size={16} color={palette.muted} />
            )}
          </TouchableOpacity>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            style={{ width: 72, marginLeft: 4, accentColor: palette.primary, cursor: 'pointer' }}
          />
        </View>

        <TouchableOpacity onPress={() => setFullPlayerOpen(true)} style={styles.iconBtn}>
          <Maximize2 size={17} color={palette.ink} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sidebarShell: {
    width: 280,
    gap: 8,
    paddingLeft: 8,
  },
  spotifyHeader: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  homeCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  globalSearchPill: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  sidebarCard: {
    borderRadius: 12,
    padding: 12,
  },
  libHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  circleIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 10,
    marginBottom: 4,
  },
  pinnedThumb: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  m3Chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  nowPlayingPanel: {
    width: 300,
    borderRadius: 12,
    marginRight: 8,
    overflow: 'hidden',
  },
  npCard: {
    borderRadius: 10,
    padding: 12,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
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
    gap: 4,
  },
  badgeCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  contextCard: {
    width: 340,
    maxWidth: '95%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  contextHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 10,
  },
  contextItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  miniPlayer: {
    height: 84,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  miniLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 320,
  },
  miniCover: {
    width: 54,
    height: 54,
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
    width: 36,
    height: 36,
    borderRadius: 18,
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
    gap: 8,
    maxWidth: 330,
  },
  modeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  volumeBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mobileMiniPlayer: {
    marginHorizontal: 8,
    marginBottom: 6,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  mobileNav: {
    height: 64,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  mobileNavItem: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileNavPill: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 16,
  },
});
