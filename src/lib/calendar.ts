import { Alert, Platform } from 'react-native';
import * as Calendar from 'expo-calendar';
import * as LegacyCalendar from 'expo-calendar/legacy';
import type { ClubEvent } from '../types';

const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000; // 2 horas

/** Escolhe um calendário gravável onde o formulário nativo vai criar o evento. */
async function pickWritableCalendar(): Promise<Calendar.ExpoCalendar | null> {
  if (Platform.OS === 'ios') {
    return Calendar.getDefaultCalendarSync();
  }
  const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  const writable = calendars.filter((c) => c.allowsModifications);
  return writable.find((c) => c.isPrimary) ?? writable[0] ?? null;
}

/**
 * Abre o formulário nativo de novo evento do celular com o encontro
 * preenchido. A pessoa confirma (e pode trocar o calendário) por lá.
 */
export async function addEventToDeviceCalendar(
  event: ClubEvent,
  clubName?: string
): Promise<void> {
  const start = new Date(event.date);
  if (Number.isNaN(start.getTime())) {
    Alert.alert('Erro', 'Data do encontro inválida.');
    return;
  }

  const title = clubName ? `${event.title} — ${clubName}` : event.title;
  const endDate = new Date(start.getTime() + DEFAULT_DURATION_MS);
  const notes =
    [clubName ? `Clube: ${clubName}` : null, event.description]
      .filter(Boolean)
      .join('\n\n') || undefined;
  const location = event.location ?? undefined;

  try {
    // API nova (build nativo / development build).
    const permission = await Calendar.requestCalendarPermissions(true);
    if (!permission.granted) {
      Alert.alert(
        'Permissão necessária',
        'Permita o acesso ao calendário nas configurações do celular para adicionar o encontro.'
      );
      return;
    }

    const calendar = await pickWritableCalendar();
    if (!calendar) throw new Error('Nenhum calendário editável encontrado');

    await calendar.addEventWithForm({ title, startDate: start, endDate, location, notes });
    return;
  } catch (err) {
    console.warn('Calendário (API nova) indisponível, usando alternativa:', err);
  }

  try {
    // Alternativa (Expo Go ou build sem o módulo novo): formulário nativo legado.
    await LegacyCalendar.createEventInCalendarAsync({
      title,
      startDate: start,
      endDate,
      location,
      notes,
    });
  } catch (err: any) {
    console.warn('Erro ao abrir calendário:', err);
    Alert.alert(
      'Calendário indisponível',
      `Não foi possível abrir o calendário do celular.\n\n${err?.message ?? ''}`.trim()
    );
  }
}
