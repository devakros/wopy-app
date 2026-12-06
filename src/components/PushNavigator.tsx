import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { NavEntry } from '../utils/navigationStack';

export const IOS_PUSH_EASE: [number, number, number, number] = [0.32, 0.72, 0, 1];
export const IOS_PUSH_DURATION = 0.3;

interface PushNavigatorProps {
  stack: NavEntry[];
  renderRoute: (entry: NavEntry, index: number, isTop: boolean) => React.ReactNode;
}

export const PushNavigator: React.FC<PushNavigatorProps> = ({
  stack,
  renderRoute,
}) => {
  const stackLength = stack.length;

  return (
    <div
      className="relative h-full w-full flex-1 overflow-hidden"
      data-testid="push-navigator"
    >
      <AnimatePresence initial={false}>
        {stack.map((entry, index) => {
          const isTop = index === stackLength - 1;
          const isRoot = index === 0;
          const targetX = isTop ? '0%' : '-30%';

          return (
            <motion.div
              key={entry.key}
              initial={isRoot ? false : { x: '100%' }}
              animate={{ x: targetX }}
              exit={
                isRoot || entry.silentExit
                  ? { opacity: 0, transition: { duration: 0 } }
                  : { x: '100%' }
              }
              transition={{
                duration: IOS_PUSH_DURATION,
                ease: IOS_PUSH_EASE,
              }}
              transformTemplate={({ x }) =>
                `translate3d(${x ?? '0%'}, 0, 0)`
              }
              style={{ zIndex: index + 1 }}
              aria-hidden={!isTop}
              inert={!isTop}
              data-testid={`nav-layer-${entry.route}`}
              data-active={isTop ? 'true' : 'false'}
              className={`absolute inset-0 flex h-full w-full flex-col overflow-hidden bg-[#F4F4F5] will-change-transform dark:bg-[#111115] ${
                isTop ? 'pointer-events-auto' : 'pointer-events-none'
              } ${
                !isRoot
                  ? 'shadow-[-10px_0_28px_rgba(0,0,0,0.10)] dark:shadow-[-10px_0_28px_rgba(0,0,0,0.45)]'
                  : ''
              }`}
            >
              {renderRoute(entry, index, isTop)}

              {/* Subtle dimming veil on underlying pushed-back screen */}
              {!isTop && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-50 bg-black/[0.06] dark:bg-black/25 transition-opacity duration-300"
                />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
