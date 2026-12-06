import { Alert } from 'react-native';
import { t } from './../i18n';
import * as ImagePicker from 'expo-image-picker';

/**
 * Abre a galeria e devolve a URI da imagem escolhida (ou null se cancelou).
 * `aspect` define o recorte oferecido na edição, ex.: [16, 9] para capas.
 */
export async function pickImage(
  aspect: [number, number]
): Promise<string | null> {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect,
      quality: 0.75,
    });
    if (result.canceled) return null;
    return result.assets[0]?.uri ?? null;
  } catch {
    Alert.alert(
      t('a.pick.errorTitle'),
      t('a.pick.errorBody')
    );
    return null;
  }
}
