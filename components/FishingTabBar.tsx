import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { Dimensions, Image, Pressable, StyleSheet, View } from "react-native";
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
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from "react-native-svg";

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
    icon: number;
    label: string;
}

const TAB_CONFIG: Record<string, TabConfig> = {
    profile: { icon: require("../assets/user.png"), label: "პროფილი" },
    index: { icon: require("../assets/map.png"), label: "რუკა" },
    ranking: { icon: require("../assets/ranking.png"), label: "რანკინგი" },
};

// Left-to-right tab order, kept separate from the navigator's route order so the
// map can be the initial screen while profile still sits on the left.
const VISUAL_ORDER = ["profile", "index", "ranking"];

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

// Icon inside the sliding circle: crossfades as the circle travels between tabs.
function CircleIcon({
    icon,
    index,
    position,
}: {
    icon: number;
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
    return (
        <Animated.View style={[styles.circleIcon, style]}>
            <Image source={icon} style={styles.circleIconImage} resizeMode="contain" />
        </Animated.View>
    );
}

function TabSlot({
    icon,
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
            <Animated.View style={[styles.tabIcon, iconStyle]}>
                <Image source={icon} style={styles.tabIconImage} resizeMode="contain" />
            </Animated.View>
            <Animated.Text style={[styles.tabLabel, labelStyle]} numberOfLines={1}>
                {label}
            </Animated.Text>
        </Pressable>
    );
}

export default function FishingTabBar({ state, navigation }: BottomTabBarProps) {
    const insets = useSafeAreaInsets();
    const barHeight = TAB_BAR_HEIGHT + insets.bottom;

    const orderedRoutes = VISUAL_ORDER.map((name) =>
        state.routes.find((route) => route.name === name),
    ).filter((route): route is (typeof state.routes)[number] => Boolean(route));
    const tabCount = orderedRoutes.length;
    const activeRouteName = state.routes[state.index]?.name;
    const activeVisualIndex = Math.max(0, VISUAL_ORDER.indexOf(activeRouteName));

    const position = useSharedValue(activeVisualIndex);
    const dip = useSharedValue(0);
    const pressed = useSharedValue(0);
    const entrance = useSharedValue(1);

    useEffect(() => {
        position.value = withSpring(activeVisualIndex, SPRING);
        dip.value = withSequence(
            withTiming(7, { duration: 110, easing: Easing.out(Easing.quad) }),
            withSpring(0, SPRING),
        );
    }, [activeVisualIndex, position, dip]);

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
                <Defs>
                    <SvgLinearGradient id="tabBarGradient" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor="#022c22" />
                        <Stop offset="0.35" stopColor="#064e3b" />
                        <Stop offset="0.7" stopColor="#0f766e" />
                        <Stop offset="1" stopColor="#115e59" />
                    </SvgLinearGradient>
                </Defs>
                <AnimatedPath
                    animatedProps={barProps}
                    fill="url(#tabBarGradient)"
                    stroke="rgba(45, 212, 191, 0.35)"
                    strokeWidth={1.2}
                />
            </Svg>

            <Animated.View style={[styles.circle, circleStyle]} pointerEvents="none">
                <LinearGradient
                    colors={["#022c22", "#064e3b", "#0f766e", "#115e59"]}
                    locations={[0, 0.35, 0.7, 1]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                />
                {orderedRoutes.map((route, index) => {
                    const config = TAB_CONFIG[route.name];
                    if (!config) return null;
                    return (
                        <CircleIcon
                            key={route.key}
                            icon={config.icon}
                            index={index}
                            position={position}
                        />
                    );
                })}
            </Animated.View>

            <View style={[styles.row, { bottom: insets.bottom }]} pointerEvents="box-none">
                {orderedRoutes.map((route, index) => {
                    const config = TAB_CONFIG[route.name];
                    if (!config) return null;
                    const focused = route.name === activeRouteName;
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
        shadowColor: "#14b8a6",
        shadowOpacity: 0.3,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: -4 },
    },
    circle: {
        position: "absolute",
        top: 0,
        left: 0,
        width: FAB_SIZE,
        height: FAB_SIZE,
        borderRadius: 999,
        backgroundColor: "#064e3b",
        borderWidth: 1,
        borderColor: "rgba(45, 212, 191, 0.4)",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#14b8a6",
        shadowOpacity: 0.45,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
        elevation: 8,
    },
    circleIcon: {
        position: "absolute",
    },
    circleIconImage: {
        width: 33,
        height: 33,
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
    tabIcon: {
        marginBottom: 12,
    },
    tabIconImage: {
        width: 28,
        height: 28,
    },
    tabLabel: {
        position: "absolute",
        bottom: 6,
        color: "#5eead4",
        fontSize: 12,
        fontWeight: "800",
    },
});
