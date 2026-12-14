/**
 * Structured exercise tutorials.
 *
 * Every bundled exercise has a hand-written entry here. Custom and AI-added
 * exercises fall back to a smart equipment-based template, or to a Gemini
 * generated tutorial (see `lib/tutorialCache.ts`) that is cached for next time.
 */

import {
  MuscleRegion,
  muscleTargetsFor,
  regionFromLabel,
} from '@/lib/muscleIntensity';
import { Muscle } from '@/lib/types';

export type TutorialSource = 'library' | 'ai' | 'template';

export interface ExerciseTutorial {
  name: string;
  equipment: string;
  primary: MuscleRegion[];
  secondary: MuscleRegion[];
  steps: string[];
  breathing: string;
  mistakes: string[];
  source: TutorialSource;
  /** Curated YouTube form-tutorial video id, when one is known. */
  youtubeVideoId?: string;
}

interface Entry {
  name: string;
  muscle: Muscle;
  equipment: string;
  steps: string[];
  breathing: string;
  mistakes: string[];
}

const ENTRIES: Entry[] = [
  {
    name: 'Barbell Bench Press',
    muscle: 'Chest',
    equipment: 'Barbell',
    steps: [
      'Lie flat with your eyes under the bar, feet planted and shoulder blades pinched back.',
      'Grip just outside shoulder width, unrack and lower the bar to mid-chest.',
      'Press the bar up and slightly back until your elbows lock without flaring.',
      'Keep wrists stacked over elbows and your butt on the bench throughout.',
    ],
    breathing: 'Inhale on the way down, brace, then exhale as you press up.',
    mistakes: [
      'Bouncing the bar off your chest.',
      'Flaring elbows past 75° and rolling the shoulders forward.',
      'Lifting your hips to cheat the press.',
    ],
  },
  {
    name: 'Incline Dumbbell Press',
    muscle: 'Chest',
    equipment: 'Dumbbell',
    steps: [
      'Set the bench to 30–45° and sit with the dumbbells resting on your thighs.',
      'Kick the weights up and lower them to chest level with elbows tucked about 45°.',
      'Press up and slightly inward until the dumbbells almost touch.',
      'Keep a gentle lower-back arch and both feet flat on the floor.',
    ],
    breathing: 'Inhale as you lower, exhale as you press.',
    mistakes: [
      'Setting the bench so steep it becomes a shoulder press.',
      'Clanging the dumbbells together at the top.',
      'Letting the elbows drift far behind your torso.',
    ],
  },
  {
    name: 'Machine Chest Press',
    muscle: 'Chest',
    equipment: 'Machine',
    steps: [
      'Adjust the seat so the handles sit at mid-chest height.',
      'Sit tall with your shoulder blades back and feet flat.',
      'Press the handles forward until your arms are almost straight, then return slowly.',
    ],
    breathing: 'Exhale on the press, inhale on the return.',
    mistakes: [
      'Letting the weight stack slam down.',
      'Shrugging your shoulders toward your ears.',
      'Half-repping to move more weight.',
    ],
  },
  {
    name: 'Cable Fly',
    muscle: 'Chest',
    equipment: 'Cable',
    steps: [
      'Set both pulleys at chest height and grab a handle in each hand.',
      'Step forward into a split stance with a slight lean and soft elbows.',
      'Sweep your hands together in a wide arc, squeezing your chest.',
      'Open your arms slowly until you feel a stretch, without rolling the shoulders.',
    ],
    breathing: 'Exhale as you bring your hands together, inhale as you open.',
    mistakes: [
      'Bending the elbows and turning it into a press.',
      'Using too much weight and losing the arc.',
      'Overstretching the shoulders at the bottom.',
    ],
  },
  {
    name: 'Push-Up',
    muscle: 'Chest',
    equipment: 'Bodyweight',
    steps: [
      'Set your hands slightly wider than your shoulders and your body in a straight line.',
      'Brace your core and glutes, then lower your chest to just above the floor.',
      'Push the floor away until your elbows are straight, keeping hips level.',
    ],
    breathing: 'Inhale on the way down, exhale as you push up.',
    mistakes: [
      'Sagging hips or piking the butt up.',
      'Flaring the elbows straight out to the sides.',
      'Only doing half the range of motion.',
    ],
  },
  {
    name: 'Dumbbell Fly',
    muscle: 'Chest',
    equipment: 'Dumbbell',
    steps: [
      'Lie flat with the dumbbells over your chest and palms facing each other.',
      'Keep a slight bend in the elbows and lower your arms out in a wide arc.',
      'Stop when you feel a chest stretch, then hug the weights back together.',
    ],
    breathing: 'Inhale as you open your arms, exhale as you bring them together.',
    mistakes: [
      'Bending the elbows into a press.',
      'Going too heavy and straining the shoulders.',
      'Dropping below shoulder level.',
    ],
  },
  {
    name: 'Lat Pulldown',
    muscle: 'Back',
    equipment: 'Cable',
    steps: [
      'Set the thigh pad snug and grip the bar just outside shoulder width.',
      'Sit tall with your chest up and pull the bar to your upper chest.',
      'Drive your elbows down toward your ribs, then let the bar rise under control.',
    ],
    breathing: 'Exhale as you pull down, inhale as you return.',
    mistakes: [
      'Leaning way back and using bodyweight.',
      'Pulling the bar behind your neck.',
      'Letting the shoulders shrug at the top.',
    ],
  },
  {
    name: 'Seated Cable Row',
    muscle: 'Back',
    equipment: 'Cable',
    steps: [
      'Set the foot plate so your knees are slightly bent and grip the handle.',
      'Sit tall with a neutral spine and your arms extended.',
      'Pull the handle to your lower ribs, squeezing your shoulder blades together.',
      'Extend the arms slowly without letting your back round.',
    ],
    breathing: 'Exhale as you row in, inhale as you release.',
    mistakes: [
      'Rocking your torso back and forth.',
      'Shrugging the shoulders instead of pulling them back.',
      'Rounding the lower back on the stretch.',
    ],
  },
  {
    name: 'One-Arm Dumbbell Row',
    muscle: 'Back',
    equipment: 'Dumbbell',
    steps: [
      'Place one hand and knee on a bench with the other foot planted.',
      'Let the dumbbell hang below your shoulder with a flat back.',
      'Row the dumbbell to your hip, keeping the elbow close to your side.',
      'Lower it slowly to a full stretch without twisting your torso.',
    ],
    breathing: 'Exhale as you row up, inhale as you lower.',
    mistakes: [
      'Rotating the torso to lift heavier.',
      'Yanking with the lower back.',
      'Pulling the weight to your chest instead of your hip.',
    ],
  },
  {
    name: 'Chest-Supported Row',
    muscle: 'Back',
    equipment: 'Machine',
    steps: [
      'Set the pad so your chest is supported and your arms hang freely.',
      'Grip the handles with a neutral spine and feet planted.',
      'Pull the handles toward your ribs, squeezing your shoulder blades.',
      'Return slowly until your arms are straight.',
    ],
    breathing: 'Exhale on the pull, inhale on the return.',
    mistakes: [
      'Lifting your chest off the pad.',
      'Using momentum to swing the weight.',
      'Shrugging instead of retracting the shoulder blades.',
    ],
  },
  {
    name: 'Assisted Pull-Up',
    muscle: 'Back',
    equipment: 'Machine',
    steps: [
      'Set the assistance weight and step onto the platform.',
      'Grip the handles with palms facing away and shoulders engaged.',
      'Pull until your chin clears the handles, driving your elbows down.',
      'Lower under control to a full hang.',
    ],
    breathing: 'Exhale as you pull up, inhale as you lower.',
    mistakes: [
      'Kipping or swinging your legs.',
      'Stopping short of a full hang.',
      'Letting the shoulders shrug at the bottom.',
    ],
  },
  {
    name: 'Straight-Arm Pulldown',
    muscle: 'Back',
    equipment: 'Cable',
    steps: [
      'Set the pulley high and grip the bar with straight arms.',
      'Stand a step back with a slight hip hinge and braced core.',
      'Sweep the bar down to your thighs, keeping your elbows locked.',
      'Let it rise slowly until you feel your lats stretch.',
    ],
    breathing: 'Exhale as you pull down, inhale as you return.',
    mistakes: [
      'Bending the elbows into a pushdown.',
      'Leaning too far forward.',
      'Using the lower back to swing the bar.',
    ],
  },
  {
    name: 'Seated Dumbbell Press',
    muscle: 'Shoulders',
    equipment: 'Dumbbell',
    steps: [
      'Set the bench upright and sit with the dumbbells at shoulder height.',
      'Press the weights overhead until your arms are nearly straight.',
      'Lower slowly to ear level with your elbows under your wrists.',
    ],
    breathing: 'Exhale as you press up, inhale as you lower.',
    mistakes: [
      'Arching the lower back off the bench.',
      'Letting the elbows flare far behind you.',
      'Banging the dumbbells together at the top.',
    ],
  },
  {
    name: 'Lateral Raise',
    muscle: 'Shoulders',
    equipment: 'Dumbbell',
    steps: [
      'Stand with dumbbells at your sides and a slight bend in the elbows.',
      'Raise your arms out to the sides until they reach shoulder height.',
      'Lower slowly, keeping tension on the side delts.',
    ],
    breathing: 'Exhale as you raise, inhale as you lower.',
    mistakes: [
      'Swinging with momentum.',
      'Raising above shoulder height with a shrug.',
      'Turning the thumbs down and internally rotating.',
    ],
  },
  {
    name: 'Rear Delt Fly',
    muscle: 'Shoulders',
    equipment: 'Cable',
    steps: [
      'Set the pulleys high and grab the opposite handle in each hand.',
      'Step back with your arms extended and a soft elbow bend.',
      'Pull the handles out and back in a wide arc, squeezing the rear delts.',
      'Return slowly without letting the shoulders roll forward.',
    ],
    breathing: 'Exhale as you fly back, inhale as you return.',
    mistakes: [
      'Using the traps and shrugging.',
      'Bending the elbows into a row.',
      'Leaning back to swing the weight.',
    ],
  },
  {
    name: 'Face Pull',
    muscle: 'Shoulders',
    equipment: 'Cable',
    steps: [
      'Set the pulley at face height with a rope attachment.',
      'Grip the rope with palms facing in and step back to load the cable.',
      'Pull the rope toward your forehead, spreading the ends apart.',
      'Squeeze the rear delts and return under control.',
    ],
    breathing: 'Exhale as you pull, inhale as you return.',
    mistakes: [
      'Letting the elbows drop below the hands.',
      'Leaning back and using bodyweight.',
      'Rushing the return.',
    ],
  },
  {
    name: 'Machine Shoulder Press',
    muscle: 'Shoulders',
    equipment: 'Machine',
    steps: [
      'Adjust the seat so the handles start at shoulder height.',
      'Sit tall with your back against the pad and feet flat.',
      'Press the handles overhead until your arms are almost straight.',
      'Lower slowly to the starting position.',
    ],
    breathing: 'Exhale as you press, inhale as you lower.',
    mistakes: [
      'Arching the lower back.',
      'Letting the weight stack slam.',
      'Shortening the range at the top.',
    ],
  },
  {
    name: 'Dumbbell Curl',
    muscle: 'Arms',
    equipment: 'Dumbbell',
    steps: [
      'Stand tall with dumbbells at your sides, palms forward.',
      'Keep your elbows pinned to your ribs and curl the weights up.',
      'Squeeze the biceps at the top, then lower slowly.',
    ],
    breathing: 'Exhale as you curl up, inhale as you lower.',
    mistakes: [
      'Swinging the torso to lift.',
      'Letting the elbows drift forward.',
      'Dropping the weights on the way down.',
    ],
  },
  {
    name: 'Hammer Curl',
    muscle: 'Arms',
    equipment: 'Dumbbell',
    steps: [
      'Hold the dumbbells with a neutral grip, palms facing each other.',
      'Keep your elbows close to your sides and curl up.',
      'Pause at the top, then lower under control.',
    ],
    breathing: 'Exhale on the curl, inhale on the lowering.',
    mistakes: [
      'Leaning back and using momentum.',
      'Rotating the wrists during the rep.',
      'Cutting the bottom range short.',
    ],
  },
  {
    name: 'Cable Triceps Pushdown',
    muscle: 'Arms',
    equipment: 'Cable',
    steps: [
      'Set the pulley high and grip the bar or rope.',
      'Pin your elbows to your sides and stand tall.',
      'Push the handle down until your arms are straight, squeezing the triceps.',
      'Let it rise slowly to a 90° elbow angle.',
    ],
    breathing: 'Exhale as you push down, inhale as you return.',
    mistakes: [
      'Letting the elbows flare out.',
      'Leaning over the weight.',
      'Using the shoulders to push.',
    ],
  },
  {
    name: 'Overhead Triceps Extension',
    muscle: 'Arms',
    equipment: 'Cable',
    steps: [
      'Set the pulley low and face away with the rope behind your head.',
      'Keep your elbows pointing forward and close to your ears.',
      'Extend your arms forward and up until straight.',
      'Lower the rope behind your head under control.',
    ],
    breathing: 'Exhale as you extend, inhale as you lower.',
    mistakes: [
      'Flaring the elbows wide.',
      'Arching the lower back.',
      'Letting the rope pull you forward.',
    ],
  },
  {
    name: 'Preacher Curl',
    muscle: 'Arms',
    equipment: 'Machine',
    steps: [
      'Adjust the seat so your armpits sit over the pad.',
      'Rest your upper arms on the pad and grip the handle.',
      'Curl the weight up without lifting your elbows off the pad.',
      'Lower slowly until your arms are almost straight.',
    ],
    breathing: 'Exhale as you curl, inhale as you lower.',
    mistakes: [
      'Lifting the elbows off the pad.',
      'Dropping into a full stretch too fast.',
      'Using shoulder momentum.',
    ],
  },
  {
    name: 'Plank',
    muscle: 'Core',
    equipment: 'Bodyweight',
    steps: [
      'Set your forearms under your shoulders and feet hip-width apart.',
      'Brace your core and glutes so your body forms a straight line.',
      'Hold while breathing steadily, keeping the hips level.',
    ],
    breathing: 'Breathe slowly and steadily — never hold your breath.',
    mistakes: [
      'Sagging the hips or piking up.',
      'Holding your breath.',
      'Looking up and craning the neck.',
    ],
  },
  {
    name: 'Dead Bug',
    muscle: 'Core',
    equipment: 'Bodyweight',
    steps: [
      'Lie on your back with arms up and knees bent at 90°.',
      'Press your lower back gently into the floor and brace.',
      'Extend the opposite arm and leg slowly, then return.',
    ],
    breathing: 'Exhale as you extend, inhale as you return.',
    mistakes: [
      'Letting the lower back arch off the floor.',
      'Moving too fast.',
      'Holding your breath.',
    ],
  },
  {
    name: 'Cable Crunch',
    muscle: 'Core',
    equipment: 'Cable',
    steps: [
      'Kneel facing the pulley and hold the rope beside your head.',
      'Hinge at the waist and crunch your ribs toward your hips.',
      'Squeeze your abs, then return slowly to the start.',
    ],
    breathing: 'Exhale as you crunch down, inhale as you return.',
    mistakes: [
      'Pulling with your arms.',
      'Hinging at the hips instead of the waist.',
      'Letting the weight stack drop.',
    ],
  },
  {
    name: 'Hanging Knee Raise',
    muscle: 'Core',
    equipment: 'Bodyweight',
    steps: [
      'Hang from the bar with your shoulders engaged and legs straight.',
      'Raise your knees toward your chest without swinging.',
      'Lower slowly to a controlled hang.',
    ],
    breathing: 'Exhale as you raise your knees, inhale as you lower.',
    mistakes: [
      'Swinging the legs for momentum.',
      'Letting the shoulders shrug up.',
      'Dropping the legs too fast.',
    ],
  },
  {
    name: 'Pallof Press',
    muscle: 'Core',
    equipment: 'Cable',
    steps: [
      'Set the cable at chest height and stand side-on to the machine.',
      'Hold the handle at your chest with both hands and brace.',
      'Press the handle straight out, resisting the pull to rotate.',
      'Return slowly to your chest without twisting.',
    ],
    breathing: 'Exhale as you press out, inhale as you return.',
    mistakes: [
      'Letting the torso rotate toward the machine.',
      'Shrugging the shoulders.',
      'Rushing the press.',
    ],
  },
  {
    name: 'Back Squat',
    muscle: 'Quads',
    equipment: 'Barbell',
    steps: [
      'Set the bar on your upper back and unrack with a braced core.',
      'Stand shoulder-width with toes slightly out.',
      'Bend your knees and hips together, sitting down between your heels.',
      'Drive through mid-foot to stand tall, keeping your chest up.',
    ],
    breathing: 'Inhale and brace before you descend, exhale as you drive up.',
    mistakes: [
      'Letting the knees cave inward.',
      'Rounding the lower back at the bottom.',
      'Heels lifting off the floor.',
    ],
  },
  {
    name: 'Leg Press',
    muscle: 'Quads',
    equipment: 'Machine',
    steps: [
      'Sit with your back and hips flat against the pad.',
      'Place your feet shoulder-width on the platform and release the safeties.',
      'Lower until your knees reach about 90°, then press back up.',
    ],
    breathing: 'Inhale as you lower, exhale as you press.',
    mistakes: [
      'Letting the lower back round off the pad.',
      'Locking the knees hard at the top.',
      'Letting the knees cave inward.',
    ],
  },
  {
    name: 'Goblet Squat',
    muscle: 'Quads',
    equipment: 'Dumbbell',
    steps: [
      'Hold one dumbbell at your chest with both hands.',
      'Stand shoulder-width with toes slightly out and brace.',
      'Squat down between your hips, keeping your chest tall.',
      'Drive through your whole foot to stand.',
    ],
    breathing: 'Inhale as you descend, exhale as you stand.',
    mistakes: [
      'Letting the dumbbell pull you forward.',
      'Heels lifting off the floor.',
      'Knees caving inward.',
    ],
  },
  {
    name: 'Walking Lunge',
    muscle: 'Quads',
    equipment: 'Dumbbell',
    steps: [
      'Hold dumbbells at your sides and stand tall.',
      'Step forward and lower until both knees are near 90°.',
      'Drive through the front heel to step through into the next lunge.',
    ],
    breathing: 'Inhale as you lower, exhale as you drive up.',
    mistakes: [
      'Letting the front knee cave inward.',
      'Taking steps that are too short.',
      'Leaning the torso too far forward.',
    ],
  },
  {
    name: 'Leg Extension',
    muscle: 'Quads',
    equipment: 'Machine',
    steps: [
      'Adjust the seat so your knees line up with the machine pivot.',
      'Place your shins behind the pad and grip the handles.',
      'Extend your legs until straight, squeezing the quads.',
      'Lower slowly without letting the stack slam.',
    ],
    breathing: 'Exhale as you extend, inhale as you lower.',
    mistakes: [
      'Swinging the weight up.',
      'Locking out with a jerk.',
      'Letting the weight drop fast.',
    ],
  },
  {
    name: 'Romanian Deadlift',
    muscle: 'Hamstrings',
    equipment: 'Barbell',
    steps: [
      'Stand with the bar at your hips, feet hip-width and knees soft.',
      'Hinge at the hips and push them back, keeping the bar close.',
      'Lower until you feel a hamstring stretch with a flat back.',
      'Drive your hips forward to stand tall.',
    ],
    breathing: 'Inhale as you hinge down, exhale as you stand.',
    mistakes: [
      'Rounding the back to reach lower.',
      'Bending the knees into a squat.',
      'Letting the bar drift away from your legs.',
    ],
  },
  {
    name: 'Seated Leg Curl',
    muscle: 'Hamstrings',
    equipment: 'Machine',
    steps: [
      'Adjust the seat and pad so your knees sit at the pivot.',
      'Place your lower legs on the roller and grip the handles.',
      'Curl your heels down and under, squeezing the hamstrings.',
      'Return slowly to a controlled stretch.',
    ],
    breathing: 'Exhale as you curl, inhale as you return.',
    mistakes: [
      'Lifting your hips off the seat.',
      'Swinging the weight.',
      'Letting the stack slam on the return.',
    ],
  },
  {
    name: 'Lying Leg Curl',
    muscle: 'Hamstrings',
    equipment: 'Machine',
    steps: [
      'Lie face down with your knees just past the pad edge.',
      'Hook your heels under the roller and brace your hips down.',
      'Curl your heels toward your glutes, squeezing the hamstrings.',
      'Lower slowly without lifting your hips.',
    ],
    breathing: 'Exhale as you curl, inhale as you lower.',
    mistakes: [
      'Arching the lower back to help.',
      'Bouncing out of the bottom.',
      'Letting the weight drop.',
    ],
  },
  {
    name: 'Good Morning',
    muscle: 'Hamstrings',
    equipment: 'Barbell',
    steps: [
      'Place a light bar on your upper back and stand tall.',
      'Hinge at the hips with soft knees, pushing your hips back.',
      'Lower until your torso is near parallel with a flat back.',
      'Drive your hips forward to stand.',
    ],
    breathing: 'Inhale as you hinge, exhale as you stand.',
    mistakes: [
      'Rounding the lower back.',
      'Using too much weight too soon.',
      'Bending the knees into a squat.',
    ],
  },
  {
    name: 'Hip Thrust',
    muscle: 'Glutes',
    equipment: 'Barbell',
    steps: [
      'Sit with your upper back against a bench and the bar across your hips.',
      'Plant your feet shoulder-width and brace your core.',
      'Drive through your heels and squeeze your glutes to lift your hips.',
      'Pause at the top, then lower under control.',
    ],
    breathing: 'Exhale as you thrust up, inhale as you lower.',
    mistakes: [
      'Overarching the lower back at the top.',
      'Pushing through your toes.',
      'Letting the bar dig into your hips without a pad.',
    ],
  },
  {
    name: 'Glute Bridge',
    muscle: 'Glutes',
    equipment: 'Bodyweight',
    steps: [
      'Lie on your back with knees bent and feet flat near your hips.',
      'Brace your core and press your lower back gently down.',
      'Drive through your heels to lift your hips, squeezing your glutes.',
      'Lower slowly without letting your knees cave.',
    ],
    breathing: 'Exhale as you lift, inhale as you lower.',
    mistakes: [
      'Arching the lower back instead of using the glutes.',
      'Pushing through the toes.',
      'Rushing the reps.',
    ],
  },
  {
    name: 'Cable Kickback',
    muscle: 'Glutes',
    equipment: 'Cable',
    steps: [
      'Set the pulley low and attach an ankle strap.',
      'Hold the frame and hinge slightly forward with a braced core.',
      'Kick the working leg back and up, squeezing the glute.',
      'Return slowly without swinging.',
    ],
    breathing: 'Exhale as you kick back, inhale as you return.',
    mistakes: [
      'Arching the lower back to lift higher.',
      'Swinging the leg with momentum.',
      'Rotating the hips open.',
    ],
  },
  {
    name: 'Bulgarian Split Squat',
    muscle: 'Glutes',
    equipment: 'Dumbbell',
    steps: [
      'Place your rear foot on a bench and step your front foot forward.',
      'Stand tall with dumbbells at your sides and brace.',
      'Lower until your front thigh is near parallel, back knee toward the floor.',
      'Drive through the front heel to stand.',
    ],
    breathing: 'Inhale as you lower, exhale as you drive up.',
    mistakes: [
      'Front foot too close to the bench.',
      'Letting the front knee cave inward.',
      'Leaning the torso too far forward.',
    ],
  },
  {
    name: 'Standing Calf Raise',
    muscle: 'Calves',
    equipment: 'Machine',
    steps: [
      'Stand with the balls of your feet on the platform, heels hanging.',
      'Keep your knees soft and rise onto your toes as high as possible.',
      'Pause at the top, then lower your heels into a deep stretch.',
    ],
    breathing: 'Exhale as you rise, inhale as you lower.',
    mistakes: [
      'Bouncing out of the stretch.',
      'Bending the knees to cheat.',
      'Cutting the top squeeze short.',
    ],
  },
  {
    name: 'Seated Calf Raise',
    muscle: 'Calves',
    equipment: 'Machine',
    steps: [
      'Sit with the pads on your thighs and the balls of your feet on the platform.',
      'Release the safety and lower your heels into a stretch.',
      'Press up onto your toes, squeezing the calves.',
      'Lower slowly to the stretch.',
    ],
    breathing: 'Exhale as you press up, inhale as you lower.',
    mistakes: [
      'Using a tiny range of motion.',
      'Bouncing the weight.',
      'Letting the weight slam down.',
    ],
  },
  {
    name: 'Incline Treadmill Walk',
    muscle: 'Cardio',
    equipment: 'Machine',
    steps: [
      'Set the incline to 8–12% and start at a comfortable walking pace.',
      'Stand tall with only a light touch on the handrails if needed.',
      'Walk with long, controlled strides for the target time.',
    ],
    breathing: 'Breathe rhythmically and keep a conversational pace.',
    mistakes: [
      'Holding the handrails and leaning back.',
      'Overstriding and slapping your feet.',
      'Starting too fast and burning out.',
    ],
  },
  {
    name: 'Rowing Machine',
    muscle: 'Cardio',
    equipment: 'Machine',
    steps: [
      'Strap in with shins vertical and arms straight at the catch.',
      'Drive with your legs, then swing the torso and pull the handle to your ribs.',
      'Reverse the order: arms, torso, then legs back to the catch.',
    ],
    breathing: 'Exhale on the drive, inhale on the recovery.',
    mistakes: [
      'Pulling with your arms before your legs.',
      'Rounding your back at the catch.',
      'Rushing the recovery.',
    ],
  },
  {
    name: 'Stationary Bike',
    muscle: 'Cardio',
    equipment: 'Machine',
    steps: [
      'Set the saddle so your knee is slightly bent at the bottom of the pedal stroke.',
      'Sit tall with a light grip on the bars.',
      'Pedal smoothly at a steady cadence for the target time.',
    ],
    breathing: 'Breathe steadily and keep your shoulders relaxed.',
    mistakes: [
      'Saddle too low, straining the knees.',
      'Gripping the bars too hard.',
      'Bouncing in the saddle.',
    ],
  },
  {
    name: 'Elliptical',
    muscle: 'Cardio',
    equipment: 'Machine',
    steps: [
      'Step on with feet flat and grip the moving handles.',
      'Stand tall and drive through your whole foot.',
      'Move arms and legs smoothly at a steady pace.',
    ],
    breathing: 'Breathe rhythmically and keep a sustainable pace.',
    mistakes: [
      'Leaning heavily on the handles.',
      'Letting the heels lift off the pedals.',
      'Going too fast too soon.',
    ],
  },
  {
    name: 'Jump Rope',
    muscle: 'Cardio',
    equipment: 'Bodyweight',
    steps: [
      'Hold the handles at hip height with your elbows close to your sides.',
      'Jump just an inch off the floor, landing softly on the balls of your feet.',
      'Turn the rope with your wrists, not your arms.',
    ],
    breathing: 'Breathe steadily and keep a light, springy rhythm.',
    mistakes: [
      'Jumping too high.',
      'Swinging the rope with the shoulders.',
      'Landing flat-footed and heavy.',
    ],
  },
];

