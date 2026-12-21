import type { CSSProperties } from "react";

type IconProps = {
  size?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
};

/**
 * "Iconos" implementados como imágenes SVG para el rediseño.
 * Se mantienen los mismos nombres/exportaciones para no romper imports.
 */
function imgIcon(name: string, alt: string) {
  return function IconImage({ size = 20, className, style, title }: IconProps) {
    return (
      <img
        src={`/img/ui/${name}.svg`}
        width={size}
        height={size}
        className={className}
        style={{ display: "inline-block", verticalAlign: "middle", flexShrink: 0, ...style }}
        alt={title ?? alt}
        aria-hidden={title ? undefined : true}
        loading="lazy"
        draggable={false}
      />
    );
  };
}

export const ArrowLeft = imgIcon("arrow-left", "");
export const ArrowRight = imgIcon("arrow-right", "");
export const Banknote = imgIcon("banknote", "");
export const Calendar = imgIcon("calendar", "");
export const Check = imgIcon("check", "");
export const ChefHat = imgIcon("chef-hat", "");
export const ChevronDown = imgIcon("chevron-down", "");
export const CircleCheck = imgIcon("circle-check", "");
export const CircleX = imgIcon("circle-x", "");
export const ClipboardList = imgIcon("clipboard-list", "");
export const Clock = imgIcon("clock", "");
export const CreditCard = imgIcon("credit-card", "");
export const Download = imgIcon("download", "");
export const Flame = imgIcon("flame", "");
export const ImageIcon = imgIcon("image", "");
export const Info = imgIcon("info", "");
export const Lock = imgIcon("lock", "");
export const LogOut = imgIcon("logout", "");
export const MapPin = imgIcon("map-pin", "");
export const Menu = imgIcon("menu", "");
export const Minus = imgIcon("minus", "");
export const Package = imgIcon("package", "");
export const Phone = imgIcon("phone", "");
export const Plus = imgIcon("plus", "");
export const Printer = imgIcon("printer", "");
export const QrCode = imgIcon("qr", "");
export const Receipt = imgIcon("receipt", "");
export const RefreshCw = imgIcon("refresh", "");
export const Save = imgIcon("save", "");
export const ScrollText = imgIcon("scroll-text", "");
export const Search = imgIcon("search", "");
export const Settings = imgIcon("settings", "");
export const ShieldCheck = imgIcon("shield-check", "");
export const ShoppingCart = imgIcon("cart", "");
export const Sparkles = imgIcon("sparkles", "");
export const Star = imgIcon("star", "");
export const Store = imgIcon("store", "");
export const Tag = imgIcon("tag", "");
export const Trash2 = imgIcon("trash", "");
export const TrendingUp = imgIcon("trending-up", "");
export const Truck = imgIcon("truck", "");
export const User = imgIcon("user", "");
export const Users = imgIcon("users", "");
export const Utensils = imgIcon("utensils", "");
export const Wallet = imgIcon("wallet", "");
export const X = imgIcon("x", "");
export const AlertTriangle = imgIcon("alert-triangle", "");
export const BarChart3 = imgIcon("bar-chart", "");
export const Home = imgIcon("home", "");
export const Mail = imgIcon("mail", "");
