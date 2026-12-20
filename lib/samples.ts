import type { Business } from "./types";

// Made-up example businesses, one per trade, so visitors can see a full proposal
// (six designs + working online booking demo) for a business like theirs.
// Example photos are free-to-use Unsplash photos (unsplash.com/license). Slugs all start with "sample". Booking on these is a demo: nothing gets booked.
type Sample = Business & { demoStaff: { name: string; days: number[]; start: string; end: string; photo?: string; title?: string }[]; minutes: Record<string, number> };

const phone = process.env.NEXT_PUBLIC_DEMO_NUMBER || "(214) 555-0147";
const maps = (q: string) => "https://maps.google.com/?q=" + encodeURIComponent(q);

export const SAMPLES: Record<string, Sample> = {
  sample: {
    slug: "sample", name: "Crown & Blade Barbers", trade: "Barbershop", city: "Dallas, TX", address: "123 Main St, Dallas, TX", phone,
    hours: "Tue–Sat 9am–7pm", rating: 4.9, reviewCount: 212, tagline: "Classic cuts. Sharp fades. No waiting.",
    services: [{ name: "Haircut", price: "$35", desc: "Classic cut, styled how you like it, with a hot towel finish." }, { name: "Skin fade", price: "$40", desc: "Fade down to the skin, sharp line-up included." }, { name: "Beard trim", price: "$20", desc: "Shape, line and hot towel." }, { name: "Cut + beard", price: "$50", desc: "Any cut plus a full beard shape-up." }],
    photos: ["https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=1200&q=70"], mapsUrl: maps("Crown & Blade Barbers Dallas"),
    reviews: [
      { author: "Marcus T.", text: "Best fade in town and they actually run on time.", stars: 5 },
      { author: "Jasmine R.", text: "Booked online at midnight, walked in the next day, done in 30 minutes.", stars: 5 },
      { author: "Devon L.", text: "Friendly crew, clean shop, fair prices.", stars: 5 },
    ],
    demoStaff: [{ name: "Marcus", days: [2, 3, 4, 5, 6], start: "09:00", end: "19:00", photo: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&h=300&q=70", title: "Owner · Master barber" }, { name: "Dre", days: [2, 3, 4, 5], start: "10:00", end: "18:00", photo: "https://images.unsplash.com/photo-1624395213043-fa2e123b2656?auto=format&fit=crop&w=300&h=300&q=70", title: "Barber · Fades" }, { name: "Tony", days: [4, 5, 6], start: "09:00", end: "17:00", photo: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&h=300&q=70", title: "Barber · Beards" }],
    minutes: { "Haircut": 30, "Skin fade": 30, "Beard trim": 15, "Cut + beard": 60 },
  },
  "sample-auto": {
    slug: "sample-auto", name: "Ironside Auto Care", trade: "Auto repair", city: "San Antonio, TX", address: "48 Commerce St, San Antonio, TX", phone,
    hours: "Mon–Fri 8am–6pm · Sat 9am–2pm", rating: 4.8, reviewCount: 341, tagline: "Honest repairs. Same-day oil changes.",
    services: [{ name: "Oil change", price: "$59", desc: "Full synthetic, new filter, fluid top-off and a quick safety check." }, { name: "Brake inspection", price: "Free", desc: "Pads, rotors and fluid checked. You get photos and a written quote." }, { name: "Tire rotation", price: "$29", desc: "Rotate and set pressure for even wear." }, { name: "Check engine diagnostic", price: "$89", desc: "We read the codes and find the actual cause." }],
    photos: ["https://images.unsplash.com/photo-1615906655593-ad0386982a0f?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1632733711679-529326f6db12?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1727893119356-1702fe921cf9?auto=format&fit=crop&w=1200&q=70"], mapsUrl: maps("Ironside Auto Care San Antonio"),
    reviews: [
      { author: "Ricardo M.", text: "Told me exactly what was wrong and didn't upsell me. Rare.", stars: 5 },
      { author: "Alyssa P.", text: "Booked an oil change online and was out in 40 minutes.", stars: 5 },
      { author: "Kevin H.", text: "They called back after hours and fit me in the next morning.", stars: 5 },
    ],
    demoStaff: [{ name: "Bay 1", days: [1, 2, 3, 4, 5, 6], start: "08:00", end: "18:00", title: "Service bay" }, { name: "Bay 2", days: [1, 2, 3, 4, 5], start: "08:00", end: "18:00", title: "Service bay" }],
    minutes: { "Oil change": 45, "Brake inspection": 30, "Tire rotation": 30, "Check engine diagnostic": 60 },
  },
  "sample-nails": {
    slug: "sample-nails", name: "Lumen Nail Studio", trade: "Nail salon", city: "Austin, TX", address: "900 S Congress Ave, Austin, TX", phone,
    hours: "Mon–Sat 10am–8pm · Sun 11am–5pm", rating: 4.9, reviewCount: 188, tagline: "Clean, calm, and always on time.",
    services: [{ name: "Gel manicure", price: "$45", desc: "Shape, cuticle care and gel color that lasts two weeks." }, { name: "Spa pedicure", price: "$55", desc: "Soak, scrub, massage and polish." }, { name: "Full set", price: "$65", desc: "Acrylic or hard gel, any shape and length." }, { name: "Fill", price: "$45", desc: "Fill for an existing set, new color included." }],
    photos: ["https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1619607146034-5a05296c8f9a?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1610992015762-45dca7fa3a85?auto=format&fit=crop&w=1200&q=70"], mapsUrl: maps("Lumen Nail Studio Austin"),
    reviews: [
      { author: "Priya S.", text: "My gel lasted three full weeks. Booking online is so easy.", stars: 5 },
      { author: "Tanya W.", text: "Spotless studio and the nicest techs.", stars: 5 },
      { author: "Chris B.", text: "Picked my tech and time in under a minute.", stars: 5 },
    ],
    demoStaff: [{ name: "Ana", days: [1, 2, 3, 4, 5, 6], start: "10:00", end: "18:00", photo: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=300&h=300&q=70", title: "Nail artist · Gel & art" }, { name: "Kim", days: [2, 3, 4, 5, 6, 0], start: "11:00", end: "20:00", photo: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&h=300&q=70", title: "Nail tech · Acrylics" }],
    minutes: { "Gel manicure": 45, "Spa pedicure": 60, "Full set": 75, "Fill": 45 },
  },
  "sample-restaurant": {
    slug: "sample-restaurant", name: "Olive & Ember Kitchen", trade: "Restaurant", city: "Houston, TX", address: "2210 Westheimer Rd, Houston, TX", phone,
    hours: "Tue–Sun 5pm–10pm", rating: 4.7, reviewCount: 526, tagline: "Wood-fired dinners, made from scratch.",
    services: [{ name: "Wood-fired flatbread", price: "$16" }, { name: "Ember steak", price: "$38" }, { name: "Seasonal pasta", price: "$24" }, { name: "Olive oil cake", price: "$11" }],
    photos: ["https://images.unsplash.com/photo-1706011465964-7a226eea129a?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1743615357582-375c0400064d?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1646656352194-7db15ee021bf?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1781479185752-1dbdcfcc168f?auto=format&fit=crop&w=1200&q=70"], mapsUrl: maps("Olive & Ember Kitchen Houston"),
    reviews: [
      { author: "Monique D.", text: "Reserved a table for six online in seconds. Food was incredible.", stars: 5 },
      { author: "Elena V.", text: "The steak alone is worth the drive.", stars: 5 },
      { author: "Jordan K.", text: "Warm service, great wine list, easy booking.", stars: 5 },
    ],
    demoStaff: [], minutes: {},
  },
  "sample-pets": {
    slug: "sample-pets", name: "Happy Tails Grooming", trade: "Pet grooming", city: "Fort Worth, TX", address: "512 Magnolia Ave, Fort Worth, TX", phone,
    hours: "Mon–Sat 8am–5pm", rating: 4.9, reviewCount: 143, tagline: "Gentle grooming for every size of pup.",
    services: [{ name: "Bath & brush", price: "$45", desc: "Bath, blow-dry, brush-out and ear cleaning." }, { name: "Full groom", price: "$75", desc: "Bath plus a full haircut in the style you want." }, { name: "Nail trim", price: "$15", desc: "Trim and file." }, { name: "Puppy first groom", price: "$40", desc: "A gentle, short first visit so they learn to love it." }],
    photos: ["https://images.unsplash.com/photo-1719464454959-9cf304ef4774?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1772437883387-8076cf660c65?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1534361960057-19889db9621e?auto=format&fit=crop&w=1200&q=70", "https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=1200&q=70"], mapsUrl: maps("Happy Tails Grooming Fort Worth"),
    reviews: [
      { author: "Sofia N.", text: "My nervous rescue actually likes going here now.", stars: 5 },
      { author: "Brandon C.", text: "Booked online, got a text when he was ready. Perfect.", stars: 5 },
      { author: "Hannah F.", text: "Great cut, fair price, super kind groomers.", stars: 5 },
    ],
    demoStaff: [{ name: "Jess", days: [1, 2, 3, 4, 5, 6], start: "08:00", end: "17:00", photo: "https://images.unsplash.com/photo-1604072366595-e75dc92d6bdc?auto=format&fit=crop&w=300&h=300&q=70", title: "Lead groomer" }, { name: "Leo", days: [1, 3, 5, 6], start: "09:00", end: "17:00", photo: "https://images.unsplash.com/photo-1590086782957-93c06ef21604?auto=format&fit=crop&w=300&h=300&q=70", title: "Groomer · Big dogs" }],
    minutes: { "Bath & brush": 60, "Full groom": 90, "Nail trim": 15, "Puppy first groom": 60 },
  },
};

export const isSample = (slug: string) => Object.prototype.hasOwnProperty.call(SAMPLES, slug);
export const SAMPLE_LIST = Object.values(SAMPLES).map((s) => ({ slug: s.slug, name: s.name, trade: s.trade }));

export function sampleBusiness(slug: string): Business | null {
  if (!isSample(slug)) return null;
  const { demoStaff: _s, minutes: _m, ...biz } = SAMPLES[slug]; // eslint-disable-line @typescript-eslint/no-unused-vars
  return biz;
}
