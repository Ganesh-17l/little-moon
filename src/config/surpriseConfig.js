/**
 * Central editable configuration for the New Year 2027 twilight surprise experience.
 * Update copy, timestamps, and flags here without touching component code.
 */
export const SURPRISE_CONFIG = {
  // Explicitly anchored to IST (UTC+5:30) so midnight matches across every timezone
  targetIso: '2027-01-01T00:00:00+05:30',

  // Flip to false before sharing the final link — ?debug=1 still unlocks it privately
  showPreviewControls: true,

  // Real photorealistic flower atlas packed from public/flowers/*.png
  atlasDayPath: './flowers/atlas-day.png',
  atlasNightPath: './flowers/atlas-night.png',
  externalFlowerFiles: [
    'rose-red.png',
    'peony-pink.png',
    'ranunculus-peach.png',
    'marigold-orange.png',
    'cosmos-magenta.png',
    'daisy-white.png',
    'lavender-purple.png',
    'foliage-spray.png',
  ],

  countdown: {
    eyebrow: 'NEW YEAR · 2027',
    heading: 'Counting Down to',
    year: '2027',
    timezoneLabel: 'Midnight · IST (UTC+5:30)',
    whisper: '“Something blooms at midnight.”',
  },

  notification: {
    app: 'NEW YEAR · 2027',
    time: 'Just Now',
    title: 'Open for Your New Year Surprise',
    quote: '“A new year is a quiet page waiting for your brightest chapters.”',
    cta: 'Open',
  },

  letter: {
    envelopeLabel: 'A LETTER FOR 2027',
    envelopeHint: 'Tap the Seal to Open',
    signOffLabel: 'WITH LOVE,',
    signOff: 'Your Big Brother',
    cta: 'Enter Your Garden',
    closeLabel: 'Close Envelope',
    replayLabel: 'Replay Notification',
    pages: [
      {
        eyebrow: 'PAGE I · THE YEAR BEGINS',
        heading: 'Happy New Year,',
        headingAccent: '2027.',
        accentIsDisplay: true,
        paragraphs: [
          'Midnight has a quiet way of making everything feel full of possibility. Before 2027 gets busy, I wanted to leave something calm here just for you — a small place you can come back to whenever you want.',
          'Looking back, I’m genuinely proud of the person you’re becoming. You carry your own quiet strength, your own spark, and a way of bringing warmth into every room you step into.',
        ],
        callout: null,
      },
      {
        eyebrow: 'PAGE II · FOR THE DAYS AHEAD',
        heading: 'What I Hope',
        headingAccent: 'For You.',
        paragraphs: [
          'I hope this year brings you slow, peaceful mornings, the kind of laughter that makes your cheeks hurt, and quiet courage on the days that feel uncertain or heavy.',
          'Don’t rush yourself trying to figure everything out at once. Take gentle steps, trust your instincts, celebrate small wins, and never shrink your dreams to make them feel easier.',
        ],
        callout: 'Even on quiet days, your effort matters more than you see.',
      },
      {
        eyebrow: 'PAGE III · ONE PROMISE',
        heading: 'Always in',
        headingAccent: 'Your Corner.',
        paragraphs: [
          'No matter how much life changes, how busy the days get, or where the road takes you next — you never have to walk through the hard days alone. I’m always cheering the loudest for you.',
          'Before anything else, step outside for a minute and start your year with a garden made just for you — one that never wilts.',
        ],
        callout: 'Grow at your own pace. The right light always finds you.',
        showSignOff: true,
      },
    ],
  },

  garden: {
    skySequence: ['For You', 'My Little Sister', 'New Year 2027'],
    caption: 'Start Your Year With Your Brother’s Gift · 2027',
    hint: 'Tap Anywhere for Starlight',
    finaleCta: 'Make a Wish',
  },

  finale: {
    wishPrompt: 'Leave a Wish for the Sky.',
    inputPlaceholder: 'Write a wish for 2027 (optional)…',
    releaseLabel: 'Release Lantern',
    endPrelude: 'HAPPY NEW YEAR · 2027',
    endLine1: 'And forever, you will be loved',
    endLine2: 'By your Big Brother.',
    endDate: '01 · 01 · 2027',
  },
};
