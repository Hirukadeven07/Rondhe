import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, LayoutAnimation, Platform, type KeyboardEvent } from 'react-native';

/**
 * How much of a view that reaches the bottom of the screen the keyboard
 * covers: all of it when the keyboard is docked at the bottom, none when it
 * floats or is split (on iPad).
 */
export function keyboardOverlap(keyboard: { screenY: number; height: number }, screenHeight: number): number {
  const docked = keyboard.height > 0 && keyboard.screenY + keyboard.height >= screenHeight - 1;
  return docked ? Math.round(keyboard.height) : 0;
}

function animateLike(event: KeyboardEvent) {
  if (!event.duration) return;
  const duration = Math.max(event.duration, 10);
  LayoutAnimation.configureNext({ duration, update: { duration, type: LayoutAnimation.Types.keyboard } });
}

/**
 * On iOS, the room to leave at the bottom of a screen that reaches the
 * bottom of the display, such as a sheet, so the keyboard does not cover it.
 *
 * KeyboardAvoidingView compares the view's layout with the keyboard's place
 * on the screen, but layout (and measureInWindow, which reads the same
 * layout) starts at the top of the sheet, not of the screen: in a sheet it
 * leaves too little room and the keyboard covers the bottom. The keyboard's
 * own height has no such offset.
 *
 * Always 0 elsewhere: Android keeps KeyboardAvoidingView.
 */
export function useKeyboardOverlap() {
  // The keyboard may already be up, for a field that took focus as the
  // screen opened.
  const [overlap, setOverlap] = useState(() => {
    const metrics = Platform.OS === 'ios' && Keyboard.isVisible() ? Keyboard.metrics() : undefined;
    return metrics ? keyboardOverlap(metrics, Dimensions.get('screen').height) : 0;
  });

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (event) => {
      animateLike(event);
      setOverlap(keyboardOverlap(event.endCoordinates, Dimensions.get('screen').height));
    });
    const hide = Keyboard.addListener('keyboardWillHide', (event) => {
      animateLike(event);
      setOverlap(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return overlap;
}