/**
 * Curated YouTube form-tutorial video ids for every bundled exercise.
 *
 * These are the ids the "Watch Form Video" button launches directly in the
 * YouTube app. Swap any id for a different tutorial here and the button picks
 * it up everywhere. When an id is missing (or for a custom/AI exercise with no
 * cached id) the button falls back to a YouTube search, so it never dead-ends.
 */
const YOUTUBE_VIDEO_IDS: Record<string, string> = {
  'Barbell Bench Press': 'rT7DgCr-3pg',
  'Incline Dumbbell Press': '8iPEnn-ltC8',
  'Machine Chest Press': 'xUm0BiZCWlQ',
  'Cable Fly': 'Iwe6AmxVf7o',
  'Push-Up': 'IODxDxX7oi4',
  'Dumbbell Fly': 'eozdVDA78K0',
  'Lat Pulldown': 'CAwf7n6Luuc',
  'Seated Cable Row': 'GZbfZ033f74',
  'One-Arm Dumbbell Row': 'pYcpY20QaE8',
  'Chest-Supported Row': 'H75al24XbB8',
  'Assisted Pull-Up': 'eGo4IYlbE5g',
  'Straight-Arm Pulldown': 'G9uNaXGTJ4w',
  'Seated Dumbbell Press': 'qEwKCR5JCog',
  'Lateral Raise': '3VcKaXpzqRo',
  'Rear Delt Fly': 'EA7u4Q_8HQ0',
  'Face Pull': 'rep-qVOkqgk',
  'Machine Shoulder Press': 'qEwKCR5JCog',
  'Dumbbell Curl': 'ykJmrZ5v0Oo',
  'Hammer Curl': 'zC3nLlEvin4',
  'Cable Triceps Pushdown': '2-LAMcpzODU',
  'Overhead Triceps Extension': 'YbX7Wd8jQ-Q',
  'Preacher Curl': 'fIWP-FRFNU0',
  Plank: 'ASdvN_XEl_c',
  'Dead Bug': 'g_BYB0R-4Ws',
  'Cable Crunch': '2fbujeH3F0E',
  'Hanging Knee Raise': 'Pr1ieGZ5atk',
  'Pallof Press': 'AH_QZLm_0-s',
  'Back Squat': 'ultWZbUMPL8',
  'Leg Press': 'IZxyjW7MPJQ',
  'Goblet Squat': 'MeIiIdhvXT4',
  'Walking Lunge': 'L8fvypPrzzs',
  'Leg Extension': 'YyvSfVjQeL0',
  'Romanian Deadlift': 'JCXUYuzwNrM',
  'Seated Leg Curl': '1Tq3QdYUuHs',
  'Lying Leg Curl': '1Tq3QdYUuHs',
  'Good Morning': 'YAUn0l0UJ4c',
  'Hip Thrust': 'SEdqd1n0cvg',
  'Glute Bridge': 'OUgsJ8-Vi0E',
  'Cable Kickback': 'SvL6cfnZ5yY',
  'Bulgarian Split Squat': '2C-uNgKwPLE',
  'Standing Calf Raise': 'YMmgqO8Jo-k',
  'Seated Calf Raise': 'JbyjNymZOt0',
  'Incline Treadmill Walk': '5eMu2kQxQzM',
  'Rowing Machine': 'H0r_ZPXJLtg',
  'Stationary Bike': '2LM4KJoHEEM',
  Elliptical: 'P4pKvWvN9_c',
  'Jump Rope': 'u3zgHI8QnqE',
};

