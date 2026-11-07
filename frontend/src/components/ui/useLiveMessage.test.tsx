import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { LIVE_CLEAR_MS, useLiveMessage } from '@/components/ui/useLiveMessage';

/** Eine Region und je Satz eine Schaltfläche, die ihn ansagt. */
function Harness({ hidden = false, texts }: { hidden?: boolean; texts: string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const live = useLiveMessage(ref);
  return (
    <>
      {texts.map((text) => (
        <button key={text} type="button" onClick={() => live.announce(text)}>
          {text}
        </button>
      ))}
      <div aria-hidden={hidden || undefined}>
        <p ref={ref} data-testid="region" role="status">
          {live.message}
        </p>
      </div>
    </>
  );
}

const region = () => screen.getByTestId('region');
const say = (text: string) => fireEvent.click(screen.getByRole('button', { name: text }));

/** Zählt, wie oft die Region einen nicht leeren Text bekommt (das, was ein Screenreader ansagt). */
function countAnnouncements(element: HTMLElement) {
  const texts: string[] = [];
  const observer = new MutationObserver(() => {
    if (element.textContent) texts.push(element.textContent);
  });
  observer.observe(element, { childList: true, characterData: true, subtree: true });
  return { texts, stop: () => observer.disconnect() };
}

describe('useLiveMessage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('sagt denselben Satz ein zweites Mal an: erst leer, dann der Satz', async () => {
    render(<Harness texts={['Link kopiert.']} />);
    const count = countAnnouncements(region());

    say('Link kopiert.');
    await act(() => vi.advanceTimersByTimeAsync(LIVE_CLEAR_MS));
    say('Link kopiert.');
    expect(region()).toBeEmptyDOMElement();
    await act(() => vi.advanceTimersByTimeAsync(LIVE_CLEAR_MS));

    expect(region()).toHaveTextContent('Link kopiert.');
    await act(() => Promise.resolve());
    expect(count.texts).toEqual(['Link kopiert.', 'Link kopiert.']);
    count.stop();
  });

  it('wartet, solange die Region unter aria-hidden liegt (offener Dialog)', async () => {
    const { rerender } = render(<Harness hidden texts={['Kalender-Abo beendet.']} />);

    say('Kalender-Abo beendet.');
    await act(() => vi.advanceTimersByTimeAsync(LIVE_CLEAR_MS + 500));
    expect(region()).toBeEmptyDOMElement();

    rerender(<Harness texts={['Kalender-Abo beendet.']} />);
    await act(() => vi.advanceTimersByTimeAsync(60));
    expect(region()).toHaveTextContent('Kalender-Abo beendet.');
  });

  it('gibt nach 2 s auf und setzt den Satz trotzdem', async () => {
    render(<Harness hidden texts={['Kalender-Abo beendet.']} />);

    say('Kalender-Abo beendet.');
    await act(() => vi.advanceTimersByTimeAsync(LIVE_CLEAR_MS + 2_000));

    expect(region()).toHaveTextContent('Kalender-Abo beendet.');
  });

  it('ein neuer Satz ersetzt einen, der noch wartet', async () => {
    render(<Harness texts={['Erster.', 'Zweiter.']} />);

    say('Erster.');
    say('Zweiter.');
    await act(() => vi.advanceTimersByTimeAsync(LIVE_CLEAR_MS));

    expect(region()).toHaveTextContent('Zweiter.');
  });
});
