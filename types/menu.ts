// Categories come from the POS admin (Coffee, Matcha, Tea, Food, ...)
export type MenuCategory = string;

export interface MenuItem {
  id: number;
  name: string;
  /** Empty when it only comes in L. With no priceL either, it is shown but cannot be ordered. */
  priceM: string;
  priceL?: string;
  image: string;
  description: string;
  category: MenuCategory;
  /** Sold as one thing, with no cup size. */
  noSize?: boolean;
  /** Food or an activity, so no sweetness level. */
  notDrink?: boolean;
}
