import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { tauriApi } from '../api/tauriBridge';
import { buildYuriPalette, extractArtworkColor, YuriPalette } from '../theme/yuriTheme';
import {
  AudioNormalizerLevel,
  AudioQuality,
  DiscordRpcConfig,
  DiscordStatusResponse,
  DownloadedTrackEntry,
  EQ_BANDS_HZ,
  getHighResThumbnail,
  LyricLine,
  LyricsDisplayMode,
  LyricsFontScale,
  PersistedStore,
  PlayerMode,
  RepeatMode,
  SearchHistoryEntry,
  StreamResult,
  SubtitleCue,
  VideoQuality,
  YuriArtist,
  YuriPlaylist,
  YuriTrack,
} from '../types/models';

const DEFAULT_STORE: PersistedStore = {
  isMangaLight: false,
  accentColor: '#A6FA04',
  onboardingDone: false,
  selectedArtists: [],
  selectedGenres: [],
  likedTracks: [],
  recentTracks: [],
  playlists: [],
  followedArtists: [],
  searchHistory: [],
  downloadedTracks: [],
  audioQuality: 'HIGH',
  videoQuality: 'P720',
  autoplayEnabled: true,
  skipSilence: false,
  smoothFade: true,
  normalizerLevel: 'OFF',
  copyLyricsEnabled: false,
  lyricsFontScale: 'NORMAL',
  privateSession: false,
  eqEnabled: false,
  eqGainsDb: [0, 0, 0, 0, 0],
  playbackSpeed: 1.0,
  discordConfig: {
    enabled: false,
    token: '',
    onlineStatus: 'online',
    appName: 'YuriMusic',
    applicationId: '',
    showTimestamps: true,
    hideWhenPaused: true,
    showAlbumAndMode: true,
    showCoverAndIcon: true,
    showGetYuriButton: true,
  },
  dailyMixDismissedDay: -1,
};

interface YuriContextValue {
  store: PersistedStore;
  storeLoaded: boolean;
  palette: YuriPalette;
  // Navigation
  activeTab: 'HOME' | 'SEARCH' | 'VIDEOS' | 'LIBRARY' | 'SETTINGS';
  setActiveTab: (tab: 'HOME' | 'SEARCH' | 'VIDEOS' | 'LIBRARY' | 'SETTINGS') => void;
  openPlaylist: YuriPlaylist | null;
  setOpenPlaylist: (pl: YuriPlaylist | null) => void;
  openArtist: YuriArtist | null;
  setOpenArtist: (ar: YuriArtist | null) => void;
  navigateToArtist: (name: string, browseId?: string | null) => Promise<void>;
  navigateToPlaylist: (pl: YuriPlaylist) => Promise<void>;
  // Player state
  queue: YuriTrack[];
  currentIndex: number;
  currentTrack: YuriTrack | null;
  currentStream: StreamResult | null;
  isPlaying: boolean;
  isBuffering: boolean;
  positionMs: number;
  durationMs: number;
  volume: number;
  setVolume: (v: number) => void;
  playerMode: PlayerMode;
  setPlayerMode: (m: PlayerMode) => void;
  shuffle: boolean;
  toggleShuffle: () => void;
  repeatMode: RepeatMode;
  cycleRepeat: () => void;
  fullPlayerOpen: boolean;
  setFullPlayerOpen: (open: boolean) => void;
  nowPlayingOpen: boolean;
  setNowPlayingOpen: (open: boolean) => void;
  artworkTint: string | null;
  proxyVideoUrl: string | null;
  videoRef: React.RefObject<HTMLVideoElement>;
  // Playback actions
  playTrack: (track: YuriTrack, newQueue?: YuriTrack[], index?: number) => Promise<void>;
  togglePlayPause: () => void;
  seekTo: (ms: number) => void;
  skipNext: () => void;
  skipPrev: () => void;
  addToQueue: (track: YuriTrack) => void;
  // Audio tools (A-B Loop & Sleep timer)
  loopA: number | null;
  loopB: number | null;
  setLoopA: (ms: number | null) => void;
  setLoopB: (ms: number | null) => void;
  sleepTimerMinutes: number | null;
  setSleepTimer: (minutes: number | null) => void;
  // Lyrics & Subtitles
  syncedLyrics: LyricLine[];
  plainLyrics: string | null;
  lyricsLoading: boolean;
  lyricsMode: LyricsDisplayMode;
  setLyricsMode: (m: LyricsDisplayMode) => void;
  lyricsTargetLang: string;
  setLyricsTargetLang: (code: string) => void;
  translatedLines: string[] | null;
  videoSubtitles: SubtitleCue[];
  selectedSubtitleIdx: number;
  selectSubtitleTrack: (idx: number) => Promise<void>;
  // Store mutators
  updateStore: (updater: (prev: PersistedStore) => PersistedStore) => void;
  toggleLike: (track: YuriTrack) => void;
  isLiked: (trackId: string) => boolean;
  toggleFollowArtist: (artist: YuriArtist) => void;
  isFollowingArtist: (artistId: string) => boolean;
  createPlaylist: (title: string) => YuriPlaylist;
  addTrackToPlaylist: (playlistId: string, track: YuriTrack) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  deletePlaylist: (playlistId: string) => void;
  togglePinPlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, title: string) => void;
  importPlaylistUrl: (url: string) => Promise<YuriPlaylist | null>;
  addSearchHistory: (entry: Omit<SearchHistoryEntry, 'timestamp'>) => void;
  removeSearchHistory: (key: string) => void;
  clearSearchHistory: () => void;
  downloadTrackOffline: (track: YuriTrack) => Promise<void>;
  removeOfflineDownload: (trackId: string) => Promise<void>;
  downloadingIds: Record<string, boolean>;
  // Discord RPC
  discordStatus: DiscordStatusResponse;
  refreshDiscordStatus: () => Promise<void>;
}

