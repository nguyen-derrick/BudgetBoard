import {
  Baby,
  Bus,
  Camera,
  Car,
  Coffee,
  Coins,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Leaf,
  Music,
  PawPrint,
  PiggyBank,
  Plane,
  Plug,
  ReceiptText,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Star,
  Ticket,
  Umbrella,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { Category, Goal } from '../types';

/* One colour and icon per category. The colour belongs to the category, so it
   never changes when the order does. First value is light mode, second is dark. */
export const COLOURS: Record<string, [string, string]> = {
  Amber: ['#d98a04', '#dc9a33'],
  Red: ['#d92b4b', '#ee6f83'],
  Violet: ['#7a4fd6', '#a288ec'],
  Leaf: ['#4c8c2b', '#7dba5a'],
  Blue: ['#2f6be6', '#6b9cf5'],
  Pink: ['#c2569b', '#d983b8'],
  Orange: ['#d9621e', '#ee8a4e'],
  Brown: ['#7b6a55', '#b3a28c'],
};

export const ICONS: Record<string, LucideIcon> = {
  Basket: ShoppingBasket,
  Meal: Utensils,
  Coffee,
  Bag: ShoppingBag,
  Clothes: Shirt,
  Ticket,
  Music,
  Games: Gamepad2,
  Bus,
  Car,
  Plane,
  Health: HeartPulse,
  Gym: Dumbbell,
  Pet: PawPrint,
  Baby,
  School: GraduationCap,
  Gift,
  Home,
  Sofa,
  Garden: Leaf,
  Phone: Smartphone,
  Laptop,
  Camera,
  Power: Plug,
  Repeat,
  Savings: PiggyBank,
  Insurance: Umbrella,
  Star,
  Receipt: ReceiptText,
};

const DEFAULTS: Record<string, [colour: string, icon: string]> = {
  cat_gro: ['Amber', 'Basket'],
  cat_eat: ['Red', 'Meal'],
  cat_shop: ['Violet', 'Bag'],
  cat_fun: ['Leaf', 'Ticket'],
  cat_trans: ['Blue', 'Bus'],
  cat_health: ['Pink', 'Health'],
  cat_rent: ['Brown', 'Home'],
  cat_util: ['Orange', 'Power'],
  cat_subs: ['Violet', 'Repeat'],
  cat_other: ['Brown', 'Receipt'],
};

export type Look = { colour: string; icon: LucideIcon; colourName: string; iconName: string };

export function lookOf(id: string, category: Category | undefined, dark: boolean): Look {
  if (id === 'cat_income') return { colour: dark ? '#8cc56a' : '#3f7d20', icon: Coins, colourName: 'Leaf', iconName: 'Coins' };
  const [colour, icon] = DEFAULTS[id] ?? ['Brown', 'Receipt'];
  const colourName = category?.colour && category.colour in COLOURS ? category.colour : colour;
  const iconName = category?.icon && category.icon in ICONS ? category.icon : icon;
  return { colour: COLOURS[colourName][dark ? 1 : 0], icon: ICONS[iconName], colourName, iconName };
}

/** A goal without its own look is a green piggy bank. */
export function goalLook(goal: Goal, dark: boolean): Look {
  const colourName = goal.colour && goal.colour in COLOURS ? goal.colour : 'Leaf';
  const iconName = goal.icon && goal.icon in ICONS ? goal.icon : 'Savings';
  return { colour: COLOURS[colourName][dark ? 1 : 0], icon: ICONS[iconName], colourName, iconName };
}