/** Direct, playable YouTube URL for a known video id. */
export function youtubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

/** YouTube search URL — used only when no video id is available. */
export function youtubeSearchUrl(name: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${name} proper form tutorial`
  )}`;
}

/**
 * Resolves the URL the "Watch Form Video" button opens: a direct, playable
 * video when an id is known (library or cached), otherwise a YouTube search.
 */
export function resolveVideoUrl(
  tutorial: Pick<ExerciseTutorial, 'name' | 'youtubeVideoId'>,
  cachedVideoId?: string | null
): string {
  const id = (tutorial.youtubeVideoId || cachedVideoId || '').trim();
  return id ? youtubeWatchUrl(id) : youtubeSearchUrl(tutorial.name);
}

function buildTutorial(entry: Entry, source: TutorialSource): ExerciseTutorial {
  const targets = muscleTargetsFor(entry.name, entry.muscle);
  return {
    name: entry.name,
    equipment: entry.equipment,
    primary: targets.primary,
    secondary: targets.secondary,
    steps: entry.steps,
    breathing: entry.breathing,
    mistakes: entry.mistakes,
    source,
    youtubeVideoId: YOUTUBE_VIDEO_IDS[entry.name],
  };
}

const LIBRARY: ExerciseTutorial[] = ENTRIES.map((entry) =>
  buildTutorial(entry, 'library')
);

