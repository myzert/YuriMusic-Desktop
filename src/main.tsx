import React from 'react';
import { AppRegistry } from 'react-native';
import App from './App';

AppRegistry.registerComponent('YuriMusicDesktop', () => App);
AppRegistry.runApplication('YuriMusicDesktop', {
  rootTag: document.getElementById('root'),
});
