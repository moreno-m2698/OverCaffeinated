import { isSpaceKey, selectOnSpace } from '@/components/radioSpaceKey';

type Handler = ReturnType<typeof selectOnSpace>;
type KeyDownEvent = Parameters<Handler>[0];

function keyEvent(key: string) {
  const preventDefault = jest.fn();
  const event = { nativeEvent: { key }, preventDefault } as unknown as KeyDownEvent;
  return { event, preventDefault };
}

describe('radio Space key', () => {
  it('recognizes Space and the old "Spacebar" name, and nothing else', () => {
    expect(isSpaceKey(' ')).toBe(true);
    expect(isSpaceKey('Spacebar')).toBe(true);
    expect(isSpaceKey('Enter')).toBe(false);
    expect(isSpaceKey('a')).toBe(false);
  });

  it('selects on Space and stops the page from scrolling', () => {
    const select = jest.fn();
    const { event, preventDefault } = keyEvent(' ');
    selectOnSpace(select)(event);
    expect(select).toHaveBeenCalledTimes(1);
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });

  it('ignores other keys, leaving Enter to react-native-web', () => {
    const select = jest.fn();
    for (const key of ['Enter', 'Tab', 'ArrowDown', 'a']) {
      const { event, preventDefault } = keyEvent(key);
      selectOnSpace(select)(event);
      expect(preventDefault).not.toHaveBeenCalled();
    }
    expect(select).not.toHaveBeenCalled();
  });
});
