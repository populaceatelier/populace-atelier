import type { Service } from "./types";
import { PET, AUTO } from "./blueprints";

// The four standard services a new business starts with, picked from its Google type and name.
export function starterServices(trade: string): Service[] {
  const t = trade.toLowerCase();
  const list =
    PET.test(t) ? ["Bath & brush", "Full groom", "Nail trim", "Puppy groom"] :
    /barber/.test(t) ? ["Haircut", "Skin fade", "Beard trim", "Cut + beard"] :
    /nail/.test(t) ? ["Manicure", "Pedicure", "Gel manicure", "Full set"] :
    /\blash|\bbrow/.test(t) ? ["Lash extensions", "Lash fill", "Lash lift", "Brow shaping"] :
    /\bwax/.test(t) ? ["Brow wax", "Bikini wax", "Leg wax", "Full body wax"] :
    /hair|salon/.test(t) ? ["Women's haircut", "Men's haircut", "Color", "Blowout"] :
    /spa|massage/.test(t) ? ["Massage", "Facial", "Body treatment", "Couples massage"] :
    AUTO.test(t) ? ["Oil change", "Brake service", "Diagnostics", "Tire service"] :
    /restaurant|cafe|\bfood|\bbar\b|grill|pizza|bakery|kitchen|cater/.test(t) ? ["Dine in", "Takeout", "Catering", "Private events"] :
    /\bdent/.test(t) ? ["Cleaning", "Exam", "Whitening", "Emergency visit"] :
    /tattoo/.test(t) ? ["Custom tattoo", "Flash tattoo", "Touch-up", "Consultation"] :
    /fitness|gym|yoga|pilates/.test(t) ? ["Class", "Personal training", "Intro session", "Membership"] :
    ["Consultation", "Service", "Appointment", "Estimate"];
  return list.map((name) => ({ name, price: "" }));
}
// Businesses saved before the type fix can still carry another trade's starter list (a groomer with "Oil change").
// If every service is an untouched starter item from the wrong list, swap in the right one. Real services are never touched.
const STARTERS = ["Haircut","Skin fade","Beard trim","Cut + beard","Women's haircut","Men's haircut","Color","Blowout","Manicure","Pedicure","Gel manicure","Full set","Massage","Facial","Body treatment","Couples massage","Oil change","Brake service","Diagnostics","Tire service","Dine in","Takeout","Catering","Private events","Cleaning","Exam","Whitening","Emergency visit","Lash extensions","Lash fill","Lash lift","Brow shaping","Brow wax","Bikini wax","Leg wax","Full body wax","Bath & brush","Full groom","Nail trim","Puppy groom","Custom tattoo","Flash tattoo","Touch-up","Consultation","Class","Personal training","Intro session","Membership","Service","Appointment","Estimate"];
export function fixStarter(services: Service[], trade: string, name: string): Service[] {
  if (!services.length || !services.every((s) => STARTERS.includes(s.name) && !s.price && !s.desc)) return services;
  const right = starterServices(`${trade} ${name}`);
  return right.map((r) => r.name).join() === services.map((s) => s.name).join() ? services : right;
}