const BY_NAME = new Map(LIBRARY.map((tutorial) => [normalizeName(tutorial.name), tutorial]));

export function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ALIASES: Record<string, string> = {
  bench: 'Barbell Bench Press',
  'bench press': 'Barbell Bench Press',
  'flat bench': 'Barbell Bench Press',
  'incline press': 'Incline Dumbbell Press',
  'incline bench': 'Incline Dumbbell Press',
  'push up': 'Push-Up',
  pushup: 'Push-Up',
  'press up': 'Push-Up',
  fly: 'Dumbbell Fly',
  flye: 'Dumbbell Fly',
  'pec fly': 'Cable Fly',
  'pec deck': 'Cable Fly',
  pulldown: 'Lat Pulldown',
  'lat pulldown': 'Lat Pulldown',
  row: 'Seated Cable Row',
  'cable row': 'Seated Cable Row',
  'db row': 'One-Arm Dumbbell Row',
  'dumbbell row': 'One-Arm Dumbbell Row',
  'pull up': 'Assisted Pull-Up',
  pullup: 'Assisted Pull-Up',
  'chin up': 'Assisted Pull-Up',
  'shoulder press': 'Seated Dumbbell Press',
  ohp: 'Seated Dumbbell Press',
  'overhead press': 'Seated Dumbbell Press',
  'military press': 'Seated Dumbbell Press',
  'side raise': 'Lateral Raise',
  'lateral raise': 'Lateral Raise',
  'reverse fly': 'Rear Delt Fly',
  'rear delt fly': 'Rear Delt Fly',
  'face pull': 'Face Pull',
  curl: 'Dumbbell Curl',
  'bicep curl': 'Dumbbell Curl',
  hammer: 'Hammer Curl',
  pushdown: 'Cable Triceps Pushdown',
  'tricep pushdown': 'Cable Triceps Pushdown',
  'skull crusher': 'Overhead Triceps Extension',
  'overhead extension': 'Overhead Triceps Extension',
  plank: 'Plank',
  crunch: 'Cable Crunch',
  'knee raise': 'Hanging Knee Raise',
  'leg raise': 'Hanging Knee Raise',
  pallof: 'Pallof Press',
  squat: 'Back Squat',
  'back squat': 'Back Squat',
  goblet: 'Goblet Squat',
  lunge: 'Walking Lunge',
  'leg extension': 'Leg Extension',
  rdl: 'Romanian Deadlift',
  romanian: 'Romanian Deadlift',
  deadlift: 'Romanian Deadlift',
  'leg curl': 'Seated Leg Curl',
  'hamstring curl': 'Seated Leg Curl',
  'good morning': 'Good Morning',
  'hip thrust': 'Hip Thrust',
  'glute bridge': 'Glute Bridge',
  kickback: 'Cable Kickback',
  'split squat': 'Bulgarian Split Squat',
  'calf raise': 'Standing Calf Raise',
  calf: 'Standing Calf Raise',
  treadmill: 'Incline Treadmill Walk',
  walk: 'Incline Treadmill Walk',
  rower: 'Rowing Machine',
  rowing: 'Rowing Machine',
  bike: 'Stationary Bike',
  cycle: 'Stationary Bike',
  elliptical: 'Elliptical',
  'jump rope': 'Jump Rope',
  skip: 'Jump Rope',
};

