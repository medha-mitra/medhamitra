/**
 * Menu language. English text is the key; Telugu comes from this table.
 * Anything not listed stays in English. A Telugu speaker should review these
 * before launch.
 */
import { usePrefs } from './prefs';

const te: Record<string, string> = {
  'Kids': 'పిల్లలు',
  'Kids quiz': 'పిల్లల క్విజ్',
  'Click to play the kids quiz': 'పిల్లల క్విజ్ ఆడటానికి క్లిక్ చేయండి',
  'Easy questions about animals, nature, numbers and India. No sign-in needed.': 'జంతువులు, ప్రకృతి, అంకెలు, భారతదేశం గురించి సులభమైన ప్రశ్నలు. సైన్ ఇన్ అవసరం లేదు.',
  'Little minds, big answers!': 'చిన్న మెదళ్ళు, పెద్ద జవాబులు!',
  'A fun quiz for children and young students: animals, nature, numbers, our body and India. Each answer pops up in big letters after 10 seconds.': 'పిల్లలు, చిన్న విద్యార్థుల కోసం సరదా క్విజ్: జంతువులు, ప్రకృతి, అంకెలు, మన శరీరం, భారతదేశం. ప్రతి జవాబు 10 సెకన్ల తర్వాత పెద్ద అక్షరాలలో కనిపిస్తుంది.',
  'Answer before the ball lands.': 'బంతి పడేలోపు జవాబు చెప్పండి.',
  'All topics': 'అన్ని అంశాలు',
  'Animals & Birds': 'జంతువులు & పక్షులు',
  'Nature & Space': 'ప్రకృతి & అంతరిక్షం',
  'Numbers & Shapes': 'అంకెలు & ఆకారాలు',
  'Our India': 'మన భారతదేశం',
  'My Body & Health': 'నా శరీరం & ఆరోగ్యం',
  'Colours & Everyday': 'రంగులు & రోజువారీ',
  // Navigation
  'Home': 'హోమ్',
  'Today’s quiz': 'నేటి క్విజ్',
  'Explore tests': 'టెస్టులు చూడండి',
  'Explore': 'టెస్టులు',
  'Categories': 'విభాగాలు',
  'About': 'మా గురించి',
  'Dashboard': 'డ్యాష్‌బోర్డ్',
  'My tests': 'నా టెస్టులు',
  'Results': 'ఫలితాలు',
  'Revision': 'పునశ్చరణ',
  'Profile': 'ప్రొఫైల్',
  'Log in': 'లాగిన్',
  'Sign up free': 'ఉచితంగా చేరండి',
  'Search tests': 'టెస్టులు వెతకండి',
  'Log out': 'లాగ్ అవుట్',
  'Profile & settings': 'ప్రొఫైల్, సెట్టింగ్‌లు',
  'Admin portal': 'అడ్మిన్ పోర్టల్',
  'Menu': 'మెనూ',
  'Subjects': 'విషయాలు',
  // Home
  'Practise like': 'పరీక్ష రోజులాగే',
  'it’s exam day.': 'సాధన చేయండి.',
  'Timed mock tests in ten categories, from geography and history to banking and technology, in English and Telugu. Your results show every answer beside the right one, so you know what to revise next.':
    'భూగోళం, చరిత్ర నుండి బ్యాంకింగ్, టెక్నాలజీ వరకు పది విభాగాల్లో సమయ పరిమితితో మాక్ టెస్టులు, ఇంగ్లీష్ మరియు తెలుగులో. ఫలితాల్లో మీ ప్రతి జవాబు పక్కన సరైన జవాబు కనిపిస్తుంది, కాబట్టి ఏది మళ్లీ చదవాలో తెలుస్తుంది.',
  'Start practising': 'సాధన మొదలుపెట్టండి',
  'Continue practising': 'సాధన కొనసాగించండి',
  'Mock tests for': 'ఈ పరీక్షలకు మాక్ టెస్టులు',
  'Contents': 'విభాగాలు',
  'Most attempted': 'ఎక్కువగా రాసిన టెస్టులు',
  'Trending this week': 'ఈ వారం ట్రెండింగ్',
  'New this month': 'ఈ నెల కొత్తవి',
  'How it works': 'ఇది ఎలా పనిచేస్తుంది',
  'Simple pricing': 'సరళమైన ధరలు',
  'All categories': 'అన్ని విభాగాలు',
  'See all tests': 'అన్ని టెస్టులు చూడండి',
  'General quiz': 'జనరల్ క్విజ్',
  'Quiz': 'క్విజ్',
  'Tap the ball to start': 'ప్రారంభించడానికి బంతిని నొక్కండి',
  'A question every few seconds from all ten subjects. The answer appears after 10 seconds, and 3 seconds later the next question slides in.':
    'పది విషయాల నుండి కొన్ని సెకన్లకు ఒక ప్రశ్న. 10 సెకన్ల తర్వాత జవాబు కనిపిస్తుంది, ఆపై 3 సెకన్లకు తదుపరి ప్రశ్న వస్తుంది.',
  'Tap an option to guess before time runs out': 'సమయం ముగిసేలోపు ఒక ఆప్షన్‌ను ఎంచుకోండి',
  'Sign up': 'సైన్ అప్',
  'Click to see the quiz': 'క్విజ్ చూడటానికి క్లిక్ చేయండి',
  'A new question every 13 seconds. No sign-in needed.': 'ప్రతి 13 సెకన్లకు ఒక కొత్త ప్రశ్న. సైన్ ఇన్ అవసరం లేదు.',
  'Think of your answer: it appears in 10 seconds, in big letters': 'మీ జవాబు ఆలోచించండి: 10 సెకన్లలో పెద్ద అక్షరాలలో కనిపిస్తుంది',
  'Answer': 'జవాబు',
  'Pause, go back or skip whenever you like': 'ఎప్పుడైనా ఆపండి, వెనక్కి వెళ్ళండి లేదా దాటవేయండి',
  'Pick a subject to stay on one topic': 'ఒకే అంశంపై ఉండటానికి ఒక విషయాన్ని ఎంచుకోండి',
  // Test cards and exam
  'Start test': 'టెస్ట్ ప్రారంభించండి',
  'Retake': 'మళ్లీ రాయండి',
  'questions': 'ప్రశ్నలు',
  'min': 'ని.',
  'Free': 'ఉచితం',
  'Not attempted yet': 'ఇంకా రాయలేదు',
  'Next': 'తర్వాత',
  'Previous': 'వెనుకకు',
  'Submit test': 'టెస్ట్ సమర్పించండి',
  'Mark for review': 'సమీక్షకు గుర్తించండి',
  'Marked for review': 'సమీక్షకు గుర్తించారు',
  'Clear answer': 'జవాబు తొలగించండి',
  'Report': 'సమస్య తెలపండి',
  // Footer
  'Practice': 'సాధన',
  'Exams': 'పరీక్షలు',
  'Follow us': 'మమ్మల్ని అనుసరించండి',
  'Timed practice tests in English and Telugu for students and exam aspirants across India.': 'భారతదేశమంతటా విద్యార్థులు, పరీక్షార్థుల కోసం ఇంగ్లీష్ మరియు తెలుగులో సమయ పరిమితితో సాధన టెస్టులు.',
  // Student
  'Leaderboard': 'లీడర్‌బోర్డ్',
  'Your rank': 'మీ ర్యాంక్',
  'Wrong answers': 'తప్పు జవాబులు',
  'Bookmarked': 'బుక్‌మార్క్ చేసినవి',
  'Day streak': 'వరుస రోజులు',
};

/** Returns a translate function for the current menu language. */
export function useT() {
  const { uiLang } = usePrefs();
  return (text: string) => (uiLang === 'te' ? te[text] ?? text : text);
}
