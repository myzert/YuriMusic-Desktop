import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  MiniPlayerBar,
  MobileBottomNav,
  NowPlayingPanel,
  Sidebar,
  TopBar,
} from './components/YuriComponents';
import { useYuri, YuriProvider } from './context/YuriContext';
import { ArtistProfileScreen } from './screens/ArtistProfileScreen';
import { FullPlayerModal } from './screens/FullPlayerModal';
import { HomeScreen } from './screens/HomeScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { LyricsScreen } from './screens/LyricsScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { PlaylistDetailScreen } from './screens/PlaylistDetailScreen';
import { SearchScreen } from './screens/SearchScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { VideosScreen } from './screens/VideosScreen';

const MainShell: React.FC = () => {
  const {
    store,
    storeLoaded,
    palette,
    activeTab,
    openArtist,
    openPlaylist,
    currentTrack,
    nowPlayingOpen,
  } = useYuri();

  const [winWidth, setWinWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!storeLoaded) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  if (!store.onboardingDone) {
    return <OnboardingScreen />;
  }

  const isMobile = winWidth < 760;
  const showRightPanel = !isMobile && winWidth >= 1120 && nowPlayingOpen && Boolean(currentTrack);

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
      case 'LYRICS':
        return <LyricsScreen />;
    }
  };

  return (
    <View style={[styles.appRoot, { backgroundColor: palette.background }]}>
      {!isMobile && <TopBar />}
      <View style={styles.workspace}>
        {!isMobile && <Sidebar />}
        <View
          style={[
            styles.centerShell,
            {
              backgroundColor: palette.surfaceContainerLow,
              borderRadius: isMobile ? 0 : 10,
              marginHorizontal: isMobile ? 0 : 8,
            },
          ]}
        >
          <View style={styles.contentArea}>{renderMainContent()}</View>
        </View>
        {showRightPanel && <NowPlayingPanel />}
      </View>
      <MiniPlayerBar isMobile={isMobile} />
      {isMobile && <MobileBottomNav />}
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
  centerShell: {
    flex: 1,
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
