import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { tauriApi } from '../api/tauriBridge';
import { buildYuriPalette, extractArtworkColor, YuriPalette } from '../theme/yuriTheme';
import {
  EQ_BANDS_HZ,
  getHighResThumbnail,
  LyricLine,
  LyricsDisplayMode,
  PersistedStore,
  PlayerMode,
  RepeatMode,
  SearchHistoryEntry,
  StreamResult,
  SubtitleCue,
  YuriArtist,
  YuriPlaylist,
  YuriTrack,
} from '../types/models';

export type AppTab = 'HOME' | 'SEARCH' | 'VIDEOS' | 'LIBRARY' | 'SETTINGS' | 'LYRICS';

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
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  openPlaylist: YuriPlaylist | null;
  setOpenPlaylist: (pl: YuriPlaylist | null) => void;
  openArtist: YuriArtist | null;
  setOpenArtist: (ar: YuriArtist | null) => void;
  navigateToArtist: (name: string, browseId?: string | null) => Promise<void>;
  navigateToPlaylist: (pl: YuriPlaylist) => Promise<void>;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  // Player state
  queue: YuriTrack[];
  currentIndex: number;
  currentTrack: YuriTrack | null;
  currentStream: StreamResult | null;
  isPlaying: boolean;
  isBuffering: boolean;
  useEmbedFallback: boolean;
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
  // Playback actions
  playTrack: (track: YuriTrack, newQueue?: YuriTrack[], index?: number, forceVideo?: boolean) => Promise<void>;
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
  discordStatus: { state: 'disconnected' | 'connecting' | 'connected' | 'error'; detail?: string | null };
  refreshDiscordStatus: () => Promise<void>;
}

const YuriContext = createContext<YuriContextValue | null>(null);

