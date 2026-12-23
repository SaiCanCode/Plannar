/**
 * Curated exercise library for PLANNAR.
 *
 * Organised into five goal-based categories instead of one giant flat list.
 * MET values come from the 2024 Adult Compendium of Physical Activities
 * (pacompendium.com) where an entry exists; breathing / mobility drills that
 * the Compendium does not list are given conservative light-effort values
 * (1.5-2.5 MET) so the calorie estimate stays realistic and small.
 *
 * Calories = MET x 3.5 x body weight (kg) / 200 per minute.
 */

export type ExerciseCategoryId = "mind" | "fat" | "body" | "focus" | "breath";

export type ExerciseIntensity = "Light" | "Moderate" | "Vigorous";

export interface ExerciseCategory {
  id: ExerciseCategoryId;
  /** Tab label */
  name: string;
  /** The user goal this category serves */
  blurb: string;
}

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategoryId;
  /** Metabolic equivalent of task */
  met: number;
  intensity: ExerciseIntensity;
  equipment: string;
  /** One-line form cue */
  cues: string;
  /** Why it belongs in this category */
  benefit: string;
}

export const EXERCISE_CATEGORIES: ExerciseCategory[] = [
  {
    id: "mind",
    name: "Mind shaping",
    blurb: "Yoga, tai chi and mindful movement for body awareness and a quieter head.",
  },
  {
    id: "fat",
    name: "Burn fat",
    blurb: "Cardio that lifts your heart rate and turns stored energy into fuel.",
  },
  {
    id: "body",
    name: "Body shaping",
    blurb: "Strength and resistance work that builds and tones muscle.",
  },
  {
    id: "focus",
    name: "Stay focused",
    blurb: "Short movement breaks that sharpen attention between tasks.",
  },
  {
    id: "breath",
    name: "Stay breathable",
    blurb: "Breathwork to calm or energise on demand. Calories are tiny here; the win is regulation.",
  },
];

