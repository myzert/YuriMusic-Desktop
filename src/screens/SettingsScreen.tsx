import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { open } from '@tauri-apps/plugin-shell';
import { Check, ExternalLink, ShieldAlert } from 'lucide-react';
import { tauriApi } from '../api/tauriBridge';
import { BrutalistBox, BrutalistSticker } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import { ACCENT_COLOR_PRESETS } from '../theme/yuriTheme';
import { AudioNormalizerLevel, AudioQuality, LyricsFontScale, VideoQuality } from '../types/models';

export const SettingsScreen: React.FC = () => {
  const { palette, store, updateStore, discordStatus, refreshDiscordStatus } = useYuri();
  const [customHex, setCustomHex] = useState(store.accentColor);
  const [tokenVerifyMsg, setTokenVerifyMsg] = useState<string | null>(null);

  const toggle = (label: string, value: boolean, onToggle: () => void, desc?: string) => (
    <TouchableOpacity
      onPress={onToggle}
      style={[styles.row, { borderBottomColor: palette.border }]}
    >
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700' }}>{label}</Text>
        {desc && <Text style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>{desc}</Text>}
      </View>
      <View
        style={[
          styles.pillToggle,
          {
            backgroundColor: value ? palette.accent : palette.surfaceElevated,
            borderColor: value ? palette.accent : palette.border,
          },
        ]}
      >
        <Text style={{ color: value ? palette.onAccent : palette.muted, fontSize: 11, fontWeight: '800' }}>
          {value ? 'ON' : 'OFF'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const verifyDiscord = async () => {
    setTokenVerifyMsg('Connecting to Discord IPC...');
    try {
      const username = await tauriApi.verifyDiscordToken(store.discordConfig.applicationId);
      setTokenVerifyMsg(`Connected via Discord IPC (${username})`);
      refreshDiscordStatus();
    } catch (e) {
      setTokenVerifyMsg(String(e));
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.container}
    >
      <Text style={{ color: palette.ink, fontSize: 26, fontWeight: '900', marginBottom: 18 }}>
        Settings
      </Text>

      {/* Appearance */}
      <Text style={styles.sectionTitle(palette.accent)}>APPEARANCE</Text>
      <BrutalistBox style={styles.card}>
        {toggle(
          'Manga Paper Light Mode',
          store.isMangaLight,
          () => updateStore((p) => ({ ...p, isMangaLight: !p.isMangaLight })),
          'Switch between dark screentone and crisp manga paper'
        )}

        <View style={{ padding: 14 }}>
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700', marginBottom: 10 }}>
            Accent Color
          </Text>
          <View style={styles.swatchRow}>
            {ACCENT_COLOR_PRESETS.map((c) => {
              const active = store.accentColor.toUpperCase() === c.hex.toUpperCase();
              return (
                <TouchableOpacity
                  key={c.hex}
                  onPress={() => {
                    setCustomHex(c.hex);
                    updateStore((p) => ({ ...p, accentColor: c.hex }));
                  }}
                  style={[
                    styles.swatch,
                    { backgroundColor: c.hex, borderColor: active ? palette.ink : 'transparent' },
                  ]}
                >
                  {active && <Check size={14} color="#0D0D0D" />}
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TextInput
              value={customHex}
              onChangeText={setCustomHex}
              placeholder="#A6FA04"
              placeholderTextColor={palette.muted}
              style={[styles.input, { color: palette.ink, borderColor: palette.border, width: 130 }]}
            />
            <TouchableOpacity
              onPress={() => updateStore((p) => ({ ...p, accentColor: customHex }))}
              style={[styles.smallBtn, { backgroundColor: palette.accent }]}
            >
              <Text style={{ color: palette.onAccent, fontSize: 12, fontWeight: '800' }}>Apply Hex</Text>
            </TouchableOpacity>
          </View>
        </View>
      </BrutalistBox>

      {/* Playback & Audio */}
      <Text style={styles.sectionTitle(palette.accent)}>PLAYBACK & AUDIO</Text>
      <BrutalistBox style={styles.card}>
        {toggle(
          'Autoplay Endless Queue',
          store.autoplayEnabled,
          () => updateStore((p) => ({ ...p, autoplayEnabled: !p.autoplayEnabled })),
          'Automatically refill queue with related YouTube Music tracks'
        )}
        {toggle(
          'Private Session',
          store.privateSession,
          () => updateStore((p) => ({ ...p, privateSession: !p.privateSession })),
          'Pause listening history and disconnect Discord Rich Presence'
        )}
        {toggle(
          'Copy Lyrics',
          store.copyLyricsEnabled,
          () => updateStore((p) => ({ ...p, copyLyricsEnabled: !p.copyLyricsEnabled })),
          'Allow copying single lyric lines or full lyrics from the player'
        )}

        <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: palette.border }}>
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700', marginBottom: 8 }}>
            Audio Quality
          </Text>
          <View style={styles.chipRow}>
            {(['HIGH', 'MEDIUM', 'LOW'] as AudioQuality[]).map((q) => {
              const active = store.audioQuality === q;
              return (
                <TouchableOpacity
                  key={q}
                  onPress={() => updateStore((p) => ({ ...p, audioQuality: q }))}
                  style={[
                    styles.choiceChip,
                    { backgroundColor: active ? palette.accent : palette.surfaceElevated, borderColor: palette.border },
                  ]}
                >
                  <Text style={{ color: active ? palette.onAccent : palette.ink, fontSize: 12, fontWeight: '700' }}>
                    {q}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: palette.border }}>
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700', marginBottom: 8 }}>
            Video Quality
          </Text>
          <View style={styles.chipRow}>
            {(['P1080', 'P720', 'P480', 'P360'] as VideoQuality[]).map((q) => {
              const active = store.videoQuality === q;
              return (
                <TouchableOpacity
                  key={q}
                  onPress={() => updateStore((p) => ({ ...p, videoQuality: q }))}
                  style={[
                    styles.choiceChip,
                    { backgroundColor: active ? palette.accent : palette.surfaceElevated, borderColor: palette.border },
                  ]}
                >
                  <Text style={{ color: active ? palette.onAccent : palette.ink, fontSize: 12, fontWeight: '700' }}>
                    {q.replace('P', '')}p
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: palette.border }}>
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700', marginBottom: 8 }}>
            Audio Normalizer
          </Text>
          <View style={styles.chipRow}>
            {(['OFF', 'LOW', 'MEDIUM', 'HIGH'] as AudioNormalizerLevel[]).map((lvl) => {
              const active = store.normalizerLevel === lvl;
              return (
                <TouchableOpacity
                  key={lvl}
                  onPress={() => updateStore((p) => ({ ...p, normalizerLevel: lvl }))}
                  style={[
                    styles.choiceChip,
                    { backgroundColor: active ? palette.accent : palette.surfaceElevated, borderColor: palette.border },
                  ]}
                >
                  <Text style={{ color: active ? palette.onAccent : palette.ink, fontSize: 12, fontWeight: '700' }}>
                    {lvl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{ padding: 14 }}>
          <Text style={{ color: palette.ink, fontSize: 14, fontWeight: '700', marginBottom: 8 }}>
            Lyrics Font Size
          </Text>
          <View style={styles.chipRow}>
            {(['COMPACT', 'NORMAL', 'LARGE'] as LyricsFontScale[]).map((sc) => {
              const active = store.lyricsFontScale === sc;
              return (
                <TouchableOpacity
                  key={sc}
                  onPress={() => updateStore((p) => ({ ...p, lyricsFontScale: sc }))}
                  style={[
                    styles.choiceChip,
                    { backgroundColor: active ? palette.accent : palette.surfaceElevated, borderColor: palette.border },
                  ]}
                >
                  <Text style={{ color: active ? palette.onAccent : palette.ink, fontSize: 12, fontWeight: '700' }}>
                    {sc}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </BrutalistBox>

      {/* Discord Rich Presence */}
      <Text style={styles.sectionTitle(palette.accent)}>DISCORD RICH PRESENCE (LOCAL IPC)</Text>
      <BrutalistBox style={styles.card}>
        <View style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: palette.border }}>
          <ShieldAlert size={18} color={palette.accent} />
          <Text style={{ color: palette.muted, fontSize: 12, flex: 1 }}>
            Connects directly to your local Discord Desktop IPC port (discord-ipc-0..9). No user token required.
          </Text>
          <BrutalistSticker label={discordStatus.state.toUpperCase()} />
        </View>

        {toggle(
          'Enable Discord Rich Presence',
          store.discordConfig.enabled,
          () =>
            updateStore((p) => ({
              ...p,
              discordConfig: { ...p.discordConfig, enabled: !p.discordConfig.enabled },
            }))
        )}

        <View style={{ padding: 14, gap: 10 }}>
          <Text style={{ color: palette.ink, fontSize: 13, fontWeight: '700' }}>
            Application ID (Optional)
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={store.discordConfig.applicationId}
              onChangeText={(t: string) =>
                updateStore((p) => ({
                  ...p,
                  discordConfig: { ...p.discordConfig, applicationId: t },
                }))
              }
              placeholder="Default: 1576880641528569907"
              placeholderTextColor={palette.muted}
              style={[styles.input, { color: palette.ink, borderColor: palette.border, flex: 1 }]}
            />
            <TouchableOpacity
              onPress={verifyDiscord}
              style={[styles.smallBtn, { backgroundColor: palette.accent }]}
            >
              <Text style={{ color: palette.onAccent, fontSize: 12, fontWeight: '800' }}>Test IPC</Text>
            </TouchableOpacity>
          </View>
          {tokenVerifyMsg && (
            <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '700' }}>{tokenVerifyMsg}</Text>
          )}
        </View>
      </BrutalistBox>

      {/* About */}
      <Text style={styles.sectionTitle(palette.accent)}>ABOUT</Text>
      <BrutalistBox style={{ padding: 16 }}>
        <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '800' }}>
          YuriMusic Desktop v1.0.0
        </Text>
        <Text style={{ color: palette.muted, fontSize: 12, marginTop: 4 }}>
          Ported to React Native (react-native-web) + Rust (Tauri v2). Licensed under GPL-3.0-or-later.
        </Text>
        <TouchableOpacity
          onPress={() => open('https://github.com/myzert/YuriMusic-Desktop')}
          style={[styles.smallBtn, { backgroundColor: palette.surfaceElevated, alignSelf: 'flex-start', marginTop: 12, flexDirection: 'row', gap: 6 }]}
        >
          <ExternalLink size={14} color={palette.ink} />
          <Text style={{ color: palette.ink, fontSize: 12, fontWeight: '700' }}>
            GitHub Repository
          </Text>
        </TouchableOpacity>
      </BrutalistBox>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingBottom: 50,
    maxWidth: 820,
  },
  sectionTitle: ((color: string) => ({
    color,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginTop: 20,
    marginBottom: 8,
  })) as unknown as (color: string) => object,
  card: {
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
  },
  pillToggle: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    height: 38,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    outlineStyle: 'none' as unknown as undefined,
  },
  smallBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
});