/**
 * Exact / alias / keyword lookup against the hand-written library. Returns
 * null when the exercise is not covered.
 */
export function getLibraryTutorial(name: string): ExerciseTutorial | null {
  const key = normalizeName(name);
  if (!key) return null;

  const exact = BY_NAME.get(key);
  if (exact) return exact;

  const alias = ALIASES[key];
  if (alias) {
    const found = BY_NAME.get(normalizeName(alias));
    if (found) return found;
  }

  // Keyword fallback: the query contains a library exercise name, or vice versa.
  const queryTokens = key.split(' ').filter(Boolean);
  let best: ExerciseTutorial | null = null;
  let bestScore = 0;
  for (const tutorial of LIBRARY) {
    const libraryKey = normalizeName(tutorial.name);
    if (libraryKey.includes(key) || key.includes(libraryKey)) {
      const score = libraryKey.length;
      if (score > bestScore) {
        best = tutorial;
        bestScore = score;
      }
      continue;
    }
    const libraryTokens = libraryKey.split(' ');
    const hits = queryTokens.filter((token) => libraryTokens.includes(token)).length;
    if (hits >= 2 && hits / queryTokens.length >= 0.5) {
      const score = hits * 10 - Math.abs(libraryTokens.length - queryTokens.length);
      if (score > bestScore) {
        best = tutorial;
        bestScore = score;
      }
    }
  }

  return best;
}

