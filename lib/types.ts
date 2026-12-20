export type Service = { name: string; price: string; desc?: string };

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
};

export type PlanId = "monthly" | "onetime" | "none"; // none = AI receptionist only, no website
