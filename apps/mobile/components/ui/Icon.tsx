import { Ionicons } from "@expo/vector-icons";
import AlarmClock from "lucide-react-native/icons/alarm-clock";
import Apple from "lucide-react-native/icons/apple";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import ArrowUp from "lucide-react-native/icons/arrow-up";
import AudioLines from "lucide-react-native/icons/audio-lines";
import Ban from "lucide-react-native/icons/ban";
import Bell from "lucide-react-native/icons/bell";
import BookOpen from "lucide-react-native/icons/book-open";
import Bookmark from "lucide-react-native/icons/bookmark";
import Camera from "lucide-react-native/icons/camera";
import Check from "lucide-react-native/icons/check";
import CheckCheck from "lucide-react-native/icons/check-check";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Circle from "lucide-react-native/icons/circle";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CircleCheck from "lucide-react-native/icons/circle-check";
import CircleDot from "lucide-react-native/icons/circle-dot";
import CircleMinus from "lucide-react-native/icons/circle-minus";
import CircleUserRound from "lucide-react-native/icons/circle-user-round";
import Clock from "lucide-react-native/icons/clock";
import CloudOff from "lucide-react-native/icons/cloud-off";
import Coffee from "lucide-react-native/icons/coffee";
import Compass from "lucide-react-native/icons/compass";
import Contrast from "lucide-react-native/icons/contrast";
import CornerDownRight from "lucide-react-native/icons/corner-down-right";
import CreditCard from "lucide-react-native/icons/credit-card";
import Earth from "lucide-react-native/icons/earth";
import Egg from "lucide-react-native/icons/egg";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import EllipsisVertical from "lucide-react-native/icons/ellipsis-vertical";
import Expand from "lucide-react-native/icons/expand";
import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import FileText from "lucide-react-native/icons/file-text";
import Fish from "lucide-react-native/icons/fish";
import Flag from "lucide-react-native/icons/flag";
import Flame from "lucide-react-native/icons/flame";
import FlaskConical from "lucide-react-native/icons/flask-conical";
import GalleryVerticalEnd from "lucide-react-native/icons/gallery-vertical-end";
import Gauge from "lucide-react-native/icons/gauge";
import Globe from "lucide-react-native/icons/globe";
import Heart from "lucide-react-native/icons/heart";
import House from "lucide-react-native/icons/house";
import IceCreamCone from "lucide-react-native/icons/ice-cream-cone";
import ImageIcon from "lucide-react-native/icons/image";
import Images from "lucide-react-native/icons/images";
import Info from "lucide-react-native/icons/info";
import Languages from "lucide-react-native/icons/languages";
import Leaf from "lucide-react-native/icons/leaf";
import Link from "lucide-react-native/icons/link";
import List from "lucide-react-native/icons/list";
import Lock from "lucide-react-native/icons/lock";
import LogOut from "lucide-react-native/icons/log-out";
import Mail from "lucide-react-native/icons/mail";
import MailOpen from "lucide-react-native/icons/mail-open";
import MapPin from "lucide-react-native/icons/map-pin";
import MessageCircle from "lucide-react-native/icons/message-circle";
import MessagesSquare from "lucide-react-native/icons/messages-square";
import Mic from "lucide-react-native/icons/mic";
import Moon from "lucide-react-native/icons/moon";
import Pause from "lucide-react-native/icons/pause";
import Pencil from "lucide-react-native/icons/pencil";
import PersonStanding from "lucide-react-native/icons/person-standing";
import Pizza from "lucide-react-native/icons/pizza";
import Play from "lucide-react-native/icons/play";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Sandwich from "lucide-react-native/icons/sandwich";
import Search from "lucide-react-native/icons/search";
import Send from "lucide-react-native/icons/send";
import SendHorizontal from "lucide-react-native/icons/send-horizontal";
import Share2 from "lucide-react-native/icons/share-2";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import ShoppingBasket from "lucide-react-native/icons/shopping-basket";
import ShoppingCart from "lucide-react-native/icons/shopping-cart";
import SlidersHorizontal from "lucide-react-native/icons/sliders-horizontal";
import Smartphone from "lucide-react-native/icons/smartphone";
import Smile from "lucide-react-native/icons/smile";
import Sparkles from "lucide-react-native/icons/sparkles";
import Square from "lucide-react-native/icons/square";
import SquareCheckBig from "lucide-react-native/icons/square-check-big";
import SquarePen from "lucide-react-native/icons/square-pen";
import Star from "lucide-react-native/icons/star";
import Sun from "lucide-react-native/icons/sun";
import Tag from "lucide-react-native/icons/tag";
import Timer from "lucide-react-native/icons/timer";
import Trash2 from "lucide-react-native/icons/trash-2";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import Type from "lucide-react-native/icons/type";
import Undo2 from "lucide-react-native/icons/undo-2";
import UserRound from "lucide-react-native/icons/user-round";
import Users from "lucide-react-native/icons/users";
import UtensilsCrossed from "lucide-react-native/icons/utensils-crossed";
import Wine from "lucide-react-native/icons/wine";
import X from "lucide-react-native/icons/x";
import Zap from "lucide-react-native/icons/zap";
import type { ComponentProps } from "react";
import { useColors } from "@/lib/theme-context";
import type { ColorToken } from "@/lib/theme/tokens";

