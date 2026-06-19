import { useRef } from 'react';
import { PanResponder } from 'react-native';
import { withTiming, type SharedValue } from 'react-native-reanimated';

interface SwipeOptions {
  // Drag distance (px) past which the sheet closes on release.
  closeThreshold?: number;
  // Downward fling velocity past which the sheet closes regardless of distance.
  velocityThreshold?: number;
}

/**
 * Drag-down-to-dismiss for a bottom sheet driven by a Reanimated `translateY`.
 * Spread the returned handlers onto the sheet's handle/grabber area:
 *
 *   const drag = useSwipeDownToClose(translateY, close);
 *   <View {...drag}> ...handle... </View>
 *
 * `onClose` should run the sheet's own slide-out animation (it's invoked from
 * the current dragged position, so the close stays smooth).
 */
export function useSwipeDownToClose(
  translateY: SharedValue<number>,
  onClose: () => void,
  options?: SwipeOptions
) {
  const closeThreshold = options?.closeThreshold ?? 110;
  const velocityThreshold = options?.velocityThreshold ?? 0.6;

  // Keep the latest onClose without recreating the PanResponder.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const startY = useRef(0);

  const responder = useRef(
    PanResponder.create({
      // Only claim the gesture for a clear downward drag, so taps still work.
      onMoveShouldSetPanResponder: (_evt, g) => g.dy > 8 && g.dy > Math.abs(g.dx) * 1.5,
      onPanResponderGrant: () => {
        startY.current = translateY.value;
      },
      onPanResponderMove: (_evt, g) => {
        const next = startY.current + g.dy;
        translateY.value = next > 0 ? next : 0; // downward only
      },
      onPanResponderRelease: (_evt, g) => {
        if (g.dy > closeThreshold || g.vy > velocityThreshold) {
          onCloseRef.current();
        } else {
          translateY.value = withTiming(0, { duration: 200 });
        }
      },
      onPanResponderTerminate: () => {
        translateY.value = withTiming(0, { duration: 200 });
      },
    })
  ).current;

  return responder.panHandlers;
}
