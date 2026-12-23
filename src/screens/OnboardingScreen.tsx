import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check } from 'lucide-react';
import { BrutalistSticker } from '../components/YuriComponents';
import { useYuri } from '../context/YuriContext';
import { ONBOARDING_ARTISTS, ONBOARDING_GENRES } from '../types/models';
import mangaDuo from '../assets/art_manga_duo.webp';

export const OnboardingScreen: React.FC = () => {
  const { palette, updateStore } = useYuri();
  const [artists, setArtists] = useState<string[]>([]);
  const [genres, setGenres] = useState<string[]>([]);

  const toggleArtist = (a: string) =>
    setArtists((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));

  const toggleGenre = (g: string) =>
    setGenres((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));

  const finish = () => {
    updateStore((prev) => ({
      ...prev,
      onboardingDone: true,
      selectedArtists: artists,
      selectedGenres: genres,
    }));
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.container}
    >
      <View style={styles.hero}>
        <Image source={{ uri: mangaDuo }} style={styles.art} />
        <BrutalistSticker label="WELCOME TO YURIMUSIC DESKTOP" style={{ marginTop: 14 }} />
        <Text style={{ color: palette.ink, fontSize: 28, fontWeight: '900', marginTop: 10 }}>
          Pick artists & genres you love
        </Text>
        <Text style={{ color: palette.muted, fontSize: 14, marginTop: 4 }}>
          We’ll personalise your Home feed and Quick picks. You can skip anytime.
        </Text>
      </View>

      <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '800', marginBottom: 10 }}>
        Starter Artists
      </Text>
      <View style={styles.chipGrid}>
        {ONBOARDING_ARTISTS.map((a) => {
          const active = artists.includes(a);
          return (
            <TouchableOpacity
              key={a}
              onPress={() => toggleArtist(a)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? palette.accent : palette.surface,
                  borderColor: active ? palette.accent : palette.border,
                },
              ]}
            >
              {active && <Check size={14} color={palette.onAccent} style={{ marginRight: 6 }} />}
              <Text style={{ color: active ? palette.onAccent : palette.ink, fontSize: 13, fontWeight: '700' }}>
                {a}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={{ color: palette.ink, fontSize: 16, fontWeight: '800', marginTop: 24, marginBottom: 10 }}>
        Genres
      </Text>
      <View style={styles.chipGrid}>
        {ONBOARDING_GENRES.map((g) => {
          const active = genres.includes(g);
          return (
            <TouchableOpacity
              key={g}
              onPress={() => toggleGenre(g)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? palette.accent : palette.surface,
                  borderColor: active ? palette.accent : palette.border,
                },
              ]}
            >
              {active && <Check size={14} color={palette.onAccent} style={{ marginRight: 6 }} />}
              <Text style={{ color: active ? palette.onAccent : palette.ink, fontSize: 13, fontWeight: '700' }}>
                {g}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          onPress={finish}
          style={[styles.btn, { backgroundColor: palette.accent }]}
        >
          <Text style={{ color: palette.onAccent, fontSize: 15, fontWeight: '900' }}>
            Start Listening
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 36,
    maxWidth: 820,
    alignSelf: 'center',
    width: '100%',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  art: {
    width: 150,
    height: 150,
    borderRadius: 16,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
  },
  footer: {
    marginTop: 32,
    alignItems: 'center',
  },
  btn: {
    paddingHorizontal: 32,
    paddingVertical: 13,
    borderRadius: 26,
  },
});