/** Every hand-written tutorial, useful for tests and search. */
export function allLibraryTutorials(): ExerciseTutorial[] {
  return LIBRARY;
}

/* -------------------------------------------------------------------------- */
/* Dynamic fallback                                                           */
/* -------------------------------------------------------------------------- */

const EQUIPMENT_SETUP: Record<string, string> = {
  Barbell: 'Load the bar evenly and set your grip just outside shoulder width.',
  Dumbbell: 'Pick up a pair of dumbbells with a neutral grip and brace before you start.',
  Cable: 'Set the pulley to the right height, attach the handle and take up the slack.',
  Machine: 'Adjust the seat and pad so the pivot lines up with your working joint.',
  Kettlebell: 'Hinge, grip the kettlebell handle and keep it close to your body.',
  Band: 'Anchor the band at the right height and check it for wear before pulling.',
  Bodyweight: 'Set your hands and feet so your body forms one straight line.',
};

const GROUP_CUE: Record<Muscle, string> = {
  Chest: 'Think about squeezing your chest as you drive the weight forward.',
  Back: 'Lead with your elbows and squeeze your shoulder blades together.',
  Shoulders: 'Keep your ribs down and press the weight in a smooth arc.',
  Arms: 'Keep your elbows still and let the target muscle do the work.',
  Core: 'Brace as if bracing for a punch and keep your spine neutral.',
  Quads: 'Sit into your hips and drive through your whole foot.',
  Hamstrings: 'Hinge at the hips and feel the stretch down the back of your thighs.',
  Glutes: 'Squeeze your glutes at the top without arching your lower back.',
  Calves: 'Pause at the top and lower into a full stretch on every rep.',
  Cardio: 'Settle into a steady rhythm you can sustain for the whole set.',
};

