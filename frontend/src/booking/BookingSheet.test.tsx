import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingSheet, type BookingDraft } from '@/booking/BookingSheet';
import { viennaTime } from '@/lib/zone';
import { wholeText } from '@/test/text';

function at(hours: number, minutes = 0): Date {
  return viennaTime(2026, 10, 14, hours, minutes);
}

const draft: BookingDraft = {
  roomId: 11,
  roomName: 'I-1.04 Meeting',
  buildingName: 'MCI I',
  start: at(10, 45),
  end: at(11, 45),
  freeFrom: at(10, 45),
  freeUntil: at(13, 0),
};

function renderSheet(onClose = vi.fn()) {
  render(<BookingSheet draft={draft} onClose={onClose} />);
  return { onClose, dialog: within(screen.getByRole('dialog', { name: 'Raum buchen' })) };
}

describe('BookingSheet', () => {
  it('füllt Raum, Tag und Zeit aus der Timeline vor', () => {
    const { dialog } = renderSheet();

    expect(dialog.getByText('I-1.04 Meeting')).toBeInTheDocument();
    expect(dialog.getByText(wholeText(', MCI I'))).toBeInTheDocument();
    expect(dialog.getByText('Mittwoch, 14. Oktober')).toBeInTheDocument();
    expect(dialog.getByLabelText('Von')).toHaveValue('10:45');
    expect(dialog.getByLabelText('Von')).toHaveAttribute('step', '900');
    expect(dialog.getByLabelText('Bis')).toHaveValue('11:45');
    expect(dialog.getByLabelText('Bis')).toHaveAccessibleDescription('Frei bis 13:00');
    expect(dialog.getByText('Deine Auswahl').parentElement).toHaveTextContent(
      'Deine Auswahl 10:45 bis 11:45',
    );
  });

  it('prüft die Zeit gegen die freie Lücke und das Viertelstundenraster', () => {
    const { dialog } = renderSheet();
    const from = dialog.getByLabelText('Von');
    const to = dialog.getByLabelText('Bis');

    fireEvent.change(to, { target: { value: '13:30' } });
    expect(to).toHaveAccessibleDescription('Frei bis 13:00 Frei ist der Raum bis 13:00.');
    expect(dialog.queryByText('Deine Auswahl')).not.toBeInTheDocument();

    fireEvent.change(to, { target: { value: '10:30' } });
    expect(to).toHaveAccessibleDescription('Frei bis 13:00 Das Ende muss nach dem Beginn liegen.');
    // Keine Warnung je Feld, sondern eine höfliche Meldung, was gerade nicht geht
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      dialog
        .getByText('Bis: Das Ende muss nach dem Beginn liegen.')
        .closest('[aria-live="polite"]'),
    ).not.toBeNull();

    fireEvent.change(to, { target: { value: '12:00' } });
    fireEvent.change(from, { target: { value: '10:50' } });
    expect(from).toHaveAccessibleDescription('Wähle eine volle Viertelstunde.');

    fireEvent.change(from, { target: { value: '10:30' } });
    expect(from).toHaveAccessibleDescription('Frei ist der Raum ab 10:45.');

    fireEvent.change(from, { target: { value: '11:15' } });
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
    expect(dialog.getByText('Deine Auswahl').parentElement).toHaveTextContent(
      'Deine Auswahl 11:15 bis 12:00',
    );
  });

  it('sagt schon beim Beginn, wenn er hinter der freien Zeit liegt', () => {
    const { dialog } = renderSheet();
    const from = dialog.getByLabelText('Von');

    fireEvent.change(from, { target: { value: '13:00' } });
    expect(from).toHaveAccessibleDescription('Frei ist der Raum nur bis 13:00.');
    expect(dialog.queryByText('Deine Auswahl')).not.toBeInTheDocument();
  });

  it('täuscht keine Buchung vor: Buchen ist aus, ein Hinweis sagt warum', async () => {
    const user = userEvent.setup();
    const { dialog, onClose } = renderSheet();

    expect(dialog.getByRole('button', { name: 'Buchen' })).toBeDisabled();
    expect(dialog.getByText(/Buchen ist noch nicht freigeschaltet/)).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Abbrechen' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('ist ohne Auswahl geschlossen', () => {
    render(<BookingSheet draft={null} onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