export const YuriProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<PersistedStore>(DEFAULT_STORE);
  const [storeLoaded, setStoreLoaded] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('HOME');
  const [openPlaylist, setOpenPlaylist] = useState<YuriPlaylist | null>(null);
  const [openArtist, setOpenArtist] = useState<YuriArtist | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');

  const [queue, setQueue] = useState<YuriTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [currentStream, setCurrentStream] = useState<StreamResult | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [useEmbedFallback, setUseEmbedFallback] = useState(false);
  const [embedUrl, setEmbedUrl] = useState<string>('');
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
  const [discordStatus, setDiscordStatus] = useState<{
    state: 'disconnected' | 'connecting' | 'connected' | 'error';
    detail?: string | null;
  }>({ state: 'disconnected' });
  const [proxyPort, setProxyPort] = useState<number>(0);

  const [videoSlotRect, setVideoSlotRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    zIndex: number;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const embedRef = useRef<HTMLIFrameElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const eqNodesRef = useRef<BiquadFilterNode[]>([]);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sleepTimerRef = useRef<number | null>(null);
  const skipNextRef = useRef<() => void>(() => {});

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  const palette = useMemo(
    () => buildYuriPalette(store.isMangaLight, store.accentColor),
    [store.isMangaLight, store.accentColor]
  );

  // Extract artwork tint color whenever track changes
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

  // Track active video slot (#yuri-video-slot-full or #yuri-video-slot-panel) when in VIDEO mode
  useEffect(() => {
    if (playerMode !== 'VIDEO' || !currentTrack) {
      setVideoSlotRect(null);
      return;
    }
    let rafId = 0;
    const syncSlot = () => {
      const fullEl = document.getElementById('yuri-video-slot-full');
      const panelEl = document.getElementById('yuri-video-slot-panel');
      const target = fullPlayerOpen ? fullEl : panelEl;
      if (target) {
        const r = target.getBoundingClientRect();
        if (r.width > 10 && r.height > 10) {
          setVideoSlotRect((prev) => {
            const zIndex = fullPlayerOpen ? 100000 : 40;
            if (
              prev &&
              Math.abs(prev.top - r.top) < 1 &&
              Math.abs(prev.left - r.left) < 1 &&
              Math.abs(prev.width - r.width) < 1 &&
              Math.abs(prev.height - r.height) < 1 &&
              prev.zIndex === zIndex
            ) {
              return prev;
            }
            return { top: r.top, left: r.left, width: r.width, height: r.height, zIndex };
          });
        } else {
          setVideoSlotRect(null);
        }
      } else {
        setVideoSlotRect(null);
      }
      rafId = requestAnimationFrame(syncSlot);
    };
    rafId = requestAnimationFrame(syncSlot);
    return () => cancelAnimationFrame(rafId);
  }, [playerMode, fullPlayerOpen, nowPlayingOpen, currentTrack?.id]);

  // Helper to send commands to YouTube Embed IFrame
  const postToEmbed = useCallback((func: string, args: unknown[] = []) => {
    const win = embedRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  }, []);

  // Listen to YouTube Embed IFrame events (infoDelivery -> currentTime, duration, playerState)
  useEffect(() => {
    if (!useEmbedFallback) return;
    const onMessage = (e: MessageEvent) => {
      if (typeof e.data !== 'string' || !e.data.startsWith('{')) return;
      try {
        const data = JSON.parse(e.data);
        if (data.event === 'onReady') {
          postToEmbed('setVolume', [Math.round(volume * 100)]);
          postToEmbed('setPlaybackRate', [store.playbackSpeed || 1.0]);
          postToEmbed('playVideo');
        } else if (data.event === 'infoDelivery' && data.info) {
          if (typeof data.info.currentTime === 'number') {
            const ms = Math.floor(data.info.currentTime * 1000);
            setPositionMs(ms);
            if (loopA !== null && loopB !== null && loopB > loopA && ms >= loopB) {
              postToEmbed('seekTo', [loopA / 1000, true]);
            }
          }
          if (typeof data.info.duration === 'number' && data.info.duration > 0) {
            setDurationMs(Math.floor(data.info.duration * 1000));
          }
          if (typeof data.info.playerState === 'number') {
            if (data.info.playerState === 1) {
              setIsPlaying(true);
              setIsBuffering(false);
            } else if (data.info.playerState === 2) {
              setIsPlaying(false);
            } else if (data.info.playerState === 0) {
              setIsPlaying(false);
              skipNextRef.current();
            } else if (data.info.playerState === 3) {
              setIsBuffering(true);
            }
          }
        }
      } catch {}
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [useEmbedFallback, volume, store.playbackSpeed, loopA, loopB, postToEmbed]);

  // Poll embed listening state so YouTube sends infoDelivery
  useEffect(() => {
    if (!useEmbedFallback || !embedUrl) return;
    const id = window.setInterval(() => {
      const win = embedRef.current?.contentWindow;
      if (win) {
        win.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*');
      }
    }, 800);
    return () => window.clearInterval(id);
  }, [useEmbedFallback, embedUrl]);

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
          else if (attempts++ < 15) window.setTimeout(pollPort, 200);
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
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  // Apply EQ, Normalizer, Volume, and Playback Speed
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
    if (useEmbedFallback) {
      postToEmbed('setPlaybackRate', [store.playbackSpeed || 1.0]);
    }
  }, [
    store.eqEnabled,
    store.eqGainsDb,
    store.normalizerLevel,
    store.playbackSpeed,
    volume,
    useEmbedFallback,
    postToEmbed,
  ]);

  const setVolume = useCallback(
    (v: number) => {
      const clamped = Math.max(0, Math.min(1, v));
      setVolumeState(clamped);
      if (videoRef.current && !gainNodeRef.current) {
        videoRef.current.volume = clamped;
      }
      if (useEmbedFallback) {
        postToEmbed('setVolume', [Math.round(clamped * 100)]);
      }
    },
    [useEmbedFallback, postToEmbed]
  );

  // Discord IPC RPC sync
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

  // Translate/Romanize lyrics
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

  const activateEmbedFallback = useCallback((track: YuriTrack) => {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.removeAttribute('src');
      videoRef.current.load();
    }
    setUseEmbedFallback(true);
    setEmbedUrl(
      `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
        track.id
      )}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&modestbranding=1`
    );
    setDurationMs((track.durationSeconds || 0) * 1000);
    setIsPlaying(true);
    setIsBuffering(false);
  }, []);

  const playTrack = useCallback(
    async (track: YuriTrack, newQueue?: YuriTrack[], index?: number, forceVideo?: boolean) => {
      const targetMode = forceVideo ? 'VIDEO' : playerMode;
      if (forceVideo) setPlayerMode('VIDEO');

      setIsBuffering(true);
      setPositionMs(0);
      setDurationMs((track.durationSeconds || 0) * 1000);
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

      // Fetch Up Next & Lyrics in background immediately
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

      try {
        const offline = store.downloadedTracks.find((d) => d.track.id === track.id);
        let mediaUrl: string | null = null;

        if (offline && targetMode === 'AUDIO') {
          mediaUrl = tauriApi.toAssetUrl(offline.filePath);
          setUseEmbedFallback(false);
          setEmbedUrl('');
        } else {
          let activePort = proxyPort;
          if (!activePort) {
            activePort = await tauriApi.getStreamProxyPort().catch(() => 0);
            if (activePort > 0) setProxyPort(activePort);
          }

          const stream = await tauriApi.resolveStreams(track.id, store.audioQuality, store.videoQuality);
          setCurrentStream(stream);

          const hasStream = Boolean(stream?.audioUrl || stream?.videoUrl);
          if (!hasStream) {
            // Bot-checked / LOGIN_REQUIRED fallback to YouTube IFrame Embed Player
            activateEmbedFallback(track);
            return;
          }

          setUseEmbedFallback(false);
          setEmbedUrl('');

          if (activePort > 0) {
            const modeStr = targetMode === 'VIDEO' ? 'video' : 'audio';
            mediaUrl = `http://127.0.0.1:${activePort}/stream?id=${encodeURIComponent(track.id)}&mode=${modeStr}&aq=${store.audioQuality}&vq=${store.videoQuality}`;
          } else {
            mediaUrl =
              targetMode === 'VIDEO'
                ? stream?.videoUrl || stream?.audioUrl || null
                : stream?.audioUrl || stream?.videoUrl || null;
          }
        }

        if (mediaUrl && videoRef.current) {
          ensureAudioGraph();
          videoRef.current.src = mediaUrl;
          videoRef.current.load();
          videoRef.current.playbackRate = store.playbackSpeed || 1.0;
          await videoRef.current.play();
          setIsPlaying(true);
        } else {
          activateEmbedFallback(track);
        }
      } catch {
        activateEmbedFallback(track);
      } finally {
        setIsBuffering(false);
      }
    },
    [
      activateEmbedFallback,
      ensureAudioGraph,
      loadLyricsForTrack,
      playerMode,
      proxyPort,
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
    if (!currentTrack || !videoRef.current || useEmbedFallback) return;
    const url =
      proxyPort > 0
        ? `http://127.0.0.1:${proxyPort}/stream?id=${encodeURIComponent(currentTrack.id)}&mode=${
            playerMode === 'VIDEO' ? 'video' : 'audio'
          }&aq=${store.audioQuality}&vq=${store.videoQuality}`
        : playerMode === 'VIDEO'
        ? currentStream?.videoUrl || currentStream?.audioUrl
        : currentStream?.audioUrl || currentStream?.videoUrl;
    if (!url || videoRef.current.src === url) return;
    const pos = videoRef.current.currentTime;
    const wasPlaying = !videoRef.current.paused;
    videoRef.current.src = url;
    videoRef.current.load();
    videoRef.current.currentTime = pos;
    if (wasPlaying) {
      videoRef.current.play().catch(() => {});
    }
  }, [playerMode, currentStream, currentTrack?.id, proxyPort, store.audioQuality, store.videoQuality, useEmbedFallback]);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (useEmbedFallback) {
      if (isPlaying) {
        postToEmbed('pauseVideo');
        setIsPlaying(false);
      } else {
        postToEmbed('playVideo');
        setIsPlaying(true);
      }
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    ensureAudioGraph();
    if (el.paused) {
      el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, ensureAudioGraph, isPlaying, postToEmbed, useEmbedFallback]);

  const seekTo = useCallback(
    (ms: number) => {
      setPositionMs(ms);
      if (useEmbedFallback) {
        postToEmbed('seekTo', [Math.max(0, ms / 1000), true]);
        return;
      }
      if (!videoRef.current) return;
      videoRef.current.currentTime = Math.max(0, ms / 1000);
    },
    [postToEmbed, useEmbedFallback]
  );

  const skipNext = useCallback(() => {
    if (queue.length === 0) return;
    if (repeatMode === 'ONE' && currentTrack) {
      seekTo(0);
      if (!useEmbedFallback) videoRef.current?.play().catch(() => {});
      else postToEmbed('playVideo');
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
  }, [currentIndex, currentTrack, playTrack, postToEmbed, queue, repeatMode, seekTo, shuffle, useEmbedFallback]);

  skipNextRef.current = skipNext;

  const skipPrev = useCallback(() => {
    if (positionMs > 4000) {
      seekTo(0);
      return;
    }
    if (queue.length === 0) return;
    const prevIdx =
      currentIndex - 1 < 0 ? (repeatMode === 'ALL' ? queue.length - 1 : 0) : currentIndex - 1;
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

  const setSleepTimer = useCallback(
    (minutes: number | null) => {
      if (sleepTimerRef.current) {
        window.clearTimeout(sleepTimerRef.current);
        sleepTimerRef.current = null;
      }
      setSleepTimerMinutes(minutes);
      if (minutes && minutes > 0) {
        sleepTimerRef.current = window.setTimeout(() => {
          if (useEmbedFallback) {
            postToEmbed('pauseVideo');
          } else if (videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
          }
          setIsPlaying(false);
          setSleepTimerMinutes(null);
        }, minutes * 60_000);
      }
    },
    [postToEmbed, useEmbedFallback]
  );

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
        playlists: prev.playlists.map((p) =>
          p.id === playlistId ? { ...p, isPinned: !p.isPinned } : p
        ),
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

  const syncedOpenPlaylist = useMemo(() => {
    if (!openPlaylist) return null;
    return store.playlists.find((p) => p.id === openPlaylist.id) || openPlaylist;
  }, [openPlaylist, store.playlists]);

  const nativeVideoStyle: React.CSSProperties =
    !useEmbedFallback && playerMode === 'VIDEO' && videoSlotRect
      ? {
          position: 'fixed',
          top: videoSlotRect.top,
          left: videoSlotRect.left,
          width: videoSlotRect.width,
          height: videoSlotRect.height,
          zIndex: videoSlotRect.zIndex,
          borderRadius: 10,
          backgroundColor: '#000',
          objectFit: 'contain',
        }
      : {
          position: 'fixed',
          bottom: 0,
          right: 0,
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: 'none',
        };

  const embedIframeStyle: React.CSSProperties =
    useEmbedFallback && playerMode === 'VIDEO' && videoSlotRect
      ? {
          position: 'fixed',
          top: videoSlotRect.top,
          left: videoSlotRect.left,
          width: videoSlotRect.width,
          height: videoSlotRect.height,
          zIndex: videoSlotRect.zIndex,
          border: 'none',
          borderRadius: 10,
          backgroundColor: '#000',
        }
      : {
          position: 'fixed',
          bottom: 0,
          right: 0,
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: 'none',
          border: 'none',
        };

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
        globalSearchQuery,
        setGlobalSearchQuery,
        queue,
        currentIndex,
        currentTrack,
        currentStream,
        isPlaying,
        isBuffering,
        useEmbedFallback,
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
      {/* Unified Native Video/Audio Element (automatically positioned over active video slot in VIDEO mode) */}
      <video
        ref={videoRef}
        crossOrigin="anonymous"
        playsInline
        style={nativeVideoStyle}
        onTimeUpdate={(e) => {
          if (useEmbedFallback) return;
          const ms = Math.floor(e.currentTarget.currentTime * 1000);
          setPositionMs(ms);
          if (loopA !== null && loopB !== null && loopB > loopA && ms >= loopB) {
            e.currentTarget.currentTime = loopA / 1000;
          }
        }}
        onLoadedMetadata={(e) => {
          if (useEmbedFallback) return;
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur)) setDurationMs(Math.floor(dur * 1000));
        }}
        onError={() => {
          if (currentTrack && !useEmbedFallback) {
            activateEmbedFallback(currentTrack);
          }
        }}
        onEnded={() => {
          if (!useEmbedFallback) skipNext();
        }}
        onPlay={() => {
          if (!useEmbedFallback) setIsPlaying(true);
        }}
        onPause={() => {
          if (!useEmbedFallback) setIsPlaying(false);
        }}
      />

      {/* Unified YouTube IFrame Embed Fallback Player (seamless when direct stream is bot-checked) */}
      {useEmbedFallback && embedUrl ? (
        <iframe
          ref={embedRef}
          src={embedUrl}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          style={embedIframeStyle}
        />
      ) : null}

      {children}
    </YuriContext.Provider>
  );
};

export function useYuri(): YuriContextValue {
  const ctx = useContext(YuriContext);
  if (!ctx) throw new Error('useYuri must be used inside YuriProvider');
  return ctx;
}
