import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useScoreboardColors, type ScoreboardTone } from '@/src/components/ScoreboardCard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, space } from '@/src/theme/spacing';
import { font, typeStyles } from '@/src/theme/typography';

const BAR_HEIGHT = 4;
const DOT_SIZE = 4;
const PRESSED_OPACITY = 0.7;

// The band passes its tone down, so cells, figures and bars pick the matching colors.
const ToneContext = createContext<ScoreboardTone>('accent');

function useBandColors() {
    return useScoreboardColors(useContext(ToneContext));
}

/**
 * A row of `StatBandCell`s between hairlines. `accent` is the tinted look of the scoreboards,
 * `plain` the normal card surface.
 */
export function StatBand({ tone = 'accent', children }: { tone?: ScoreboardTone; children: ReactNode }) {
    const board = useScoreboardColors(tone);

    return (
        <ToneContext.Provider value={tone}>
            <View style={[styles.strip, { backgroundColor: board.surface, borderColor: board.line }]}>{children}</View>
        </ToneContext.Provider>
    );
}

/** One cell of the band: figures on top, an optional mini bar at the bottom. Pressable when `onPress` is set. */
export function StatBandCell({ flex, divider, label, onPress, children }: {
    flex: number;
    divider: boolean;
    // Accessibility label, the cell reads as one element
    label: string;
    onPress?: () => void;
    children: ReactNode;
}) {
    const { line } = useBandColors();
    const style = [styles.cell, { flex }, divider && { borderLeftWidth: 1, borderLeftColor: line }];

    if (!onPress) {
        return (
            <View accessible accessibilityLabel={label} style={style}>
                {children}
            </View>
        );
    }

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={({ pressed }) => [...style, pressed && styles.pressed]}
        >
            {children}
        </Pressable>
    );
}

/** Small label above a number. `accent` colors the number like the scoreboard's main figure. */
export function StatBandFigure({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
    const { colors } = useTheme();
    const board = useBandColors();

    return (
        <View style={styles.figure}>
            <Text style={[typeStyles.caption, font('600'), { color: colors.inkMuted }]} numberOfLines={1}>
                {label}
            </Text>
            <Text style={[typeStyles.numMd, { color: accent ? board.number : board.text }]} numberOfLines={1}>
                {value}
            </Text>
        </View>
    );
}

/** Two figures side by side that share the bar below them. */
export function StatBandFigurePair({ children }: { children: ReactNode }) {
    return <View style={styles.pair}>{children}</View>;
}

/** A thin bar filled to `fraction` (0 to 1) in the accent. */
export function StatBandBar({ fraction }: { fraction: number }) {
    const { colors } = useTheme();
    const { track } = useBandColors();

    return (
        <View style={[styles.bar, { backgroundColor: track }]}>
            <View style={[styles.barFill, { width: `${fraction * 100}%`, backgroundColor: colors.accent }]} />
        </View>
    );
}

/** `count` small accent dots, e.g. one per player. */
export function StatBandDots({ count }: { count: number }) {
    const { colors } = useTheme();

    return (
        <View style={styles.dots}>
            {Array.from({ length: count }, (_, index) => (
                <View key={index} style={[styles.dot, { backgroundColor: colors.accent }]} />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    strip: {
        flexDirection: 'row',
        borderRadius: radius.md,
        borderWidth: 1,
        paddingVertical: space[3],
    },
    cell: {
        paddingHorizontal: space[3],
        gap: space[2],
        justifyContent: 'space-between',
    },
    pressed: {
        opacity: PRESSED_OPACITY,
    },
    figure: {
        flex: 1,
        gap: space.half,
    },
    pair: {
        flexDirection: 'row',
        gap: space[3],
    },
    bar: {
        height: BAR_HEIGHT,
        borderRadius: radius.full,
        overflow: 'hidden',
    },
    barFill: {
        height: '100%',
        borderRadius: radius.full,
    },
    dots: {
        flexDirection: 'row',
        gap: space.half,
        height: BAR_HEIGHT,
    },
    dot: {
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: radius.full,
    },
});
