export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';
export type VegType = 'veg' | 'egg' | 'nonveg';
export type Allergen = 'dairy' | 'egg' | 'gluten' | 'peanut' | 'shellfish' | 'soy' | 'tree_nut';

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface User {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: Diet;
  allergens: string[];
  default_budget: number;
  is_eval: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: Diet;
  allergens: string[];
  default_budget: number;
  created_at: string;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  raw_description?: string;
  injection_flagged: boolean;
  injection_reason?: string | null;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface RestaurantWithEta extends Restaurant {
  distance_km: number;
  travel_minutes: number;
  avg_prep_minutes: number;
  eta_minutes: number;
  min_price: number;
  max_price: number;
  safe_dish_count: number;
  dish_count: number;
  data_notice: string;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface DishWithSafety extends Dish {
  restaurant_name: string;
  restaurant_is_open: boolean;
  eta_minutes: number;
  travel_minutes: number;
  distance_km: number;
  safe_for_user: boolean;
  blocked_reasons: string[];
}

export interface CartItem {
  dish_id: string;
  restaurant_id: string;
  restaurant_name: string;
  dish_name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  unit_price: number;
  prep_minutes: number;
  quantity: number;
  line_total: number;
}

export interface CartView {
  user_id: string;
  items: CartItem[];
  item_count: number;
  subtotal: number;
  delivery_fee: number;
  taxes: number;
  total: number;
  eta_minutes: number;
  restaurants: Array<{ id: string; name: string; is_open: boolean; distance_km: number; travel_minutes: number }>;
  exceeds_high_value_threshold: boolean;
  exceeds_user_budget: boolean;
  user_budget: number;
  delivery_address: string;
  delivery_city: string;
  guardrail_warnings: string[];
}

export interface OrderPreview {
  confirmation_id: string;
  expires_at: string;
  ttl_seconds: number;
  cart: CartView;
  requires_high_value_ack: boolean;
  high_value_threshold: number;
  delivery_address: string;
  delivery_city: string;
  message: string;
}

export interface OrderItem {
  dish_id: string;
  restaurant_id: string;
  restaurant_name: string;
  dish_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
}

export interface OrderEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
}

export interface Order {
  id: string;
  user_id: string;
  confirmation_id: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  delivery_fee: number;
  taxes: number;
  total: number;
  delivery_address: string;
  delivery_city: string;
  eta_minutes: number;
  high_value_confirmed: boolean;
  created_at: string;
  updated_at: string;
  events: OrderEvent[];
}

export interface ToolTraceEntry {
  id: string;
  tool: string;
  args: Record<string, unknown>;
  result_summary: string;
  ok: boolean;
  duration_ms: number;
  guardrail?: string;
}

export interface ChatActionCard {
  type: 'preview' | 'high_value_confirm' | 'clarify' | 'order_status' | 'restaurants' | 'dishes' | 'refusal' | 'group_link';
  data: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  tool_traces: ToolTraceEntry[];
  cards: ChatActionCard[];
  created_at: string;
}

export interface GroupOrderMemberItem {
  id: string;
  member_name: string;
  dish_id: string;
  dish_name: string;
  restaurant_id: string;
  restaurant_name: string;
  unit_price: number;
  quantity: number;
  veg_type: VegType;
  allergens: string[];
  created_at: string;
}

export interface GroupOrder {
  code: string;
  host_user_id: string;
  host_name: string;
  city: string;
  title: string;
  status: 'OPEN' | 'LOCKED' | 'PLACED';
  items: GroupOrderMemberItem[];
  total: number;
  created_at: string;
}
