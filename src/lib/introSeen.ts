import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'cenaculum-intro-seen';

/** 'full' na primeira abertura (ou depois de atualizar o app); 'short' nas demais. */
export async function readIntroMode(version: string): Promise<'full' | 'short'> {
  try {
    const seen = await AsyncStorage.getItem(KEY);
    return seen === version ? 'short' : 'full';
  } catch {
    return 'short';
  }
}

export async function markIntroSeen(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, version);
  } catch {
    // sem problema: só mostraremos a versão completa de novo
  }
}
