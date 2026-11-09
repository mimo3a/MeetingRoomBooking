import { createContext, useContext, useSyncExternalStore } from 'react';
import {
  deletePushSubscription,
  fetchPushPublicKey,
  savePushSubscription,
} from '@/api/notifications';
import { browserPush } from '@/notifications/pushBrowser';
import { createPushController, type PushController } from '@/notifications/pushController';

/** Erinnerungen dieses Geräts für die ganze App: ein Zustand, den Glocke, Buchungsdialog und Hinweis teilen. */
export const push: PushController = createPushController(browserPush, {
  publicKey: fetchPushPublicKey,
  save: savePushSubscription,
  remove: deletePushSubscription,
});

/** Tests geben hier einen eigenen Controller mit (`createPushController` mit Ersatz-Browser). */
export const PushContext = createContext<PushController>(push);

export function usePushController(): PushController {
  return useContext(PushContext);
}

export function usePushStatus() {
  const controller = usePushController();
  return useSyncExternalStore(controller.subscribe, controller.getStatus);
}
