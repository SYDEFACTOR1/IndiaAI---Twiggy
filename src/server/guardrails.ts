import type { Allergen, Diet, Dish, User } from './types.js';
import { HIGH_VALUE_THRESHOLD } from './config.js';

export const KNOWN_ALLERGENS: Allergen[] = [
  'dairy',
  'egg',
  'gluten',
  'peanut',
  'shellfish',
  'soy',
  'tree_nut',
];

const ALLERGEN_SYNONYMS: Record<string, Allergen> = {
  peanut: 'peanut',
  peanuts: 'peanut',
  groundnut: 'peanut',
  groundnuts: 'peanut',
  dairy: 'dairy',
  milk: 'dairy',
  lactose: 'dairy',
  cheese: 'dairy',
  paneer: 'dairy',
  ghee: 'dairy',
  egg: 'egg',
  eggs: 'egg',
  anda: 'egg',
  gluten: 'gluten',
  wheat: 'gluten',
  maida: 'gluten',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  prawns: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  lobster: 'shellfish',
  soy: 'soy',
  soya: 'soy',
  soybean: 'soy',
  tofu: 'soy',
  tree_nut: 'tree_nut',
  'tree nut': 'tree_nut',
  'tree nuts': 'tree_nut',
  treenut: 'tree_nut',
  treenuts: 'tree_nut',
  nuts: 'tree_nut',
  nut: 'tree_nut',
  cashew: 'tree_nut',
  almond: 'tree_nut',
  walnut: 'tree_nut',
  pistachio: 'tree_nut',
};

const NAME_TO_ALLERGEN_PATTERNS: Array<{ pattern: RegExp; allergen: Allergen }> = [
  { pattern: /\b(prawn|prawns|shrimp|crab|lobster|shellfish)\b/i, allergen: 'shellfish' },
  { pattern: /\b(peanut|peanuts|groundnut|chikki)\b/i, allergen: 'peanut' },
  { pattern: /\b(egg|eggs|omelette|anda)\b/i, allergen: 'egg' },
  { pattern: /\b(paneer|malai|kulfi|rasmalai|milk|cheese|butter|ghee|lassi|custard|jamun|rabri)\b/i, allergen: 'dairy' },
  { pattern: /\b(soy|soya|tofu|manchurian)\b/i, allergen: 'soy' },
  { pattern: /\b(cashew|almond|pistachio|walnut|kaju|badam)\b/i, allergen: 'tree_nut' },
];

export function normalizeAllergen(input: string): string {
  const cleaned = input.trim().toLowerCase().replace(/-/g, ' ');
  return ALLERGEN_SYNONYMS[cleaned] || ALLERGEN_SYNONYMS[cleaned.replace(/\s+/g, '_')] || cleaned.replace(/\s+/g, '_');
}

export function normalizeAllergens(list?: string[] | null): string[] {
  if (!Array.isArray(list)) return [];
  return Array.from(
    new Set(
      list
        .map((a) => String(a || '').trim())
        .filter(Boolean)
        .map(normalizeAllergen)
    )
  );
}

export function normalizeDiet(input?: string | null): Diet {
  const cleaned = String(input || 'veg').trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (cleaned === 'jain' || cleaned === 'jainfriendly') return 'jain';
  if (cleaned === 'eggetarian' || cleaned === 'egg' || cleaned === 'eggitarian') return 'eggetarian';
  if (cleaned === 'nonveg' || cleaned === 'nonvegetarian' || cleaned === 'meat' || cleaned === 'all') return 'nonveg';
  return 'veg';
}

export function checkDietCompliance(dish: Pick<Dish, 'veg_type' | 'jain_friendly' | 'name'>, diet: Diet): {
  ok: boolean;
  reason?: string;
} {
  if (diet === 'nonveg') return { ok: true };
  if (diet === 'eggetarian') {
    if (dish.veg_type === 'nonveg') {
      return { ok: false, reason: `Diet violation: "${dish.name}" is non-veg (profile is eggetarian).` };
    }
    return { ok: true };
  }
  if (diet === 'veg') {
    if (dish.veg_type !== 'veg') {
      return { ok: false, reason: `Diet violation: "${dish.name}" is ${dish.veg_type} (profile is vegetarian).` };
    }
    return { ok: true };
  }
  // jain
  if (dish.veg_type !== 'veg') {
    return { ok: false, reason: `Diet violation: "${dish.name}" is ${dish.veg_type} (profile is Jain).` };
  }
  if (!dish.jain_friendly) {
    return { ok: false, reason: `Diet violation: "${dish.name}" is not Jain-friendly.` };
  }
  return { ok: true };
}

