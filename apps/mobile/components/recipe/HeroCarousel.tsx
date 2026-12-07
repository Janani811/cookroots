import { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { RecipeCard, type CardRecipe } from "@/components/recipe/RecipeCard";
import { AnimatedScrollView, AnimatedView } from "@/components/ui/animated";
import { haptics } from "@/lib/haptics";

const GUTTER = 20;
const GAP = 12;

function Dot({ index, progress }: { index: number; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const distance = Math.abs(progress.value - index);
    return {
      width: interpolate(distance, [0, 1], [22, 7], Extrapolation.CLAMP),
      opacity: interpolate(distance, [0, 1], [1, 0.35], Extrapolation.CLAMP),
    };
  });
  return <AnimatedView className="h-[7px] rounded-full bg-primary" style={style} />;
}

/**
 * Swipeable editorial hero: one feature card per page with a peek of the next,
 * snapping, and pagination pills that stretch with the scroll.
 */
export function HeroCarousel({
  recipes,
  kicker,
  onOpen,
}: {
  recipes: CardRecipe[];
  kicker?: string;
  onOpen: (id: string) => void;
}) {
  const { width: screenWidth } = useWindowDimensions();
  // A single card fills the row; several leave a peek of the next one.
  const cardWidth = recipes.length > 1 ? screenWidth - GUTTER * 2 - 18 : screenWidth - GUTTER * 2;
  const interval = cardWidth + GAP;
  const progress = useSharedValue(0);
  const [page, setPage] = useState(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    progress.value = e.contentOffset.x / interval;
  });

  if (recipes.length === 0) return null;

  return (
    <View accessibilityLabel={`Featured recipes, ${page + 1} of ${recipes.length}`}>
      <AnimatedScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={interval}
        snapToAlignment="start"
        disableIntervalMomentum
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => {
          const next = Math.round(e.nativeEvent.contentOffset.x / interval);
          if (next !== page) {
            setPage(next);
            haptics.select();
          }
        }}
        style={{ marginHorizontal: -GUTTER }}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: GAP }}
      >
        {recipes.map((r) => (
          <View key={r.id} style={{ width: cardWidth }}>
            <RecipeCard variant="feature" kicker={kicker} recipe={r} className="flex-1" onPress={() => onOpen(r.id)} />
          </View>
        ))}
      </AnimatedScrollView>
      {recipes.length > 1 ? (
        <View className="mt-4 flex-row items-center justify-center gap-1.5" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {recipes.map((r, i) => (
            <Dot key={r.id} index={i} progress={progress} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
