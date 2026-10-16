import { render, screen } from '@testing-library/react';
import { Toaster } from '@/components/ui/Toaster';

describe('Toaster', () => {
  it('benennt seine Landmarke deutsch, wie die übrige App', () => {
    render(<Toaster />);

    // Sonner hängt das Tastenkürzel an (Alt+T springt zu den Hinweisen)
    expect(screen.getByRole('region', { name: /^Hinweise alt\+T$/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Notifications/ })).toBeNull();
  });
});
