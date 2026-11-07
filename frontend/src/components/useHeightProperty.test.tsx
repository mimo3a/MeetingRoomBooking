import { render } from '@testing-library/react';
import { useRef } from 'react';
import { useHeightProperty } from '@/components/useHeightProperty';

/** Ein Element mit wählbarer Höhe; jsdom rechnet kein Layout, deshalb über getBoundingClientRect. */
function Measured({ height }: { height: { value: number } }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useHeightProperty(ref, '--test-block');
  return (
    <div
      ref={(element) => {
        ref.current = element;
        if (element) element.getBoundingClientRect = () => ({ height: height.value }) as DOMRect;
      }}
    />
  );
}

const value = () => document.documentElement.style.getPropertyValue('--test-block');

describe('useHeightProperty', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.style.removeProperty('--test-block');
  });

  it('schreibt die Höhe aufgerundet an <html>, folgt jeder Größenänderung und räumt beim Aushängen auf', () => {
    let notify = () => {};
    const observed: Element[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe(element: Element) {
          observed.push(element);
        }
        disconnect() {
          notify = () => {};
        }
      },
    );
    const height = { value: 138.4 };
    const { unmount } = render(<Measured height={height} />);
    expect(value()).toBe('139px');
    expect(observed).toHaveLength(1);

    // Der Titel rückt bei großer Schrift in eine eigene Zeile: der Header wird höher
    height.value = 184;
    notify();
    expect(value()).toBe('184px');

    // Ausgeblendet: keine 0 px, sonst hielte scroll-padding nichts mehr frei
    height.value = 0;
    notify();
    expect(value()).toBe('');

    height.value = 59;
    notify();
    unmount();
    expect(value()).toBe('');
  });

  it('misst ohne ResizeObserver (jsdom, alte Browser) einmal', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const { unmount } = render(<Measured height={{ value: 67 }} />);
    expect(value()).toBe('67px');
    unmount();
    expect(value()).toBe('');
  });
});
