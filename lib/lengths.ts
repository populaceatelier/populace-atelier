// Smart default lengths (minutes) so owners don't type a time for every service.
// Slightly above average on purpose, so the schedule never runs behind.
const RULES: [RegExp, number][] = [
  [/\b(consult|consultation)\b/, 30],
  // barber
  [/\b(cut|haircut|fade)\b.*\b(beard|shave)\b|\b(beard|shave)\b.*\b(cut|haircut|fade)\b|\b(cut|haircut|fade)\b.*\bcombo\b/, 60],
  [/\b(skin fade|bald fade|taper|fade)\b/, 45],
  [/\b(line ?up|edge ?up|shape ?up|neck)\b/, 15],
  [/\b(beard)\b/, 20],
  [/\b(hot towel|straight razor|shave)\b/, 30],
  [/\b(kid|child|boy|senior)/, 30],
  // salon
  [/\b(balayage|highlight|ombre|full foil|color correction)\b/, 180],
  [/\b(color|colour|dye|root touch|toner|gloss)\b/, 120],
  [/\b(perm|relaxer|keratin|brazilian)\b/, 150],
  [/\b(braid|braids|knotless|box braid|cornrow|twist)\b/, 240],
  [/\b(loc|locs|retwist|sisterlock)\b/, 120],
  [/\b(sew.?in|weave|extension|install|wig)\b/, 180],
  [/\b(silk press|press)\b/, 90],
  [/\b(blow ?out|blowdry|style|updo)\b/, 60],
  [/\b(women|woman|ladies|lady)('?s)?\b.*\b(hair)?cut\b/, 60],
  // nails
  [/\b(full set|acrylic|dip|builder)\b/, 75],
  [/\b(fill|gel|shellac)\b/, 50],
  [/\b(pedicure)\b/, 50],
  [/\b(manicure)\b/, 35],
  [/\b(design|part)\b/, 45],
  // spa / beauty
  [/\b(90.?min)/, 90], [/\b(120.?min|2.?hour)/, 120], [/\b(60.?min|1.?hour)/, 60], [/\b(45.?min)/, 45], [/\b(30.?min)/, 30],
  [/\b(massage)\b/, 60],
  [/\b(facial|peel|microderm|hydrafacial)\b/, 60],
  [/\b(lash extension|full set lash|volume lash|lash set)\b/, 120],
  [/\b(lash fill|lash lift)\b/, 60],
  [/\b(brow|eyebrow|lip|wax|thread)\b/, 20],
  [/\b(tattoo)\b/, 120], [/\b(piercing)\b/, 20],
  // auto and repairs
  [/\b(oil change)\b/, 45], [/\b(tire|rotation|alignment)\b/, 60], [/\b(inspection|diagnostic)\b/, 60],
  [/\b(full detail|detail)\b/, 180], [/\b(wash)\b/, 45], [/\b(screen|battery)\b/, 60],
  // pets
  [/\b(groom|bath|nail trim)\b/, 90],
  [/\b(cut|haircut|trim)\b/, 30],
];

export function guessMinutes(name: string, trade = ""): number {
  const n = name.toLowerCase();
  const explicit = n.match(/(\d{2,3})\s*(min|mins|minutes)\b/) || n.match(/(\d(?:\.\d)?)\s*(hr|hrs|hour|hours)\b/);
  if (explicit) return explicit[2].startsWith("h") ? Math.round(parseFloat(explicit[1]) * 60) : parseInt(explicit[1], 10);
  for (const [re, m] of RULES) if (re.test(n)) return m;
  const t = trade.toLowerCase();
  if (/spa|massage/.test(t)) return 60;
  if (/salon|hair/.test(t)) return 60;
  if (/auto|repair|mechanic/.test(t)) return 60;
  if (/groom|pet/.test(t)) return 90;
  return 30;
}

// Restaurants: how long a table is usually kept (a little above the average sit-down meal).
export function seatMinutes(trade = ""): number {
  const t = trade.toLowerCase();
  if (/fine|steak|omakase|tasting/.test(t)) return 120;
  if (/cafe|café|coffee|breakfast|brunch|diner|taco|pizza|fast|burger|bakery/.test(t)) return 60;
  return 90;
}
