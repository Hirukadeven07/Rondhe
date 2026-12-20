import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Keyboard, LayoutAnimation, Platform, type KeyboardEvent, type ViewInstance } from 'react-native';

/**
 * How much of a view the keyboard covers, in points, from the view's place
 * in the window and the top of the keyboard. With no measurement (the view
 * has not been laid out yet) the whole keyboard is taken to cover it, which
 * is true of a view that reaches the bottom of the screen.
 */
export function keyboardOverlap(
  view: { y: number; height: number } | null,
  keyboard: { screenY: number; height: number },
): number {
  if (!view || view.height <= 0) return keyboard.height;
  return Math.max(0, Math.round(view.y + view.height - keyboard.screenY));
}

/**
 * On iOS, the room to leave at the bottom of a view so the keyboard does
 * not cover it. Unlike KeyboardAvoidingView it measures where the view is
 * in the window, so it is right for a view in a sheet that starts below the
 * top of the screen, even when the keyboard comes up as the sheet opens.
 * Always 0 elsewhere: Android keeps KeyboardAvoidingView.
 *
 * Pass `onLayout` to the view so the room follows it if it moves.
 */
export function useKeyboardOverlap(ref: RefObject<ViewInstance | null>) {
  const [overlap, setOverlap] = useState(0);
  const keyboard = useRef<KeyboardEvent | null>(null);

  const update = useCallback(
    (animate: boolean) => {
      const event = keyboard.current;
      const view = ref.current;
      if (!event || !view) return;
      view.measureInWindow((_x, y, _width, height) => {
        const next = keyboardOverlap({ y, height }, event.endCoordinates);
        if (animate && event.duration) {
          LayoutAnimation.configureNext({
            duration: Math.max(event.duration, 10),
            update: {
              duration: Math.max(event.duration, 10),
              type: LayoutAnimation.Types.keyboard,
            },
          });
        }
        setOverlap(next);
      });
    },
    [ref],
  );

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (event) => {
      keyboard.current = event;
      update(true);
    });
    // Measure again once the keyboard is up, in case the first measurement
    // was taken while the sheet was still sliding into place.
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboard.current = event;
      update(false);
    });
    const hide = Keyboard.addListener('keyboardWillHide', (event) => {
      keyboard.current = null;
      if (event.duration) {
        LayoutAnimation.configureNext({
          duration: Math.max(event.duration, 10),
          update: {
            duration: Math.max(event.duration, 10),
            type: LayoutAnimation.Types.keyboard,
          },
        });
      }
      setOverlap(0);
    });
    return () => {
      show.remove();
      shown.remove();
      hide.remove();
    };
  }, [update]);

  const onLayout = useCallback(() => update(false), [update]);

  return { overlap, onLayout };
}