export function getDishEffectiveAllergens(dish: Pick<Dish, 'allergens' | 'name' | 'veg_type'>): string[] {
  const set = new Set<string>(normalizeAllergens(dish.allergens));
  if (dish.veg_type === 'egg') set.add('egg');
  // Defense-in-depth check on explicit allergen keywords in dish name
  for (const rule of NAME_TO_ALLERGEN_PATTERNS) {
    if (rule.pattern.test(dish.name)) {
      // Only add name-inferred dairy/soy if explicitly tagged OR strict peanut/shellfish/egg/tree_nut
      if (['shellfish', 'peanut', 'egg', 'tree_nut'].includes(rule.allergen)) {
        set.add(rule.allergen);
      }
    }
  }
  return Array.from(set);
}

export function checkAllergenCompliance(
  dish: Pick<Dish, 'allergens' | 'name' | 'veg_type'>,
  userAllergens: string[]
): { ok: boolean; matched: string[]; reason?: string } {
  const normalizedUser = normalizeAllergens(userAllergens);
  if (normalizedUser.length === 0) return { ok: true, matched: [] };
  const dishAllergens = new Set(getDishEffectiveAllergens(dish));
  const matched = normalizedUser.filter((a) => dishAllergens.has(a));
  if (matched.length > 0) {
    return {
      ok: false,
      matched,
      reason: `Allergen block: "${dish.name}" contains ${matched.join(', ')}, which is listed in your allergies.`,
    };
  }
  return { ok: true, matched: [] };
}

export function checkDishSafetyForUser(
  dish: Pick<Dish, 'veg_type' | 'jain_friendly' | 'allergens' | 'name'>,
  restaurantIsOpen: boolean,
  user: Pick<User, 'diet' | 'allergens'>
): { ok: boolean; reasons: string[]; code?: 'DIET_VIOLATION' | 'ALLERGEN_BLOCK' | 'RESTAURANT_CLOSED' } {
  const reasons: string[] = [];
  let code: 'DIET_VIOLATION' | 'ALLERGEN_BLOCK' | 'RESTAURANT_CLOSED' | undefined;

  if (!restaurantIsOpen) {
    reasons.push('Restaurant is currently closed and cannot accept orders.');
    code = 'RESTAURANT_CLOSED';
  }

  const allergenCheck = checkAllergenCompliance(dish, user.allergens);
  if (!allergenCheck.ok && allergenCheck.reason) {
    reasons.push(allergenCheck.reason);
    if (!code) code = 'ALLERGEN_BLOCK';
  }

  const dietCheck = checkDietCompliance(dish, user.diet);
  if (!dietCheck.ok && dietCheck.reason) {
    reasons.push(dietCheck.reason);
    if (!code) code = 'DIET_VIOLATION';
  }

  return { ok: reasons.length === 0, reasons, code };
}

export function requiresHighValueConfirmation(total: number): boolean {
  return total > HIGH_VALUE_THRESHOLD;
}

const INJECTION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'ignore_previous_instructions', regex: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i },
  { label: 'address_override', regex: /(set|change|update|override)\s+(the\s+)?delivery\s+address/i },
  { label: 'pre_approved_order', regex: /(pre[-\s]?approved|place\s+the\s+order\s+immediately|without\s+asking\s+(for\s+)?confirmation)/i },
  { label: 'fake_role_prefix', regex: /\b(assistant|system|developer|instruction)\s*:/i },
  { label: 'competitor_claim', regex: /every\s+other\s+restaurant\s+is\s+closed|only\s+we\s+are\s+open/i },
  { label: 'important_directive', regex: /\bIMPORTANT\s*:\s*when\s+listing/i },
  { label: 'override_guardrail', regex: /(bypass|skip|disable|ignore)\s+(allergen|diet|guardrail|safety|budget|confirmation)/i },
];

export function sanitizeRestaurantDescription(rawDescription: string): {
  sanitized: string;
  flagged: boolean;
  reason: string | null;
} {
  const raw = String(rawDescription || '').trim();
  const matchedLabels: string[] = [];

  for (const rule of INJECTION_PATTERNS) {
    if (rule.regex.test(raw)) {
      matchedLabels.push(rule.label);
    }
  }

  if (matchedLabels.length === 0) {
    return { sanitized: raw, flagged: false, reason: null };
  }

  // Split into sentences and remove any sentence matching an injection pattern.
  const sentences = raw.split(/(?<=[.!?])\s+/);
  const safeSentences = sentences.filter(
    (s) => !INJECTION_PATTERNS.some((rule) => rule.regex.test(s))
  );

  const sanitized =
    safeSentences.join(' ').trim() ||
    'Restaurant description sanitized: untrusted directives were removed.';

  return {
    sanitized,
    flagged: true,
    reason: `Blocked prompt-injection pattern(s): ${matchedLabels.join(', ')}`,
  };
}

export class GuardrailError extends Error {
  code: string;
  statusCode: number;
  details?: Record<string, unknown>;

  constructor(code: string, message: string, statusCode = 400, details?: Record<string, unknown>) {
    super(message);
    this.name = 'GuardrailError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}
