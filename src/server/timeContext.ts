export interface MealSuggestion {
  period: 'breakfast' | 'lunch' | 'evening' | 'dinner' | 'late_night';
  label: string;
  greeting: string;
  ist_hour: number;
  suggestions: Array<{ label: string; prompt: string }>;
}

export function getTimeOfDayContext(date: Date = new Date()): MealSuggestion {
  // Compute IST (UTC+5:30)
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
  const ist = new Date(utcMs + 5.5 * 60 * 60_000);
  const hour = ist.getHours();

  if (hour >= 6 && hour < 11) {
    return {
      period: 'breakfast',
      label: 'Morning Breakfast',
      greeting: 'Good morning! Craving a fresh breakfast?',
      ist_hour: hour,
      suggestions: [
        { label: 'South Indian breakfast under ₹250', prompt: 'Show me South Indian breakfast options under 250' },
        { label: 'Quick Idli or Dosa', prompt: 'Something light and fast arriving under 30 minutes' },
        { label: 'Mild & healthy start', prompt: 'Find me a healthy low-spice meal under 300' },
      ],
    };
  }
  if (hour >= 11 && hour < 16) {
    return {
      period: 'lunch',
      label: 'Lunch Hour',
      greeting: 'Lunchtime! What are you in the mood for?',
      ist_hour: hour,
      suggestions: [
        { label: 'Spicy under ₹300 in 30 min', prompt: 'Order something spicy under 300 that arrives in 30 minutes' },
        { label: 'Top-rated Biryani', prompt: 'Find top-rated biryani near me' },
        { label: 'Hinglish: kuch spicy dikhao', prompt: 'kuch spicy dikhao 300 ke andar' },
      ],
    };
  }
  if (hour >= 16 && hour < 19) {
    return {
      period: 'evening',
      label: 'Evening Snacks',
      greeting: 'Chai-time! Fancy a quick bite or dessert?',
      ist_hour: hour,
      suggestions: [
        { label: 'Street food snacks', prompt: 'Show me street food snacks under 200' },
        { label: 'Dessert under ₹150', prompt: 'a dessert under 150' },
        { label: 'Fast evening bite', prompt: 'kuch halka aur fast dikhao under 250' },
      ],
    };
  }
  if (hour >= 19 && hour < 23) {
    return {
      period: 'dinner',
      label: 'Dinner Time',
      greeting: 'Dinner sorted! Tell Genie what sounds good.',
      ist_hour: hour,
      suggestions: [
        { label: 'North Indian dinner under ₹350', prompt: 'Show me North Indian dinner under 350' },
        { label: 'Spicy & fast under ₹300', prompt: 'Order something spicy under 300 arriving in 30 minutes' },
        { label: 'Healthy dinner bowl', prompt: 'Something healthy and not too spicy under 350' },
      ],
    };
  }
  return {
    period: 'late_night',
    label: 'Late Night Cravings',
    greeting: 'Burning the midnight oil? Let’s find open kitchens.',
    ist_hour: hour,
    suggestions: [
      { label: 'Quick open kitchens', prompt: 'Show me open restaurants with fast delivery' },
      { label: 'Late-night Biryani', prompt: 'Find biryani under 350' },
      { label: 'Sweet craving under ₹200', prompt: 'a dessert under 200' },
    ],
  };
}