const YuriContext = createContext<YuriContextValue | null>(null);

export const YuriProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<PersistedStore>(DEFAULT_STORE);
  const [storeLoaded, setStoreLoaded] = useState(false);

  const [activeTab, setActiveTab] = useState<'HOME' | 'SEARCH' | 'VIDEOS' | 'LIBRARY' | 'SETTINGS'>('HOME');
  const [openPlaylist, setOpenPlaylist] = useState<YuriPlaylist | null>(null);
  const [openArtist, setOpenArtist] = useState<YuriArtist | null>(null);

  const [queue, setQueue] = useState<YuriTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [currentStream, setCurrentStream] = useState<StreamResult | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [playerMode, setPlayerMode] = useState<PlayerMode>('AUDIO');
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('OFF');
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(true);
  const [artworkTint, setArtworkTint] = useState<string | null>(null);

  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);

  const [syncedLyrics, setSyncedLyrics] = useState<LyricLine[]>([]);
  const [plainLyrics, setPlainLyrics] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsMode, setLyricsMode] = useState<LyricsDisplayMode>('ORIGINAL');
  const [lyricsTargetLang, setLyricsTargetLang] = useState('id');
  const [translatedLines, setTranslatedLines] = useState<string[] | null>(null);

  const [videoSubtitles, setVideoSubtitles] = useState<SubtitleCue[]>([]);
  const [selectedSubtitleIdx, setSelectedSubtitleIdx] = useState(-1);
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>({});
  const [discordStatus, setDiscordStatus] = useState<DiscordStatusResponse>({ state: 'disconnected' });
  const [proxyPort, setProxyPort] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const eqNodesRef = useRef<BiquadFilterNode[]>([]);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sleepTimerRef = useRef<number | null>(null);

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  const palette = useMemo(
    () => buildYuriPalette(store.isMangaLight, store.accentColor),
    [store.isMangaLight, store.accentColor]
  );

  useEffect(() => {
    if (!currentTrack) {
      setArtworkTint(null);
      return;
    }
    let cancelled = false;
    extractArtworkColor(getHighResThumbnail(currentTrack)).then((color) => {
      if (!cancelled) setArtworkTint(color);
    });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id]);

  // Load persisted store and local stream proxy port on mount
  useEffect(() => {
    tauriApi
      .readLocalStore()
      .then((loaded) => {
        if (loaded && typeof loaded === 'object') {
          setStore((prev) => ({
            ...prev,
            ...loaded,
            discordConfig: { ...prev.discordConfig, ...(loaded.discordConfig || {}) },
          }));
        }
      })
      .catch(() => {})
      .finally(() => setStoreLoaded(true));

    let attempts = 0;
    const pollPort = () => {
      tauriApi
        .getStreamProxyPort()
        .then((p) => {
          if (p > 0) setProxyPort(p);
          else if (attempts++ < 10) window.setTimeout(pollPort, 200);
        })
        .catch(() => {});
    };
    pollPort();
  }, []);

  const updateStore = useCallback((updater: (prev: PersistedStore) => PersistedStore) => {
    setStore((prev) => {
      const next = updater(prev);
      tauriApi.writeLocalStore(next).catch(() => {});
      return next;
    });
  }, []);

  // Initialize Web Audio API graph for Parametric EQ + Normalizer + Volume
  const ensureAudioGraph = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const source = ctx.createMediaElementSource(el);
        const filters = EQ_BANDS_HZ.map((freq, idx) => {
          const f = ctx.createBiquadFilter();
          f.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS_HZ.length - 1 ? 'highshelf' : 'peaking';
          f.frequency.value = freq;
          f.Q.value = 1.0;
          f.gain.value = 0;
          return f;
        });
        const gain = ctx.createGain();
        let prev: AudioNode = source;
        for (const f of filters) {
          prev.connect(f);
          prev = f;
        }
        prev.connect(gain);
        gain.connect(ctx.destination);

        audioCtxRef.current = ctx;
        sourceNodeRef.current = source;
        eqNodesRef.current = filters;
        gainNodeRef.current = gain;
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Fallback to native HTML5 audio output if Web Audio API is restricted
    }
  }, []);

  // Apply EQ, Normalizer, Volume, and Playback Speed whenever settings change
  useEffect(() => {
    eqNodesRef.current.forEach((node, idx) => {
      node.gain.value = store.eqEnabled ? store.eqGainsDb[idx] ?? 0 : 0;
    });
    if (gainNodeRef.current) {
      const normBoost =
        store.normalizerLevel === 'LOW'
          ? 1.25
          : store.normalizerLevel === 'MEDIUM'
          ? 1.55
          : store.normalizerLevel === 'HIGH'
          ? 1.9
          : 1.0;
      gainNodeRef.current.gain.value = volume * normBoost;
    }
    if (videoRef.current) {
      videoRef.current.playbackRate = store.playbackSpeed || 1.0;
    }
  }, [store.eqEnabled, store.eqGainsDb, store.normalizerLevel, store.playbackSpeed, volume]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (videoRef.current && !gainNodeRef.current) {
      videoRef.current.volume = clamped;
    }
  }, []);

  // Discord RPC sync
  const refreshDiscordStatus = useCallback(async () => {
    try {
      const st = await tauriApi.getDiscordStatus();
      setDiscordStatus(st);
    } catch {}
  }, []);

  useEffect(() => {
    if (!storeLoaded) return;
    if (store.privateSession || !store.discordConfig.enabled) {
      tauriApi.disconnectDiscord().catch(() => {});
      setDiscordStatus({ state: 'disconnected' });
      return;
    }
    tauriApi
      .updateDiscordPresence({
        config: store.discordConfig,
        track: currentTrack,
        isPlaying,
        positionMs,
        durationMs,
        playerMode,
      })
      .then(() => refreshDiscordStatus())
      .catch(() => {});
  }, [
    storeLoaded,
    store.privateSession,
    store.discordConfig,
    currentTrack?.id,
    isPlaying,
    playerMode,
    refreshDiscordStatus,
  ]);

  // Load lyrics for current track
  const loadLyricsForTrack = useCallback(async (track: YuriTrack, lyricsBrowseId?: string | null) => {
    setLyricsLoading(true);
    setSyncedLyrics([]);
    setPlainLyrics(null);
    setTranslatedLines(null);
    setLyricsMode('ORIGINAL');
    try {
      const res = await tauriApi.getSyncedLyrics(track.title, track.artist, lyricsBrowseId);
      setSyncedLyrics(res.synced || []);
      setPlainLyrics(res.plain || null);
    } catch {
    } finally {
      setLyricsLoading(false);
    }
  }, []);

  // Translate/Romanize lyrics when mode or target language changes
  useEffect(() => {
    if (lyricsMode === 'ORIGINAL') {
      setTranslatedLines(null);
      return;
    }
    const sourceLines =
      syncedLyrics.length > 0
        ? syncedLyrics.map((l) => l.text)
        : plainLyrics
        ? plainLyrics.split('\n')
        : [];
    if (sourceLines.length === 0) return;

    let cancelled = false;
    tauriApi
      .translateLyrics(sourceLines, lyricsMode, lyricsTargetLang)
      .then((res) => {
        if (!cancelled) setTranslatedLines(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lyricsMode, lyricsTargetLang, syncedLyrics, plainLyrics]);

  const playTrack = useCallback(
    async (track: YuriTrack, newQueue?: YuriTrack[], index?: number) => {
      setIsBuffering(true);
      setLoopA(null);
      setLoopB(null);
      setVideoSubtitles([]);
      setSelectedSubtitleIdx(-1);

      if (newQueue) {
        setQueue(newQueue);
        setCurrentIndex(index ?? Math.max(0, newQueue.findIndex((t) => t.id === track.id)));
      } else {
        setQueue((prev) => {
          const existingIdx = prev.findIndex((t) => t.id === track.id);
          if (existingIdx >= 0) {
            setCurrentIndex(existingIdx);
            return prev;
          }
          const next = [...prev, track];
          setCurrentIndex(next.length - 1);
          return next;
        });
      }

      if (!store.privateSession) {
        updateStore((prev) => ({
          ...prev,
          recentTracks: [track, ...prev.recentTracks.filter((t) => t.id !== track.id)].slice(0, 40),
        }));
      }

      try {
        // Check offline download first
        const offline = store.downloadedTracks.find((d) => d.track.id === track.id);
        let mediaUrl: string | null = null;
        let stream: StreamResult | null = null;

        if (offline && playerMode === 'AUDIO') {
          mediaUrl = tauriApi.toAssetUrl(offline.filePath);
        } else {
          let activePort = proxyPort;
          if (!activePort) {
            activePort = await tauriApi.getStreamProxyPort().catch(() => 0);
            if (activePort > 0) setProxyPort(activePort);
          }

          stream = await tauriApi.resolveStreams(track.id, store.audioQuality, store.videoQuality);
          setCurrentStream(stream);

          if (activePort > 0) {
            const modeStr = playerMode === 'VIDEO' ? 'video' : 'audio';
            mediaUrl = `http://127.0.0.1:${activePort}/stream?id=${encodeURIComponent(track.id)}&mode=${modeStr}&aq=${store.audioQuality}&vq=${store.videoQuality}`;
          } else {
            mediaUrl =
              playerMode === 'VIDEO'
                ? stream?.videoUrl || stream?.audioUrl || null
                : stream?.audioUrl || stream?.videoUrl || null;
          }
        }

        if (mediaUrl && videoRef.current) {
          ensureAudioGraph();
          videoRef.current.src = mediaUrl;
          videoRef.current.load();
          videoRef.current.playbackRate = store.playbackSpeed || 1.0;
          await videoRef.current.play().catch(() => {});
          setIsPlaying(!videoRef.current.paused);
        }

        // Fetch Up Next & Lyrics in background
        tauriApi
          .getUpNext(track.id, track.playlistId)
          .then((upNext) => {
            loadLyricsForTrack(track, upNext.lyricsBrowseId);
            if (!newQueue && upNext.tracks.length > 0 && store.autoplayEnabled) {
              setQueue((prev) => {
                const existingIds = new Set(prev.map((t) => t.id));
                const additions = upNext.tracks.filter((t) => !existingIds.has(t.id));
                return [...prev, ...additions];
              });
            }
          })
          .catch(() => loadLyricsForTrack(track, null));
      } catch {
        setIsPlaying(false);
      } finally {
        setIsBuffering(false);
      }
    },
    [
      ensureAudioGraph,
      loadLyricsForTrack,
      playerMode,
      store.audioQuality,
      store.autoplayEnabled,
      store.downloadedTracks,
      store.playbackSpeed,
      store.privateSession,
      store.videoQuality,
      updateStore,
    ]
  );

  // Switch between AUDIO and VIDEO mode seamlessly
  useEffect(() => {
    if (!currentTrack || !videoRef.current) return;
    const url =
      proxyPort > 0
        ? `http://127.0.0.1:${proxyPort}/stream?id=${encodeURIComponent(currentTrack.id)}&mode=${playerMode === 'VIDEO' ? 'video' : 'audio'}&aq=${store.audioQuality}&vq=${store.videoQuality}`
        : playerMode === 'VIDEO'
        ? currentStream?.videoUrl || currentStream?.audioUrl
        : currentStream?.audioUrl || currentStream?.videoUrl;
    if (!url || videoRef.current.src === url) return;
    const pos = videoRef.current.currentTime;
    const wasPlaying = !videoRef.current.paused;
    videoRef.current.src = url;
    videoRef.current.currentTime = pos;
    if (wasPlaying) {
      videoRef.current.play().catch(() => {});
    }
  }, [playerMode, currentStream, currentTrack?.id, proxyPort, store.audioQuality, store.videoQuality]);

  const togglePlayPause = useCallback(() => {
    const el = videoRef.current;
    if (!el || !currentTrack) return;
    ensureAudioGraph();
    if (el.paused) {
      el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, ensureAudioGraph]);

  const seekTo = useCallback((ms: number) => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, ms / 1000);
    setPositionMs(ms);
  }, []);

  const skipNext = useCallback(() => {
    if (queue.length === 0) return;
    if (repeatMode === 'ONE' && currentTrack) {
      seekTo(0);
      videoRef.current?.play().catch(() => {});
      return;
    }
    let nextIdx = currentIndex + 1;
    if (shuffle && queue.length > 1) {
      nextIdx = Math.floor(Math.random() * queue.length);
    } else if (nextIdx >= queue.length) {
      if (repeatMode === 'ALL') nextIdx = 0;
      else return;
    }
    playTrack(queue[nextIdx], queue, nextIdx);
  }, [currentIndex, currentTrack, playTrack, queue, repeatMode, seekTo, shuffle]);

  const skipPrev = useCallback(() => {
    if (positionMs > 4000) {
      seekTo(0);
      return;
    }
    if (queue.length === 0) return;
    const prevIdx = currentIndex - 1 < 0 ? (repeatMode === 'ALL' ? queue.length - 1 : 0) : currentIndex - 1;
    playTrack(queue[prevIdx], queue, prevIdx);
  }, [currentIndex, playTrack, positionMs, queue, repeatMode, seekTo]);

  const addToQueue = useCallback((track: YuriTrack) => {
    setQueue((prev) => (prev.some((t) => t.id === track.id) ? prev : [...prev, track]));
  }, []);

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(
    () => setRepeatMode((r) => (r === 'OFF' ? 'ALL' : r === 'ALL' ? 'ONE' : 'OFF')),
    []
  );

  const setSleepTimer = useCallback((minutes: number | null) => {
    if (sleepTimerRef.current) {
      window.clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
    setSleepTimerMinutes(minutes);
    if (minutes && minutes > 0) {
      sleepTimerRef.current = window.setTimeout(() => {
        if (videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
          setIsPlaying(false);
        }
        setSleepTimerMinutes(null);
      }, minutes * 60_000);
    }
  }, []);

  const selectSubtitleTrack = useCallback(
    async (idx: number) => {
      setSelectedSubtitleIdx(idx);
      if (idx < 0 || !currentStream?.subtitles[idx]) {
        setVideoSubtitles([]);
        return;
      }
      const cues = await tauriApi.fetchVideoSubtitles(currentStream.subtitles[idx].url);
      setVideoSubtitles(cues);
    },
    [currentStream]
  );

  // Navigation helpers
  const navigateToArtist = useCallback(async (name: string, browseId?: string | null) => {
    setOpenPlaylist(null);
    const artist = await tauriApi.getArtistProfile(name, browseId);
    setOpenArtist(artist);
  }, []);

  const navigateToPlaylist = useCallback(async (pl: YuriPlaylist) => {
    setOpenArtist(null);
    if (pl.isLocal || pl.tracks.length > 0) {
      setOpenPlaylist(pl);
    } else {
      const full = await tauriApi.getPlaylistTracks(pl.browseId || pl.id);
      setOpenPlaylist(full || pl);
    }
  }, []);

  // Library mutators
  const isLiked = useCallback(
    (trackId: string) => store.likedTracks.some((t) => t.id === trackId),
    [store.likedTracks]
  );

  const toggleLike = useCallback(
    (track: YuriTrack) => {
      updateStore((prev) => {
        const exists = prev.likedTracks.some((t) => t.id === track.id);
        return {
          ...prev,
          likedTracks: exists
            ? prev.likedTracks.filter((t) => t.id !== track.id)
            : [track, ...prev.likedTracks],
        };
      });
    },
    [updateStore]
  );

  const isFollowingArtist = useCallback(
    (artistId: string) => store.followedArtists.some((a) => a.id === artistId),
    [store.followedArtists]
  );

  const toggleFollowArtist = useCallback(
    (artist: YuriArtist) => {
      updateStore((prev) => {
        const exists = prev.followedArtists.some((a) => a.id === artist.id);
        return {
          ...prev,
          followedArtists: exists
            ? prev.followedArtists.filter((a) => a.id !== artist.id)
            : [artist, ...prev.followedArtists],
        };
      });
    },
    [updateStore]
  );

  const createPlaylist = useCallback(
    (title: string): YuriPlaylist => {
      const now = Date.now();
      const pl: YuriPlaylist = {
        id: `local_${now}`,
        browseId: `local_${now}`,
        title: title.trim() || 'New Playlist',
        subtitle: '0 tracks',
        thumbnailUrl: '',
        tracks: [],
        isLocal: true,
        isPinned: false,
        updatedAt: now,
      };
      updateStore((prev) => ({ ...prev, playlists: [pl, ...prev.playlists] }));
      return pl;
    },
    [updateStore]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: YuriTrack) => {
      updateStore((prev) => ({
        ...prev,
        playlists: prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.tracks.some((t) => t.id === track.id)) return pl;
          const tracks = [...pl.tracks, track];
          return {
            ...pl,
            tracks,
            subtitle: `${tracks.length} tracks`,
            thumbnailUrl: pl.thumbnailUrl || track.thumbnailUrl,
            updatedAt: Date.now(),
          };
        }),
      }));
    },
    [updateStore]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      updateStore((prev) => ({
        ...prev,
        playlists: prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const tracks = pl.tracks.filter((t) => t.id !== trackId);
          return { ...pl, tracks, subtitle: `${tracks.length} tracks`, updatedAt: Date.now() };
        }),
      }));
    },
    [updateStore]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      updateStore((prev) => ({
        ...prev,
        playlists: prev.playlists.filter((p) => p.id !== playlistId),
      }));
      if (openPlaylist?.id === playlistId) setOpenPlaylist(null);
    },
    [openPlaylist?.id, updateStore]
  );

  const togglePinPlaylist = useCallback(
    (playlistId: string) => {
      updateStore((prev) => ({
        ...prev,
        playlists: prev.playlists.map((p) => (p.id === playlistId ? { ...p, isPinned: !p.isPinned } : p)),
      }));
    },
    [updateStore]
  );

  const renamePlaylist = useCallback(
    (playlistId: string, title: string) => {
      updateStore((prev) => ({
        ...prev,
        playlists: prev.playlists.map((p) =>
          p.id === playlistId ? { ...p, title: title.trim() || p.title, updatedAt: Date.now() } : p
        ),
      }));
    },
    [updateStore]
  );

  const importPlaylistUrl = useCallback(
    async (url: string) => {
      const imported = await tauriApi.importPlaylistUrl(url);
      if (imported) {
        updateStore((prev) => ({ ...prev, playlists: [imported, ...prev.playlists] }));
      }
      return imported;
    },
    [updateStore]
  );

  const addSearchHistory = useCallback(
    (entry: Omit<SearchHistoryEntry, 'timestamp'>) => {
      updateStore((prev) => ({
        ...prev,
        searchHistory: [
          { ...entry, timestamp: Date.now() },
          ...prev.searchHistory.filter((h) => h.key !== entry.key),
        ].slice(0, 30),
      }));
    },
    [updateStore]
  );

  const removeSearchHistory = useCallback(
    (key: string) => {
      updateStore((prev) => ({
        ...prev,
        searchHistory: prev.searchHistory.filter((h) => h.key !== key),
      }));
    },
    [updateStore]
  );

  const clearSearchHistory = useCallback(() => {
    updateStore((prev) => ({ ...prev, searchHistory: [] }));
  }, [updateStore]);

  const downloadTrackOffline = useCallback(
    async (track: YuriTrack) => {
      setDownloadingIds((prev) => ({ ...prev, [track.id]: true }));
      try {
        const entry = await tauriApi.downloadTrack(track, store.audioQuality);
        updateStore((prev) => ({
          ...prev,
          downloadedTracks: [entry, ...prev.downloadedTracks.filter((d) => d.track.id !== track.id)],
        }));
      } finally {
        setDownloadingIds((prev) => ({ ...prev, [track.id]: false }));
      }
    },
    [store.audioQuality, updateStore]
  );

  const removeOfflineDownload = useCallback(
    async (trackId: string) => {
      const existing = store.downloadedTracks.find((d) => d.track.id === trackId);
      if (existing) {
        await tauriApi.deleteDownloadedTrack(existing.filePath).catch(() => {});
      }
      updateStore((prev) => ({
        ...prev,
        downloadedTracks: prev.downloadedTracks.filter((d) => d.track.id !== trackId),
      }));
    },
    [store.downloadedTracks, updateStore]
  );

  const proxyVideoUrl = useMemo(() => {
    if (!currentTrack) return null;
    if (proxyPort > 0) {
      return `http://127.0.0.1:${proxyPort}/stream?id=${encodeURIComponent(currentTrack.id)}&mode=video&aq=${store.audioQuality}&vq=${store.videoQuality}`;
    }
    return currentStream?.videoUrl || null;
  }, [currentTrack?.id, proxyPort, store.audioQuality, store.videoQuality, currentStream?.videoUrl]);

  // Sync openPlaylist with store updates
  const syncedOpenPlaylist = useMemo(() => {
    if (!openPlaylist) return null;
    return store.playlists.find((p) => p.id === openPlaylist.id) || openPlaylist;
  }, [openPlaylist, store.playlists]);

  return (
    <YuriContext.Provider
      value={{
        store,
        storeLoaded,
        palette,
        activeTab,
        setActiveTab,
        openPlaylist: syncedOpenPlaylist,
        setOpenPlaylist,
        openArtist,
        setOpenArtist,
        navigateToArtist,
        navigateToPlaylist,
        queue,
        currentIndex,
        currentTrack,
        currentStream,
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
        fullPlayerOpen,
        setFullPlayerOpen,
        nowPlayingOpen,
        setNowPlayingOpen,
        artworkTint,
        proxyVideoUrl,
        videoRef,
        playTrack,
        togglePlayPause,
        seekTo,
        skipNext,
        skipPrev,
        addToQueue,
        loopA,
        loopB,
        setLoopA,
        setLoopB,
        sleepTimerMinutes,
        setSleepTimer,
        syncedLyrics,
        plainLyrics,
        lyricsLoading,
        lyricsMode,
        setLyricsMode,
        lyricsTargetLang,
        setLyricsTargetLang,
        translatedLines,
        videoSubtitles,
        selectedSubtitleIdx,
        selectSubtitleTrack,
        updateStore,
        toggleLike,
        isLiked,
        toggleFollowArtist,
        isFollowingArtist,
        createPlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        deletePlaylist,
        togglePinPlaylist,
        renamePlaylist,
        importPlaylistUrl,
        addSearchHistory,
        removeSearchHistory,
        clearSearchHistory,
        downloadTrackOffline,
        removeOfflineDownload,
        downloadingIds,
        discordStatus,
        refreshDiscordStatus,
      }}
    >
      {/* Hidden/shared HTML5 video/audio element driven by Web Audio API */}
      <video
        ref={videoRef}
        crossOrigin="anonymous"
        style={{ display: 'none' }}
        onTimeUpdate={(e) => {
          const ms = Math.floor(e.currentTarget.currentTime * 1000);
          setPositionMs(ms);
          if (loopA !== null && loopB !== null && loopB > loopA && ms >= loopB) {
            e.currentTarget.currentTime = loopA / 1000;
          }
        }}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur)) setDurationMs(Math.floor(dur * 1000));
        }}
        onEnded={() => skipNext()}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
      {children}
    </YuriContext.Provider>
  );
};

export function useYuri(): YuriContextValue {
  const ctx = useContext(YuriContext);
  if (!ctx) throw new Error('useYuri must be used inside YuriProvider');
  return ctx;
}
