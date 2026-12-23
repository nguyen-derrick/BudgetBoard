import {
  Bus,
  Coins,
  HeartPulse,
  Home,
  Plug,
  ReceiptText,
  Repeat,
  ShoppingBag,
  ShoppingBasket,
  Ticket,
  Utensils,
  type LucideIcon,
} from 'lucide-react';

/* One colour and icon per category. The colour belongs to the category, so it
   never changes when the order does. First value is light mode, second is dark. */
type Look = { colour: [string, string]; icon: LucideIcon };

const HUES: [string, string][] = [
  ['#d98a04', '#d18a1c'],
  ['#d92b4b', '#e2566d'],
  ['#7a4fd6', '#9474e6'],
  ['#0c9b8c', '#1fa295'],
  ['#2f6be6', '#4f86f0'],
  ['#c2569b', '#c766a6'],
];

const LOOKS: Record<string, Look> = {
  cat_gro: { colour: HUES[0], icon: ShoppingBasket },
  cat_eat: { colour: HUES[1], icon: Utensils },
  cat_shop: { colour: HUES[2], icon: ShoppingBag },
  cat_fun: { colour: HUES[3], icon: Ticket },
  cat_trans: { colour: HUES[4], icon: Bus },
  cat_health: { colour: HUES[5], icon: HeartPulse },
  cat_rent: { colour: ['#6b6155', '#a39888'], icon: Home },
  cat_util: { colour: ['#527a8f', '#7ba3b8'], icon: Plug },
  cat_subs: { colour: ['#5d7f2b', '#8fb25a'], icon: Repeat },
  cat_other: { colour: ['#8a8071', '#9a9082'], icon: ReceiptText },
  cat_income: { colour: ['#0b6b47', '#5ccb98'], icon: Coins },
};

export function lookOf(categoryId: string): Look {
  if (LOOKS[categoryId]) return LOOKS[categoryId];
  let h = 0;
  for (const ch of categoryId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { colour: HUES[h % HUES.length], icon: ReceiptText };
}

export function colourOf(categoryId: string, dark: boolean) {
  return lookOf(categoryId).colour[dark ? 1 : 0];
}
