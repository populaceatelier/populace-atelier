import type { Service } from "./types";

// Sorts a business's services into categories for the Services page, by keywords in the service name.
// Anything that matches nothing lands in a catch-all group, so no service is ever dropped.
type Rule = [string, RegExp];
const RULES: Record<string, Rule[]> = {
  beauty: [
    ["Nails", /nail|mani|pedi|gel|acrylic|dip|polish|french|cuticle|toe/i],
    ["Color", /colou?r|highlight|balayage|ombre|tint|bleach|tone|gloss|root/i],
    ["Hair", /hair|cut|blow|style|trim|bang|perm|keratin|extension|braid|updo|silk/i],
    ["Lashes & brows", /lash|brow|lamina|lift/i],
    ["Wax", /wax|thread|sugar/i],
    ["Skin & spa", /facial|peel|skin|massage|spa|scrub|derma|micro|body|tan/i],
  ],
  barber: [
    ["Cuts", /cut|fade|taper|buzz|trim|lineup|line up|kid|style|mullet|crop/i],
    ["Beard & shave", /beard|shave|razor|mustache|goatee/i],
    ["Color & treatments", /colou?r|dye|gray|grey|treatment|facial|mask|wash|scalp/i],
  ],
  auto: [
    ["Maintenance", /oil|filter|fluid|tune|inspect|rotation|rotate|wiper|battery|belt|flush|coolant/i],
    ["Brakes & tires", /brake|rotor|pad|tire|tyre|align|balance|wheel/i],
    ["Repair", /engine|transmission|repair|diagnos|check engine|suspension|exhaust|muffler|ac|a\/c|electric|starter|alternator/i],
    ["Detailing", /detail|wash|wax|interior|exterior|ceramic|polish|tint/i],
  ],
  pet: [
    ["Grooming", /groom|bath|cut|trim|brush|deshed|de-shed|nail|teeth|ear/i],
    ["Boarding & daycare", /board|daycare|day care|stay|overnight|sit/i],
    ["Training", /train|class|obedience|puppy/i],
  ],
  food: [
    ["Starters", /starter|appetizer|app\b|wing|dip|nacho|fries|chips|salad|soup|bread/i],
    ["Mains", /burger|taco|pizza|pasta|steak|chicken|plate|bowl|sandwich|burrito|enchilada|bbq|brisket|rib|fish|entree|entrée|special/i],
    ["Sweets", /dessert|cake|pie|cookie|ice cream|pastry|churro|sweet|donut|brownie/i],
    ["Drinks", /drink|coffee|latte|tea|margarita|beer|wine|cocktail|juice|soda|smoothie|espresso/i],
  ],
  fitness: [
    ["Classes", /class|yoga|pilates|spin|hiit|boot|group/i],
    ["Training", /personal|training|coach|session|1:1|one on one/i],
    ["Memberships", /member|month|pass|drop/i],
  ],
  health: [
    ["Exams & care", /exam|check|consult|clean|visit|adjust|evaluation|assessment/i],
    ["Treatments", /treat|therapy|massage|whiten|filling|crown|laser|injection/i],
  ],
};

export const svcId = (name: string) => "svc-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export function groupServices(services: Service[], cat: string): { title: string; id: string; items: Service[] }[] {
  const rules = RULES[cat] || [];
  const groups = new Map<string, Service[]>();
  const rest: Service[] = [];
  for (const s of services) {
    const hit = rules.find(([, re]) => re.test(s.name));
    if (hit) groups.set(hit[0], [...(groups.get(hit[0]) || []), s]); else rest.push(s);
  }
  const out = rules.filter(([t]) => groups.has(t)).map(([t]) => ({ title: t, id: "cat-" + t.toLowerCase().replace(/[^a-z]+/g, "-"), items: groups.get(t)! }));
  // One group only (or none) isn't worth headings: show a single list.
  if (out.length < 2) return [{ title: "", id: "cat-all", items: services }];
  if (rest.length) out.push({ title: cat === "food" ? "More from the menu" : "More services", id: "cat-more", items: rest });
  return out;
}
