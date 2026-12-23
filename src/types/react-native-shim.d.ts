import type * as React from 'react';

export const View: React.FC<any>;
export const Text: React.FC<any>;
export const Image: React.FC<any>;
export const ScrollView: React.FC<any>;
export const FlatList: React.FC<any>;
export const TouchableOpacity: React.FC<any>;
export const Pressable: React.FC<any>;
export const TextInput: React.FC<any>;
export const ActivityIndicator: React.FC<any>;
export const Modal: React.FC<any>;

export const StyleSheet: {
  create: <T extends Record<string, any>>(styles: T) => T;
};

export const AppRegistry: {
  registerComponent: (appKey: string, getComponentFunc: () => React.ComponentType<any>) => void;
  runApplication: (appKey: string, appParameters: { rootTag: HTMLElement | null }) => void;
};
