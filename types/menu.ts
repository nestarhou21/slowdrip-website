// Categories come from the POS admin (Coffee, Matcha, Tea, Food, ...)
export type MenuCategory = string;

export interface MenuItem {
  id: number;
  name: string;
  /** Empty when it only comes in L. With no priceL either, staff give the price at the counter. */
  priceM: string;
  priceL?: string;
  image: string;
  description: string;
  category: MenuCategory;
  /** Sold as one thing, with no cup size. */
  noSize?: boolean;
  /** Drinks also ask for a sugar level. */
  drink?: boolean;
  /** How many seasonal drinks come with it, already in its price. */
  drinksIncluded?: number;
  /** From the hot drinks list. Some share a name with an iced drink. */
  hot?: boolean;
}
