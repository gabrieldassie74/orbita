import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { planReminders, REMINDER_DAYS } from '../core/reminders';
import type { App } from './app';

export interface Reminder { on: boolean; hour: number }
export const HOURS = [8, 12, 18, 19, 20, 21];

export const canRemind = () => Capacitor.getPlatform() === 'android';

export const loadReminder = async (app: App): Promise<Reminder> =>
  (await app.db.get<Reminder>('meta', 'reminder')) ?? { on: false, hour: 19 };

export const reminderAllowed = async () => canRemind() && (await LocalNotifications.checkPermissions()).display === 'granted';

const ids = Array.from({ length: REMINDER_DAYS }, (_, i) => ({ id: i + 1 }));

let queue: Promise<void> = Promise.resolve();
/** apaga os avisos marcados e marca de novo; uma chamada por vez */
export function syncReminders(app: App): Promise<void> {
  if (!canRemind()) return Promise.resolve();
  const run = async () => {
    const { on, hour } = await loadReminder(app);
    await LocalNotifications.cancel({ notifications: ids });
    if (!on || (await LocalNotifications.checkPermissions()).display !== 'granted') return;
    const notifications = planReminders(app.store.nodes.values(), hour).map(({ at, count }, i) => ({
      id: i + 1,
      title: 'Teia',
      // sem nomes dos assuntos: o aviso aparece na tela bloqueada
      body: count === 1 ? '1 item para revisar' : `${count} itens para revisar`,
      schedule: { at, allowWhileIdle: true },
      // hora aproximada: não pede a permissão de alarme exato
      isExactNotification: false,
    }));
    if (notifications.length) await LocalNotifications.schedule({ notifications });
  };
  queue = queue.then(run, run);
  return queue;
}

/** devolve false se o Android não deixou */
export async function saveReminder(app: App, reminder: Reminder): Promise<boolean> {
  if (reminder.on && (await LocalNotifications.requestPermissions()).display !== 'granted') return false;
  await app.db.write({ meta: [['reminder', reminder]] });
  await syncReminders(app);
  return true;
}
