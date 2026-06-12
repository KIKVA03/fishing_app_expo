import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import React, { useEffect } from "react";
import { Dimensions, Pressable, StyleSheet, View } from "react-native";
import Animated, {
    Easing,
    type SharedValue,
    useAnimatedProps,
    useAnimatedStyle,
    useSharedValue,
    withSequence,
    withSpring,
    withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

export const TAB_BAR_HEIGHT = 64;

const SCREEN_WIDTH = Dimensions.get("window").width;
const ROW_PADDING = 16;
const FAB_SIZE = 52;
const FAB_OVERHANG = 26;
const NOTCH_DEPTH = 34;
const NOTCH_HALF_SPAN = 54;
const CORNER_RADIUS = 16;

const SPRING = { damping: 15, stiffness: 170, mass: 0.8 };

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface TabConfig {
    emoji: string;
    label: string;
}

const TAB_CONFIG: Record<string, TabConfig> = {
    profile: { emoji: "👤", label: "პროფილი" },
    index: { emoji: "🗺️", label: "რუკა" },
    ranking: { emoji: "🏆", label: "რანკინგი" },
};

function slotCenterX(index: number, count: number): number {
    "worklet";
    return ROW_PADDING + ((index + 0.5) * (SCREEN_WIDTH - ROW_PADDING * 2)) / count;
}

// Keeps the notch curve clear of the rounded corners on very narrow screens.
function clampNotchX(x: number): number {
    "worklet";
    const min = CORNER_RADIUS + NOTCH_HALF_SPAN + 2;
    return Math.min(Math.max(x, min), SCREEN_WIDTH - min);
}

function buildBarPath(height: number, center: number): string {
    "worklet";
    return [
        `M0 ${height}`,
        `L0 ${CORNER_RADIUS}`,
        `Q0 0 ${CORNER_RADIUS} 0`,
        `L${center - NOTCH_HALF_SPAN} 0`,
        `C${center - 30} 0 ${center - 34} ${NOTCH_DEPTH} ${center} ${NOTCH_DEPTH}`,
        `C${center + 34} ${NOTCH_DEPTH} ${center + 30} 0 ${center + NOTCH_HALF_SPAN} 0`,
        `L${SCREEN_WIDTH - CORNER_RADIUS} 0`,
        `Q${SCREEN_WIDTH} 0 ${SCREEN_WIDTH} ${CORNER_RADIUS}`,
        `L${SCREEN_WIDTH} ${height}`,
        "Z",
    ].join(" ");
}

// Emoji inside the sliding circle: crossfades as the circle travels between tabs.
function CircleEmoji({
    emoji,
    index,
    position,
}: {
    emoji: string;
    index: number;
    position: SharedValue<number>;
}) {
    const style = useAnimatedStyle(() => {
        const visibility = Math.max(0, 1 - Math.abs(position.value - index));
        return {
            opacity: visibility,
            transform: [{ scale: 0.4 + 0.6 * visibility }],
        };
    });
    return <Animated.Text style={[styles.circleEmoji, style]}>{emoji}</Animated.Text>;
}

function TabSlot({
    emoji,
    label,
    index,
    position,
    focused,
    onPress,
    onPressIn,
    onPressOut,
}: TabConfig & {
    index: number;
    position: SharedValue<number>;
    focused: boolean;
    onPress: () => void;
    onPressIn: () => void;
    onPressOut: () => void;
}) {
    // In-bar icon hides as the circle arrives (the icon "moves up" into the circle).
    const iconStyle = useAnimatedStyle(() => {
        const away = Math.min(1, Math.abs(position.value - index));
        return {
            opacity: 0.6 * away,
            transform: [{ translateY: -8 * (1 - away) }, { scale: 0.85 + 0.15 * away }],
        };
    });

    const labelStyle = useAnimatedStyle(() => {
        const here = Math.max(0, 1 - Math.abs(position.value - index));
        return {
            opacity: here,
            transform: [{ translateY: 5 * (1 - here) }],
        };
    });

    return (
        <Pressable
            style={styles.tabSlot}
            onPress={onPress}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            hitSlop={{ top: FAB_OVERHANG }}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
        >
            <Animated.Text style={[styles.tabEmoji, iconStyle]}>{emoji}</Animated.Text>
            <Animated.Text style={[styles.tabLabel, labelStyle]} numberOfLines={1}>
                {label}
            </Animated.Text>
        </Pressable>
    );
}

export default function FishingTabBar({ state, navigation }: BottomTabBarProps) {
    const insets = useSafeAreaInsets();
    const barHeight = TAB_BAR_HEIGHT + insets.bottom;
    const tabCount = state.routes.length;

    const position = useSharedValue(state.index);
    const dip = useSharedValue(0);
    const pressed = useSharedValue(0);
    const entrance = useSharedValue(1);

    useEffect(() => {
        position.value = withSpring(state.index, SPRING);
        dip.value = withSequence(
            withTiming(7, { duration: 110, easing: Easing.out(Easing.quad) }),
            withSpring(0, SPRING),
        );
    }, [state.index, position, dip]);

    useEffect(() => {
        entrance.value = withSpring(0, { damping: 16, stiffness: 140 });
    }, [entrance]);

    const entranceStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: entrance.value * (barHeight + FAB_OVERHANG) }],
    }));

    const barProps = useAnimatedProps(() => ({
        d: buildBarPath(barHeight, clampNotchX(slotCenterX(position.value, tabCount))),
    }));

    const circleStyle = useAnimatedStyle(() => ({
        transform: [
            {
                translateX: clampNotchX(slotCenterX(position.value, tabCount)) - FAB_SIZE / 2,
            },
            { translateY: dip.value },
            { scale: 1 - 0.08 * pressed.value },
        ],
    }));

    const handlePress = (routeKey: string, routeName: string, focused: boolean) => {
        const event = navigation.emit({
            type: "tabPress",
            target: routeKey,
            canPreventDefault: true,
        });
        if (!focused && !event.defaultPrevented) {
            navigation.navigate(routeName);
        }
    };

    return (
        <Animated.View
            style={[styles.root, { height: barHeight + FAB_OVERHANG }, entranceStyle]}
            pointerEvents="box-none"
        >
            <Svg width={SCREEN_WIDTH} height={barHeight} style={styles.barSvg}>
                <AnimatedPath animatedProps={barProps} fill="#ffffff" />
            </Svg>

            <Animated.View style={[styles.circle, circleStyle]} pointerEvents="none">
                {state.routes.map((route, index) => {
                    const config = TAB_CONFIG[route.name];
                    if (!config) return null;
                    return (
                        <CircleEmoji
                            key={route.key}
                            emoji={config.emoji}
                            index={index}
                            position={position}
                        />
                    );
                })}
            </Animated.View>

            <View style={[styles.row, { bottom: insets.bottom }]} pointerEvents="box-none">
                {state.routes.map((route, index) => {
                    const config = TAB_CONFIG[route.name];
                    if (!config) return null;
                    const focused = state.index === index;
                    return (
                        <TabSlot
                            key={route.key}
                            {...config}
                            index={index}
                            position={position}
                            focused={focused}
                            onPress={() => handlePress(route.key, route.name, focused)}
                            onPressIn={() => {
                                pressed.value = withTiming(1, { duration: 90 });
                            }}
                            onPressOut={() => {
                                pressed.value = withSpring(0, SPRING);
                            }}
                        />
                    );
                })}
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    root: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: "flex-end",
    },
    barSvg: {
        position: "absolute",
        left: 0,
        bottom: 0,
        shadowColor: "#0f172a",
        shadowOpacity: 0.14,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: -4 },
    },
    circle: {
        position: "absolute",
        top: 0,
        left: 0,
        width: FAB_SIZE,
        height: FAB_SIZE,
        borderRadius: 999,
        backgroundColor: "#10b981",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#047857",
        shadowOpacity: 0.4,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
        elevation: 8,
    },
    circleEmoji: {
        position: "absolute",
        fontSize: 24,
    },
    row: {
        position: "absolute",
        left: 0,
        right: 0,
        height: TAB_BAR_HEIGHT,
        flexDirection: "row",
        paddingHorizontal: ROW_PADDING,
    },
    tabSlot: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    tabEmoji: {
        fontSize: 23,
        marginBottom: 10,
    },
    tabLabel: {
        position: "absolute",
        bottom: 7,
        color: "#0ea5e9",
        fontSize: 10,
        fontWeight: "800",
    },
});
