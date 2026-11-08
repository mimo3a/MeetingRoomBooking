import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useRevealFocus } from '@/components/ui/useRevealFocus';

/**
 * jsdom rechnet kein Layout. Das Fenster bekommt deshalb feste Maße: 200 px hoch, 1000 px Inhalt,
 * „Oben“ bei 0 px, „Unten“ bei 900 px (je 40 px hoch), verschoben um `scrollTop`. Dahinter liegt
 * eine Seite, die selbst scrollen könnte und ihren sichtbaren Teil erst ab 400 px hat: Würde der
 * Hook über das Fenster hinaus scrollen, scrollte sie mit.
 */
function Harness() {
  const ref = useRef<HTMLDivElement | null>(null);
  useRevealFocus(true, ref);
  return (
    <div data-testid="seite" style={{ overflowY: 'auto' }}>
      <button type="button">Auslöser</button>
      <div ref={ref} data-testid="fenster" style={{ overflowY: 'auto' }}>
        <button type="button">Oben</button>
        <button type="button">Unten</button>
      </div>
    </div>
  );
}

const scrollTops = new Map<Element, number>();

function layout(element: HTMLElement, height: number, contentHeight: number) {
  Object.defineProperty(element, 'clientHeight', { configurable: true, value: height });
  Object.defineProperty(element, 'scrollHeight', { configurable: true, value: contentHeight });
  Object.defineProperty(element, 'scrollTop', {
    configurable: true,
    get: () => scrollTops.get(element) ?? 0,
    set: (value: number) => scrollTops.set(element, value),
  });
}

function place(element: HTMLElement, top: () => number, height: number) {
  element.getBoundingClientRect = () => {
    const y = top();
    return {
      top: y,
      bottom: y + height,
      left: 0,
      right: 100,
      width: 100,
      height,
      x: 0,
      y,
    } as DOMRect;
  };
}

/** Wartet zwei Frames: Der Hook scrollt im nächsten Frame nach dem Fokuswechsel. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

describe('useRevealFocus', () => {
  let fenster: HTMLElement;
  let seite: HTMLElement;

  beforeEach(() => {
    render(<Harness />);
    fenster = screen.getByTestId('fenster');
    seite = screen.getByTestId('seite');
    layout(fenster, 200, 1000);
    layout(seite, 600, 3000);
    place(fenster, () => 0, 200);
    place(seite, () => 400, 600);
    place(screen.getByRole('button', { name: 'Oben' }), () => 0 - fenster.scrollTop, 40);
    place(screen.getByRole('button', { name: 'Unten' }), () => 900 - fenster.scrollTop, 40);
  });

  afterEach(() => {
    scrollTops.clear();
  });

  it('holt das Ziel ins Bild, wenn der Fokus per Tastatur im Fenster springt (Umlauf mit preventScroll)', async () => {
    // Wie Radix beim Umlauf: Umschalt+Tab vom ersten Element setzt den Fokus ohne Scrollen aufs letzte
    screen.getByRole('button', { name: 'Oben' }).focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    screen.getByRole('button', { name: 'Unten' }).focus({ preventScroll: true });
    await frames();
    // So wenig wie nötig: Unterkante 940 px an den unteren Rand (200 px)
    expect(fenster.scrollTop).toBe(740);
    // Und zurück nach oben: Tab vom letzten Element auf das erste
    fireEvent.keyDown(document, { key: 'Tab' });
    screen.getByRole('button', { name: 'Oben' }).focus({ preventScroll: true });
    await frames();
    expect(fenster.scrollTop).toBe(0);
    // Die Seite dahinter scrollt nie mit
    expect(seite.scrollTop).toBe(0);
  });

  it('lässt den Autofokus beim Öffnen und jeden Fokus von außen, wie er ist', async () => {
    screen.getByRole('button', { name: 'Auslöser' }).focus();
    fireEvent.keyDown(document, { key: 'Enter' });
    screen.getByRole('button', { name: 'Unten' }).focus({ preventScroll: true });
    await frames();
    expect(fenster.scrollTop).toBe(0);
  });

  it('scrollt nach Maus oder Finger nicht, erst wieder nach einer Taste', async () => {
    const oben = screen.getByRole('button', { name: 'Oben' });
    const unten = screen.getByRole('button', { name: 'Unten' });
    oben.focus();
    fireEvent.pointerDown(oben);
    unten.focus({ preventScroll: true });
    await frames();
    expect(fenster.scrollTop).toBe(0);

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    oben.focus({ preventScroll: true });
    unten.focus({ preventScroll: true });
    await frames();
    expect(fenster.scrollTop).toBe(740);
  });

  it('nimmt den Fokusrahmen mit, wenn es scrollen muss, scrollt aber nicht für ihn allein', async () => {
    const unten = screen.getByRole('button', { name: 'Unten' });
    Object.assign(unten.style, {
      outlineStyle: 'solid',
      outlineWidth: '3px',
      outlineOffset: '2px',
    });
    const oben = screen.getByRole('button', { name: 'Oben' });
    oben.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    unten.focus({ preventScroll: true });
    await frames();
    // Unterkante 940 px plus 5 px Rahmen an den unteren Rand
    expect(fenster.scrollTop).toBe(745);
    // Ganz zu sehen, nur der Rahmen angeschnitten (wie nach dem Scrollen des Browsers bei Tab):
    // bleibt, wie es ist
    fenster.scrollTop = 742;
    oben.focus({ preventScroll: true });
    fireEvent.keyDown(document, { key: 'Tab' });
    unten.focus({ preventScroll: true });
    await frames();
    expect(fenster.scrollTop).toBe(742);
  });

  it('scrollt nicht, was schon ganz zu sehen ist', async () => {
    fenster.scrollTop = 750;
    const unten = screen.getByRole('button', { name: 'Unten' });
    screen.getByRole('button', { name: 'Oben' }).focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    unten.focus({ preventScroll: true });
    await frames();
    expect(fenster.scrollTop).toBe(750);
  });
});
