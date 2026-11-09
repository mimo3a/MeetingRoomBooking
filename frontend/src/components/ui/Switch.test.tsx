import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Switch } from '@/components/ui/Switch';

function Labelled({
  initial = true,
  disabled,
  busy,
  onChange = () => {},
}: {
  initial?: boolean;
  disabled?: boolean;
  busy?: boolean;
  onChange?: (value: boolean) => void;
}) {
  const [checked, setChecked] = useState(initial);
  return (
    <>
      <span id="name">Lüftung</span>
      <Switch
        aria-labelledby="name"
        checked={checked}
        disabled={disabled}
        busy={busy}
        onCheckedChange={(value) => {
          onChange(value);
          setChecked(value);
        }}
      />
    </>
  );
}

describe('Switch', () => {
  it('ist ein Schalter mit Namen von der Beschriftung und Zustand als aria-checked', () => {
    render(<Labelled />);
    const toggle = screen.getByRole('switch', { name: 'Lüftung' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toHaveAttribute('type', 'button');
    // Das Wort ist nur sichtbar, vorgelesen wird der Zustand
    expect(toggle).toHaveTextContent('An');
    expect(toggle).toHaveAccessibleName('Lüftung');
  });

  it('schaltet mit Klick, Leertaste und Enter', async () => {
    const changes: boolean[] = [];
    render(<Labelled onChange={(value) => changes.push(value)} />);
    const toggle = screen.getByRole('switch', { name: 'Lüftung' });

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveTextContent('Aus');

    toggle.focus();
    await userEvent.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await userEvent.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(changes).toEqual([false, true, false]);
  });

  it('bleibt gesperrt erreichbar und reagiert nicht', async () => {
    const changes: boolean[] = [];
    render(<Labelled disabled onChange={(value) => changes.push(value)} />);
    const toggle = screen.getByRole('switch', { name: 'Lüftung' });
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    expect(toggle).not.toBeDisabled();

    await userEvent.click(toggle);
    toggle.focus();
    expect(toggle).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(changes).toEqual([]);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
  });

  it('ignoriert Klicks, solange eine Änderung unterwegs ist', async () => {
    const changes: boolean[] = [];
    render(<Labelled busy onChange={(value) => changes.push(value)} />);
    const toggle = screen.getByRole('switch', { name: 'Lüftung' });
    expect(toggle).toHaveAttribute('aria-busy', 'true');

    await userEvent.click(toggle);
    expect(changes).toEqual([]);
  });

  it('nimmt eigene Wörter für den Zustand', () => {
    render(
      <Switch
        aria-label="Tür"
        checked={false}
        onCheckedChange={() => {}}
        labels={{ on: 'Offen', off: 'Zu' }}
      />,
    );
    expect(screen.getByRole('switch', { name: 'Tür' })).toHaveTextContent('Zu');
  });
});
