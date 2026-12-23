import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { MiniPlayerBar, Sidebar } from './components/YuriComponents';
import { useYuri, YuriProvider } from './context/YuriContext';
import { ArtistProfileScreen } from './screens/ArtistProfileScreen';
import { FullPlayerModal } from './screens/FullPlayerModal';
import { HomeScreen } from './screens/HomeScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { PlaylistDetailScreen } from './screens/PlaylistDetailScreen';
import { SearchScreen } from './screens/SearchScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { VideosScreen } from './screens/VideosScreen';

const MainShell: React.FC = () => {
  const { store, storeLoaded, palette, activeTab, openArtist, openPlaylist } = useYuri();

  if (!storeLoaded) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.accent} />
      </View>
    );
  }

  if (!store.onboardingDone) {
    return <OnboardingScreen />;
  }

  const renderMainContent = () => {
    if (openArtist) return <ArtistProfileScreen artist={openArtist} />;
    if (openPlaylist) return <PlaylistDetailScreen playlist={openPlaylist} />;

    switch (activeTab) {
      case 'HOME':
        return <HomeScreen />;
      case 'SEARCH':
        return <SearchScreen />;
      case 'VIDEOS':
        return <VideosScreen />;
      case 'LIBRARY':
        return <LibraryScreen />;
      case 'SETTINGS':
        return <SettingsScreen />;
    }
  };

  return (
    <View style={[styles.appRoot, { backgroundColor: palette.background }]}>
      <View style={styles.workspace}>
        <Sidebar />
        <View style={styles.contentArea}>{renderMainContent()}</View>
      </View>
      <MiniPlayerBar />
      <FullPlayerModal />
    </View>
  );
};

export default function App() {
  return (
    <YuriProvider>
      <MainShell />
    </YuriProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  workspace: {
    flex: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  contentArea: {
    flex: 1,
    overflow: 'hidden',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
