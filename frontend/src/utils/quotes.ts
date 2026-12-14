export const MOTIVATIONAL_QUOTES: string[] = [
  "Yay! You completed everything you planned today! 💙",
  "Small steps every day lead to big dreams.",
  "Even Nobita can achieve great things with consistency!",
  "Your future self is smiling right now because you showed up today.",
  "Every focused hour is a gadget inside your own 4D pocket of skills!",
  "Steady effort beats last-minute panic every single time.",
  "You turned plans into real progress today — be proud of yourself!",
  "Greatness grows quietly in daily 30-minute and 1-hour sessions.",
  "Consistency is the real Anywhere Door to your goals.",
  "You kept your promises to yourself today. That builds unstoppable confidence!",
  "A calm mind and a clear schedule can move mountains.",
  "Rest well tonight — you earned every minute of peace!",
  "Every completed block is a brick in the foundation of your dream.",
  "No magic gadget needed: your discipline did all the work today!",
  "Progress isn't about perfection; it's about finishing what you started.",
  "Today's focus is tomorrow's freedom.",
  "You didn't just stay busy — you stayed intentional.",
  "Little by little, a little becomes a lot!",
  "Remember to celebrate how far you've come since last month.",
  "Your study streak is glowing brighter than Doraemon's golden bell! 🔔",
  "Taking breaks helped you finish strong — balance is a superpower.",
  "One day of hard work is good; days like today stacked together are magic.",
  "Knowledge stays with you forever once you earn it session by session.",
  "You showed up even when it wasn't easy. That's true strength.",
  "Done is better than perfect, and you got it DONE today!",
  "Dream big, schedule small, and keep moving forward.",
  "Each tick on your timetable is a thank-you note to your future self.",
  "Curiosity + consistency = unstoppable student energy!",
  "Look at that 100% bar — pure satisfaction!",
  "Even the longest syllabus shrinks when broken into gentle time blocks.",
  "You managed your time instead of letting time manage you.",
  "Take a deep breath and enjoy a dorayaki-worthy moment of pride!",
  "Today proved that your goals are totally within reach.",
  "Good habits feel small today and look miraculous a year from now.",
  "You stayed kind to yourself and still crushed your plan!",
  "Tomorrow's challenges just got a whole lot easier because of today.",
  "When you plan with clarity, focus follows naturally.",
  "Your dedication today was quieter than thunder and stronger than steel.",
  "Another day, another victory for the organized student you're becoming!",
  "May your rest be as peaceful as your focus was sharp.",
  "Success loves a gentle, persistent routine.",
  "You turned 'I should' into 'I did'!",
  "Keep trusting your pace — slow and steady wins the semester.",
  "You are building a mind you'll be proud to rely on.",
  "Every single check mark today was a vote for your best future.",
  "Bright days are built out of well-spent hours like today.",
  "Your persistence is cooler than any 22nd-century invention!",
  "Celebrate the finish line today, then sleep well for tomorrow.",
  "You handled today's timetable with grace and focus.",
  "Tiny wins compound into extraordinary results.",
  "Way to go! You honored your study blocks and your rest blocks alike.",
  "Your effort today planted seeds that will bloom all semester long.",
  "Nothing feels better than closing your planner with everything checked off!",
  "You're proving to yourself every day what you're capable of.",
  "Heart full, checklist full — wonderful work today! 💙",
];

const STORAGE_KEY = 'pocketbell_recent_quotes';

export function pickNonRepeatingQuote(serverRecent: number[] = []): { quote: string; index: number } {
  let localRecent: number[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) localRecent = JSON.parse(raw) as number[];
  } catch {
    localRecent = [];
  }

  const avoid = new Set([...serverRecent, ...localRecent]);
  const candidates: number[] = [];
  for (let i = 0; i < MOTIVATIONAL_QUOTES.length; i += 1) {
    if (!avoid.has(i)) candidates.push(i);
  }

  const pool =
    candidates.length > 0
      ? candidates
      : MOTIVATIONAL_QUOTES.map((_, idx) => idx);
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  const nextRecent = [chosen, ...localRecent.filter((i) => i !== chosen)].slice(0, 20);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextRecent));
  } catch {
    // ignore storage quota errors
  }

  return { quote: MOTIVATIONAL_QUOTES[chosen], index: chosen };
}
