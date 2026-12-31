export interface Product {
  name: string;
  /** 模型的代號，components/shop/products.js 用它造 3D 商品 */
  id: string;
  priceRange: [number, number];
}

export const PRODUCTS: Product[] = [
  { id: "lemon", name: "檸檬", priceRange: [30, 40] },
  { id: "onion", name: "洋蔥", priceRange: [30, 40] },
  { id: "baseball", name: "棒球", priceRange: [80, 150] },
  { id: "apple", name: "蘋果", priceRange: [60, 100] },
  { id: "croissant", name: "可頌", priceRange: [35, 55] },
  { id: "cleaner", name: "清潔劑", priceRange: [90, 110] },
  { id: "gamepad", name: "遊戲手把", priceRange: [800, 1500] },
  { id: "gloves", name: "園藝手套", priceRange: [100, 250] },
  { id: "lightbulb", name: "LED燈泡", priceRange: [90, 160] },
  { id: "measuring-tape", name: "捲尺", priceRange: [150, 350] },
  { id: "coffee", name: "咖啡", priceRange: [100, 180] },
  { id: "robot", name: "玩具機器人", priceRange: [500, 800] },
  { id: "toilet-paper", name: "衛生紙", priceRange: [20, 40] },
  { id: "chips", name: "洋芋片", priceRange: [30, 50] },
  { id: "bottle", name: "礦泉水", priceRange: [10, 25] },
  { id: "hamburger", name: "漢堡", priceRange: [90, 200] },
  { id: "cola", name: "可樂", priceRange: [25, 40] },
  { id: "noodles", name: "泡麵", priceRange: [40, 60] },
  { id: "volleyball", name: "排球", priceRange: [200, 500] },
  { id: "magic-cube", name: "魔術方塊", priceRange: [120, 250] },
  { id: "fries", name: "薯條", priceRange: [65, 65] },
  { id: "milk-tea", name: "珍珠奶茶", priceRange: [55, 70] },
  { id: "ice-cream", name: "冰淇淋", priceRange: [40, 70] },
  { id: "hotdog", name: "熱狗", priceRange: [40, 60] },
  { id: "candied-haws", name: "糖葫蘆", priceRange: [40, 60] },
  { id: "recorder", name: "直笛", priceRange: [200, 400] },
  { id: "pizza", name: "披薩", priceRange: [40, 70] },
];
