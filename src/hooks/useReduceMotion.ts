import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True while the system setting "reduce motion" is on. Decorative loops (pulse, shimmer) stop then. */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    let active = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduce(enabled);
      })
      .catch(() => undefined);

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduce;
}
