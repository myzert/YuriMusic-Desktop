import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import type {
  AudioQuality,
  DiscordRpcConfig,
  DiscordStatusResponse,
  DownloadedTrackEntry,
  HomeShelf,
  LyricsResponse,
  PersistedStore,
  SearchFilter,
  SearchResults,
  StreamResult,
  SubtitleCue,
  UpNextResult,
  VideoQuality,
  YuriArtist,
  YuriPlaylist,
  YuriTrack,
} from '../types/models';

export const tauriApi = {
  getStreamProxyPort: () => invoke<number>('get_stream_proxy_port'),

  fetchHome: (artists: string[], genres: string[]) =>
    invoke<HomeShelf[]>('fetch_home', { artists, genres }),

  fetchVideoHome: (query: string, isMv: boolean) =>
    invoke<YuriTrack[]>('fetch_video_home', { query, isMv }),

  searchMusic: (query: string, filter: SearchFilter) =>
    invoke<SearchResults>('search_music', { query, filter }),

  getSearchSuggestions: (query: string) =>
    invoke<string[]>('get_search_suggestions', { query }),

  getArtistProfile: (artistName: string, browseId?: string | null) =>
    invoke<YuriArtist>('get_artist_profile', { artistName, browseId: browseId ?? null }),

  getPlaylistTracks: (browseId: string) =>
    invoke<YuriPlaylist | null>('get_playlist_tracks', { browseId }),

  getUpNext: (videoId: string, playlistId?: string | null) =>
    invoke<UpNextResult>('get_up_next', { videoId, playlistId: playlistId ?? null }),

  resolveStreams: (videoId: string, audioQuality: AudioQuality, videoQuality: VideoQuality) =>
    invoke<StreamResult | null>('resolve_streams', { videoId, audioQuality, videoQuality }),

  fetchVideoSubtitles: (url: string) =>
    invoke<SubtitleCue[]>('fetch_video_subtitles', { url }),

  getSyncedLyrics: (title: string, artist: string, lyricsBrowseId?: string | null) =>
    invoke<LyricsResponse>('get_synced_lyrics', {
      title,
      artist,
      lyricsBrowseId: lyricsBrowseId ?? null,
    }),

  translateLyrics: (lines: string[], mode: string, targetLang: string) =>
    invoke<string[]>('translate_lyrics', { lines, mode, targetLang }),

  importPlaylistUrl: (url: string) =>
    invoke<YuriPlaylist | null>('import_playlist_url', { url }),

  verifyDiscordToken: (token: string) =>
    invoke<string>('verify_discord_token', { token }),

  updateDiscordPresence: (params: {
    config: DiscordRpcConfig;
    track: YuriTrack | null;
    isPlaying: boolean;
    positionMs: number;
    durationMs: number;
    playerMode: string;
  }) => invoke<void>('update_discord_presence', params),

  getDiscordStatus: () => invoke<DiscordStatusResponse>('get_discord_status'),

  disconnectDiscord: () => invoke<void>('disconnect_discord'),

  readLocalStore: () => invoke<Partial<PersistedStore>>('read_local_store'),

  writeLocalStore: (data: PersistedStore) => invoke<void>('write_local_store', { data }),

  downloadTrack: (track: YuriTrack, quality: AudioQuality) =>
    invoke<DownloadedTrackEntry>('download_track', { track, quality }),

  deleteDownloadedTrack: (filePath: string) =>
    invoke<void>('delete_downloaded_track', { filePath }),

  toAssetUrl: (filePath: string) => convertFileSrc(filePath),
};
