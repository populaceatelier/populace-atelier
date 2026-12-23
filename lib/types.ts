export type Service = { name: string; price: string; desc?: string; est?: boolean }; // est: a typical starting price, not the business's own

export type Business = {
  slug: string;
  name: string;
  trade: string;
  city: string;
  address: string;
  phone: string;
  hours: string;
  rating: number | null;
  reviewCount: number | null;
  tagline: string;
  services: Service[];
  photos: string[]; // image URLs from their Google listing or reviews
  reviews: { author: string; text: string; stars: number; photo?: string }[];
  mapsUrl: string;
  brand?: { colors?: string[]; logo?: string; font?: string; from?: string } | null; // read from their own website (lib/brand.ts)
};

export type PlanId = "bundle" | "monthly" | "onetime" | "none"; // bundle = AI receptionist + free website; none = AI receptionist, keeps their own website