type LucideIcon = typeof House;
/** A Lucide glyph; `filled` paints the outline solid (Lucide ships outlines only). */
type Glyph = { icon: LucideIcon; filled?: boolean };

const o = (icon: LucideIcon): Glyph => ({ icon });
const f = (icon: LucideIcon): Glyph => ({ icon, filled: true });

/**
 * The app's icon vocabulary. Names are the original (Ionicons-style) names so
 * call sites read the same; each maps to one Lucide glyph. Solid variants are
 * kept only where "filled" carries meaning (saved, liked, rated, media state);
 * everything else is the same outline so the whole app shares one stroke.
 * Brand logos (Lucide has none) stay on Ionicons — see BRAND below.
 */
const GLYPHS = {
  add: o(Plus),
  alarm: o(AlarmClock),
  albums: o(GalleryVerticalEnd),
  "albums-outline": o(GalleryVerticalEnd),
  alert: o(TriangleAlert),
  "alert-circle": o(CircleAlert),
  "alert-circle-outline": o(CircleAlert),
  "arrow-back": o(ArrowLeft),
  "arrow-forward": o(ArrowRight),
  "arrow-undo": o(Undo2),
  "arrow-up": o(ArrowUp),
  "audio-lines": o(AudioLines),
  "ban-outline": o(Ban),
  "basket-outline": o(ShoppingBasket),
  "beaker-outline": o(FlaskConical),
  body: o(PersonStanding),
  "book-outline": o(BookOpen),
  bookmark: f(Bookmark),
  "bookmark-outline": o(Bookmark),
  "cafe-outline": o(Coffee),
  camera: o(Camera),
  "camera-outline": o(Camera),
  card: o(CreditCard),
  "cart-outline": o(ShoppingCart),
  chatbubble: o(MessageCircle),
  "chatbubble-outline": o(MessageCircle),
  "chatbubbles-outline": o(MessagesSquare),
  checkbox: o(SquareCheckBig),
  checkmark: o(Check),
  "checkmark-circle": o(CircleCheck),
  "checkmark-done": o(CheckCheck),
  "chevron-back": o(ChevronLeft),
  "chevron-forward": o(ChevronRight),
  close: o(X),
  "cloud-offline-outline": o(CloudOff),
  compass: o(Compass),
  "compass-outline": o(Compass),
  "contrast-outline": o(Contrast),
  create: o(SquarePen),
  "create-outline": o(SquarePen),
  "document-text-outline": o(FileText),
  "earth-outline": o(Earth),
  "egg-outline": o(Egg),
  "ellipse-outline": o(Circle),
  "ellipsis-horizontal": o(Ellipsis),
  "ellipsis-vertical": o(EllipsisVertical),
  "expand-outline": o(Expand),
  "eye-off-outline": o(EyeOff),
  "eye-outline": o(Eye),
  "fast-food-outline": o(Sandwich),
  "fish-outline": o(Fish),
  "flag-outline": o(Flag),
  "flame-outline": o(Flame),
  "flash-outline": o(Zap),
  "globe-outline": o(Globe),
  "happy-outline": o(Smile),
  heart: f(Heart),
  "heart-outline": o(Heart),
  home: o(House),
  "home-outline": o(House),
  "ice-cream-outline": o(IceCreamCone),
  "image-outline": o(ImageIcon),
  images: o(Images),
  "information-circle": o(Info),
  language: o(Languages),
  "language-outline": o(Languages),
  leaf: o(Leaf),
  "leaf-outline": o(Leaf),
  link: o(Link),
  "link-outline": o(Link),
  "list-outline": o(List),
  "location-outline": o(MapPin),
  "lock-closed": o(Lock),
  "lock-closed-outline": o(Lock),
  "log-out-outline": o(LogOut),
  "mail-outline": o(Mail),
  "mail-unread-outline": o(MailOpen),
  mic: o(Mic),
  "mic-outline": o(Mic),
  "moon-outline": o(Moon),
  notifications: o(Bell),
  "notifications-outline": o(Bell),
  "nutrition-outline": o(Apple),
  "options-outline": o(SlidersHorizontal),
  "paper-plane-outline": o(Send),
  pause: f(Pause),
  "pencil-outline": o(Pencil),
  "people-outline": o(Users),
  person: o(UserRound),
  "person-outline": o(UserRound),
  "person-circle-outline": o(CircleUserRound),
  "phone-portrait-outline": o(Smartphone),
  "pizza-outline": o(Pizza),
  play: f(Play),
  "pricetag-outline": o(Tag),
  radio: o(CircleDot),
  "radio-button-off": o(Circle),
  "radio-button-on": o(CircleDot),
  refresh: o(RefreshCw),
  "remove-circle-outline": o(CircleMinus),
  "restaurant-outline": o(UtensilsCrossed),
  "return-down-forward-outline": o(CornerDownRight),
  search: o(Search),
  "search-outline": o(Search),
  send: o(SendHorizontal),
  "share-outline": o(Share2),
  "shield-checkmark-outline": o(ShieldCheck),
  sparkles: o(Sparkles),
  "sparkles-outline": o(Sparkles),
  "speedometer-outline": o(Gauge),
  star: f(Star),
  "star-outline": o(Star),
  stop: f(Square),
  "sunny-outline": o(Sun),
  text: o(Type),
  time: o(Clock),
  "time-outline": o(Clock),
  "timer-outline": o(Timer),
  "trash-outline": o(Trash2),
  "wine-outline": o(Wine),
} satisfies Record<string, Glyph>;

