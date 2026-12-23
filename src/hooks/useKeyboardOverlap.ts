import { useEffect, useRef, useState } from 'react';
import { Keyboard, LayoutAnimation, Platform, View } from 'react-native';

/**
 * Measures how far the on-screen keyboard covers the container at the bottom edge.
 *
 * The ref belongs on the container that reaches to the bottom edge of the screen. The returned value is set as paddingBottom. Because the actual distance between the bottom edge of the container and the keyboard is measured, it also fits when the system already shrinks the window itself (then the value is 0), and independent of edge-to-edge or tab bars below the container.
 */
export function useKeyboardOverlap() {
  const ref = useRef<View>(null);
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    const isIos = Platform.OS === 'ios';

    const onShow = (event: { endCoordinates: { screenY: number }; duration?: number }) => {
      const view = ref.current;
      if (!view) return;

      view.measureInWindow((_x, y, _width, height) => {
        const next = Math.max(0, Math.round(y + height - event.endCoordinates.screenY));

        if (isIos && event.duration) {
          LayoutAnimation.configureNext(LayoutAnimation.create(event.duration, 'keyboard', 'opacity'));
        }

        setOverlap(next);
      });
    };

    const onHide = (event: { duration?: number }) => {
      if (isIos && event.duration) {
        LayoutAnimation.configureNext(LayoutAnimation.create(event.duration, 'keyboard', 'opacity'));
      }

      setOverlap(0);
    };

    const subscriptions = [
      Keyboard.addListener(isIos ? 'keyboardWillChangeFrame' : 'keyboardDidShow', onShow),
      Keyboard.addListener(isIos ? 'keyboardWillHide' : 'keyboardDidHide', onHide),
    ];

    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);

  return { ref, overlap };
}
