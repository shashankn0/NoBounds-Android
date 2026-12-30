/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react-native';

import { NBPrimaryButton, NBSecondaryButton } from '@/components/nb-button';

// stub palette directly to avoid wrapping each test in PaletteProvider
jest.mock('@/hooks/use-theme', () => {
  const { Palettes } = jest.requireActual('@/constants/palettes');
  const first = Object.keys(Palettes)[0];
  return { useTheme: () => Palettes[first].light };
});

describe('NBPrimaryButton', () => {
  it('shows its title and calls onPress when tapped', async () => {
    const onPress = jest.fn();
    await render(<NBPrimaryButton title="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByText('Save'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<NBPrimaryButton title="Save" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByText('Save'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('NBSecondaryButton', () => {
  it('renders its title', async () => {
    await render(<NBSecondaryButton title="Cancel" />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });
});