/** Brand marks Lucide doesn't draw; rendered with Ionicons' official logos. */
const BRAND = { "logo-instagram": "logo-instagram" } as const satisfies Record<string, ComponentProps<typeof Ionicons>["name"]>;

export type IconName = keyof typeof GLYPHS | keyof typeof BRAND;

/** Icon sizes used across the app. */
export const ICON_SIZE = { xs: 14, sm: 16, md: 20, lg: 24, xl: 28 } as const;

/** One stroke for the whole app; small glyphs get a touch more so they don't thin out. */
function strokeFor(px: number) {
  return px <= 16 ? 2.1 : 1.85;
}

/**
 * The app's only icon primitive: Lucide (one consistent outline family).
 * `color` is a theme token ("primary", "muted"…) or any raw colour string.
 */
export function Icon({
  name,
  size = "md",
  color = "ink",
  accessibilityLabel,
}: {
  name: IconName;
  size?: keyof typeof ICON_SIZE | number;
  color?: ColorToken | (string & {});
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  const resolved = color in colors ? colors[color as ColorToken] : color;
  const px = typeof size === "number" ? size : ICON_SIZE[size];
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityLabel, accessibilityRole: "image" as const }
    : { accessible: false };

  if (name in BRAND) {
    return <Ionicons name={BRAND[name as keyof typeof BRAND]} size={px} color={resolved} {...a11y} />;
  }
  const glyph: Glyph = GLYPHS[name as keyof typeof GLYPHS];
  const Glyph = glyph.icon;
  return (
    <Glyph
      size={px}
      color={resolved}
      strokeWidth={strokeFor(px)}
      fill={glyph.filled ? resolved : "none"}
      {...a11y}
    />
  );
}
