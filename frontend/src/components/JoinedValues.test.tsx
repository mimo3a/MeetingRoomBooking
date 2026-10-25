import { render } from '@testing-library/react';
import { JoinedValues } from '@/components/JoinedValues';

describe('JoinedValues', () => {
  it('isoliert jeden Wert (bdi), damit arabische Namen die Nachbarn nicht umstellen', () => {
    const { container } = render(
      <p>
        <JoinedValues values={['MCI V – مبنى المؤتمرات الدولي', '1. Obergeschoss']} />
      </p>,
    );

    expect([...container.querySelectorAll('bdi')].map((bdi) => bdi.textContent)).toEqual([
      'MCI V – مبنى المؤتمرات الدولي',
      '1. Obergeschoss',
    ]);
    // Das Komma steht außerhalb der isolierten Werte
    expect(container.textContent).toBe('MCI V – مبنى المؤتمرات الدولي, 1. Obergeschoss');
  });

  it('lässt leere Werte ohne hängendes Trennzeichen weg', () => {
    const { container } = render(
      <p>
        <JoinedValues values={['MCI IV', null, undefined, '']} />
      </p>,
    );

    expect(container.textContent).toBe('MCI IV');
  });
});