export const EXERCISES: Exercise[] = [
  // ---------------------------------------------------------------- Mind shaping
  {
    id: "hatha-yoga",
    name: "Hatha Yoga",
    category: "mind",
    met: 2.3,
    intensity: "Light",
    equipment: "Mat",
    cues: "Hold each pose for 3-5 slow breaths and come out the way you went in.",
    benefit: "Builds flexibility, balance and body awareness.",
  },
  {
    id: "sun-salutation",
    name: "Sun Salutation Flow",
    category: "mind",
    met: 7.4,
    intensity: "Vigorous",
    equipment: "Mat",
    cues: "Link one breath to each move and step or hop gently between folds.",
    benefit: "A full-body flow that warms you up and clears your head.",
  },
  {
    id: "power-yoga",
    name: "Power Yoga",
    category: "mind",
    met: 4.0,
    intensity: "Moderate",
    equipment: "Mat",
    cues: "Flow between warrior, plank and downward dog without rushing.",
    benefit: "Strength and mobility in one steady, breath-led sequence.",
  },
  {
    id: "tai-chi",
    name: "Tai Chi",
    category: "mind",
    met: 3.0,
    intensity: "Light",
    equipment: "None",
    cues: "Shift your weight slowly and keep every movement rounded and continuous.",
    benefit: "Trains balance and calm with every slow shift.",
  },
  {
    id: "pilates-core",
    name: "Pilates Core Flow",
    category: "mind",
    met: 3.0,
    intensity: "Moderate",
    equipment: "Mat",
    cues: "Draw your ribs down and move on the exhale.",
    benefit: "Deep core control that sharpens posture.",
  },
  {
    id: "mindful-walk",
    name: "Mindful Walk",
    category: "mind",
    met: 2.8,
    intensity: "Light",
    equipment: "None",
    cues: "Walk slower than usual and name five things you can see, hear and feel.",
    benefit: "Resets attention while gently moving the body.",
  },
  {
    id: "body-scan-stretch",
    name: "Body Scan & Stretch",
    category: "mind",
    met: 2.3,
    intensity: "Light",
    equipment: "Mat",
    cues: "Move from head to toe, pausing wherever you feel tight.",
    benefit: "Releases stored tension and reconnects you with your body.",
  },
  {
    id: "balance-drills",
    name: "Balance & Coordination Drills",
    category: "mind",
    met: 2.5,
    intensity: "Light",
    equipment: "None",
    cues: "Hold single-leg balances for 20 seconds, then walk heel-to-toe.",
    benefit: "Steadier ankles, hips and focus through small challenges.",
  },

  // ---------------------------------------------------------------- Fat burning
  {
    id: "brisk-walk",
    name: "Brisk Walk (3.5 mph)",
    category: "fat",
    met: 4.3,
    intensity: "Moderate",
    equipment: "Trainers",
    cues: "Swing your arms and aim for a pace where you can talk but not sing.",
    benefit: "Low impact, easy on the joints and burns steadily.",
  },
  {
    id: "jogging",
    name: "Jogging (self-paced)",
    category: "fat",
    met: 7.5,
    intensity: "Vigorous",
    equipment: "Trainers",
    cues: "Keep a pace where you can still speak a short sentence.",
    benefit: "Classic fat-burning cardio that builds endurance.",
  },
  {
    id: "run-6mph",
    name: "Run 6 mph (10 min/mile)",
    category: "fat",
    met: 9.3,
    intensity: "Vigorous",
    equipment: "Trainers",
    cues: "Run tall, land softly under your hips and keep the effort even.",
    benefit: "High energy burn with a strong aerobic boost.",
  },
  {
    id: "jump-rope",
    name: "Jump Rope",
    category: "fat",
    met: 10.0,
    intensity: "Vigorous",
    equipment: "Skipping rope",
    cues: "Stay light on the balls of your feet; rest 20 seconds whenever form slips.",
    benefit: "Fast, portable calorie burner that also sharpens timing.",
  },
  {
    id: "jumping-jacks",
    name: "Jumping Jacks",
    category: "fat",
    met: 6.0,
    intensity: "Moderate",
    equipment: "None",
    cues: "Land softly and keep a steady rhythm; step-jack for a lower-impact version.",
    benefit: "Gets the whole body moving and the heart rate up fast.",
  },
  {
    id: "stationary-bike",
    name: "Stationary Bike (moderate)",
    category: "fat",
    met: 6.8,
    intensity: "Moderate",
    equipment: "Stationary bike",
    cues: "Set the seat so your knee stays slightly bent at the bottom of the stroke.",
    benefit: "Joint-friendly cardio you can do while watching something.",
  },
  {
    id: "road-cycling",
    name: "Cycling (12-13.9 mph)",
    category: "fat",
    met: 8.0,
    intensity: "Vigorous",
    equipment: "Bicycle",
    cues: "Keep a cadence around 80-90 rpm and stay relaxed through the shoulders.",
    benefit: "Builds leg endurance while burning plenty of energy.",
  },
  {
    id: "dance-cardio",
    name: "Dance Cardio",
    category: "fat",
    met: 8.0,
    intensity: "Vigorous",
    equipment: "None",
    cues: "Follow a high-tempo track and keep moving even when you miss a step.",
    benefit: "A joyful way to push your heart rate into the vigorous zone.",
  },

  // ---------------------------------------------------------------- Body shaping
  {
    id: "bodyweight-circuit",
    name: "Bodyweight Circuit",
    category: "body",
    met: 3.8,
    intensity: "Moderate",
    equipment: "None",
    cues: "Move through push-ups, squats and lunges for 40 seconds each, resting 20.",
    benefit: "Tones the whole body with no equipment at all.",
  },
  {
    id: "vigorous-calisthenics",
    name: "Vigorous Calisthenics",
    category: "body",
    met: 7.5,
    intensity: "Vigorous",
    equipment: "None",
    cues: "Push through burpees, pull-ups and mountain climbers at a strong pace.",
    benefit: "Builds strength and conditioning at the same time.",
  },
  {
    id: "push-up-ladder",
    name: "Push-Up Ladder",
    category: "body",
    met: 3.8,
    intensity: "Moderate",
    equipment: "None",
    cues: "Do 2 push-ups, rest 10 seconds, add 2 more each round; drop to your knees before form breaks.",
    benefit: "Chest, shoulders and triceps get stronger rep by rep.",
  },
  {
    id: "squat-lunge-builder",
    name: "Squat & Lunge Builder",
    category: "body",
    met: 5.0,
    intensity: "Moderate",
    equipment: "None",
    cues: "Sit back into your heels, keep your chest tall and drive through the whole foot.",
    benefit: "Shapes glutes, quads and hamstrings with solid technique.",
  },
  {
    id: "dumbbell-circuit",
    name: "Dumbbell Strength Circuit",
    category: "body",
    met: 5.0,
    intensity: "Moderate",
    equipment: "Dumbbells",
    cues: "Pick a weight you can lift 10-12 times with the last two reps a real challenge.",
    benefit: "Adds loaded resistance to build visible, functional muscle.",
  },
  {
    id: "core-crusher",
    name: "Core Crusher",
    category: "body",
    met: 2.8,
    intensity: "Moderate",
    equipment: "Mat",
    cues: "Brace like you are about to be poked in the stomach and keep your lower back flat.",
    benefit: "Strengthens the deep core that holds your posture together.",
  },
  {
    id: "glute-bridge",
    name: "Glute Bridge & Hip Mobility",
    category: "body",
    met: 2.8,
    intensity: "Light",
    equipment: "Mat",
    cues: "Squeeze your glutes at the top for two seconds and lower slowly.",
    benefit: "Wakes up glutes and hips after long hours of sitting.",
  },
  {
    id: "upper-body-strength",
    name: "Upper-Body Strength",
    category: "body",
    met: 6.0,
    intensity: "Vigorous",
    equipment: "Pull-up bar",
    cues: "Use a full range of motion and a slow, controlled lower on every rep.",
    benefit: "Builds back, shoulders and arms for a stronger silhouette.",
  },

  // ---------------------------------------------------------------- Stay focused
  {
    id: "morning-mobility",
    name: "Morning Mobility Flow",
    category: "focus",
    met: 2.3,
    intensity: "Light",
    equipment: "Mat",
    cues: "Spend 30 seconds on each joint: neck, shoulders, hips, ankles.",
    benefit: "Shakes off sleep and switches your attention on for the day.",
  },
  {
    id: "desk-mobility-reset",
    name: "Desk Mobility Reset",
    category: "focus",
    met: 2.3,
    intensity: "Light",
    equipment: "Chair",
    cues: "Stand up, roll your shoulders, open your chest and stretch your hip flexors.",
    benefit: "Undoes desk stiffness and restores concentration.",
  },
  {
    id: "brisk-walk-break",
    name: "Brisk Walk Break",
    category: "focus",
    met: 4.3,
    intensity: "Moderate",
    equipment: "None",
    cues: "Head outside or around the building at a purposeful pace.",
    benefit: "A ten-minute reset that clears mental fog.",
  },
  {
    id: "low-impact-dance",
    name: "Low-Impact Dance Burst",
    category: "focus",
    met: 4.8,
    intensity: "Moderate",
    equipment: "None",
    cues: "Follow a simple routine and stay gentle on the knees.",
    benefit: "Lifts energy and mood without leaving you drained.",
  },
  {
    id: "focus-jumping-jacks",
    name: "Jumping Jacks Focus Burst",
    category: "focus",
    met: 6.0,
    intensity: "Moderate",
    equipment: "None",
    cues: "Do 30 seconds on, 15 seconds off and keep count to stay locked in.",
    benefit: "A quick burst that wakes up the brain between tasks.",
  },
  {
    id: "wall-sit-plank",
    name: "Wall Sit & Plank Hold",
    category: "focus",
    met: 2.8,
    intensity: "Moderate",
    equipment: "None",
    cues: "Hold each for 30-45 seconds; breathe steadily and keep your core braced.",
    benefit: "Builds grit and posture through short isometric holds.",
  },
  {
    id: "stair-climbing",
    name: "Stair Climbing",
    category: "focus",
    met: 4.0,
    intensity: "Moderate",
    equipment: "Stairs",
    cues: "Take the steps at a steady pace and use the rail only if you need it.",
    benefit: "Raises your heart rate in minutes, no gym required.",
  },
  {
    id: "shadow-boxing",
    name: "Shadow Boxing",
    category: "focus",
    met: 5.8,
    intensity: "Moderate",
    equipment: "None",
    cues: "Stay light on your feet and punch from the hips, not just the arms.",
    benefit: "Burns off restlessness and sharpens reflexes.",
  },

  // ---------------------------------------------------------------- Stay breathable
  {
    id: "box-breathing",
    name: "Box Breathing",
    category: "breath",
    met: 1.5,
    intensity: "Light",
    equipment: "None",
    cues: "Inhale 4, hold 4, exhale 4, hold 4 and repeat for the whole session.",
    benefit: "Steadies a racing mind, used by athletes and first responders.",
  },
  {
    id: "four-seven-eight",
    name: "4-7-8 Relaxing Breath",
    category: "breath",
    met: 1.5,
    intensity: "Light",
    equipment: "None",
    cues: "Inhale through the nose for 4, hold for 7 and exhale slowly for 8.",
    benefit: "Signals your nervous system that it is safe to wind down.",
  },
  {
    id: "diaphragmatic-breathing",
    name: "Diaphragmatic Breathing",
    category: "breath",
    met: 1.5,
    intensity: "Light",
    equipment: "None",
    cues: "Rest a hand on your belly and let it rise as you inhale; keep shoulders still.",
    benefit: "Trains deeper, more efficient breathing for everyday calm.",
  },
  {
    id: "alternate-nostril",
    name: "Alternate Nostril Breathing",
    category: "breath",
    met: 1.5,
    intensity: "Light",
    equipment: "None",
    cues: "Close one nostril, inhale, switch, exhale, and continue in a smooth loop.",
    benefit: "Balances both sides of the breath and settles pre-task nerves.",
  },
  {
    id: "pursed-lip",
    name: "Pursed-Lip Breathing",
    category: "breath",
    met: 1.5,
    intensity: "Light",
    equipment: "None",
    cues: "Inhale through the nose for 2 and exhale through pursed lips for 4.",
    benefit: "Keeps airways open longer and makes each breath count.",
  },
  {
    id: "coherent-breathing",
    name: "Coherent Breathing",
    category: "breath",
    met: 1.5,
    intensity: "Light",
    equipment: "None",
    cues: "Breathe in for 5 and out for 5, about six breaths a minute.",
    benefit: "Syncs heart rhythm and breath to steady your whole system.",
  },
  {
    id: "breath-led-stretch",
    name: "Breath-Led Stretch",
    category: "breath",
    met: 2.3,
    intensity: "Light",
    equipment: "Mat",
    cues: "Inhale to lengthen and exhale to go a little deeper into each stretch.",
    benefit: "Loosens tight muscles while keeping the breath slow.",
  },
  {
    id: "energizing-breath",
    name: "Energizing Breath",
    category: "breath",
    met: 2.0,
    intensity: "Light",
    equipment: "None",
    cues: "Brisk, rhythmic nose breaths; stop straight away if you feel dizzy.",
    benefit: "A quick wake-up call for heavy eyelids and low energy.",
  },
];

export function exercisesByCategory(category: ExerciseCategoryId): Exercise[] {
  return EXERCISES.filter((exercise) => exercise.category === category);
}