/**
 * Equipment-based biomechanical template for exercises with no library entry
 * and no network. Never fails, so the tutorial button always works offline.
 */
export function buildTemplateTutorial(input: {
  name: string;
  muscle: Muscle;
  equipment?: string;
}): ExerciseTutorial {
  const equipment = input.equipment?.trim() || 'Bodyweight';
  const targets = muscleTargetsFor(input.name, input.muscle);
  const primaryLabel = targets.primary.join(' & ');
  return {
    name: input.name,
    equipment,
    primary: targets.primary,
    secondary: targets.secondary,
    steps: [
      EQUIPMENT_SETUP[equipment] ?? EQUIPMENT_SETUP.Bodyweight,
      `Set your stance so the ${primaryLabel} are loaded, then brace your core before the first rep.`,
      GROUP_CUE[input.muscle],
      'Move through a full, controlled range and return to the start without losing tension.',
    ],
    breathing: 'Exhale through the hardest part of the rep and inhale on the way back.',
    mistakes: [
      'Using momentum instead of controlled tension.',
      'Cutting the range of motion short.',
      'Letting your form break down as you get tired.',
    ],
    source: 'template',
  };
}

/** Maps AI-reported muscle names onto heatmap regions. */
export function regionsFromLabels(
  labels: unknown,
  fallback: MuscleRegion[]
): MuscleRegion[] {
  if (!Array.isArray(labels)) return fallback;
  const regions: MuscleRegion[] = [];
  for (const label of labels) {
    if (typeof label !== 'string') continue;
    const region = regionFromLabel(label);
    if (region && !regions.includes(region)) regions.push(region);
  }
  return regions.length > 0 ? regions : fallback;
}
