import React from 'react';
import {
  Briefcase,
  Car,
  ChefHat,
  Coffee,
  Cross,
  Hammer,
  Landmark,
  Scissors,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Store,
  Utensils,
  Wrench,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  ShoppingBag,
  ShoppingCart,
  Cross,
  Shirt,
  Smartphone,
  Coffee,
  Utensils,
  ChefHat,
  Hammer,
  Car,
  Scissors,
  Wrench,
  Landmark,
  Briefcase,
  Store,
};

export function CategoryIcon({
  name,
  className = 'w-5 h-5',
}: {
  name: string;
  className?: string;
}) {
  const Comp = ICON_MAP[name] || Store;
  return <Comp className={className} />;
}
