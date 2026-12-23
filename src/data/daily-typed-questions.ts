/**
 * Short-answer questions for Today's quiz. Students type the answer; any of the
 * accepted spellings counts. One appears in each day's quiz, in rotation.
 */
export interface ShortAnswerQuestion {
  id: string;
  categoryId: string;
  text: string;
  accepted: string[];
  display: string;
  explanation: string;
}

export const shortAnswerQuestions: ShortAnswerQuestion[] = [
  { id: 's01', categoryId: 'science', text: 'Which planet is known as the Red Planet?', accepted: ['mars'], display: 'Mars',
    explanation: 'Iron oxide (rust) on its surface gives Mars its reddish colour.' },
  { id: 's02', categoryId: 'geo', text: 'What is the capital of Australia?', accepted: ['canberra'], display: 'Canberra',
    explanation: 'Canberra was purpose-built as the capital as a compromise between Sydney and Melbourne.' },
  { id: 's03', categoryId: 'polity', text: 'Who is known as the principal architect of the Indian Constitution?', accepted: ['ambedkar', 'b r ambedkar', 'br ambedkar', 'bhimrao ambedkar', 'dr ambedkar', 'babasaheb ambedkar', 'dr b r ambedkar'], display: 'Dr B. R. Ambedkar',
    explanation: 'Dr Ambedkar chaired the Drafting Committee of the Constituent Assembly.' },
  { id: 's04', categoryId: 'science', text: 'Which gas do plants take in from the air for photosynthesis?', accepted: ['carbon dioxide', 'co2'], display: 'Carbon dioxide (CO₂)',
    explanation: 'Plants combine carbon dioxide and water using sunlight, and release oxygen.' },
  { id: 's05', categoryId: 'sports', text: 'How many players does each cricket team have on the field?', accepted: ['11', 'eleven'], display: '11',
    explanation: 'Each side fields eleven players; the batting side has two batters at the crease.' },
  { id: 's06', categoryId: 'geo', text: 'Which river is the longest in India?', accepted: ['ganga', 'ganges', 'the ganga', 'the ganges'], display: 'The Ganga',
    explanation: 'The Ganga flows about 2,525 km within India, from Gangotri to the Bay of Bengal.' },
  { id: 's07', categoryId: 'banking', text: 'What is the currency of Japan called?', accepted: ['yen', 'japanese yen'], display: 'Yen',
    explanation: 'The yen (¥) has been Japan’s currency since 1871.' },
  { id: 's08', categoryId: 'culture', text: 'Which Indian city is known as the Pink City?', accepted: ['jaipur'], display: 'Jaipur',
    explanation: 'Jaipur’s old city was painted pink in 1876 to welcome the Prince of Wales.' },
  { id: 's09', categoryId: 'culture', text: 'Who wrote India’s national anthem, “Jana Gana Mana”?', accepted: ['rabindranath tagore', 'tagore', 'ravindranath tagore'], display: 'Rabindranath Tagore',
    explanation: 'Tagore composed it in Bengali; it was adopted as the national anthem in 1950.' },
  { id: 's10', categoryId: 'science', text: 'What is the chemical symbol for sodium?', accepted: ['na'], display: 'Na',
    explanation: 'Na comes from the Latin name natrium.' },
  { id: 's11', categoryId: 'banking', text: 'What does the abbreviation RBI stand for?', accepted: ['reserve bank of india'], display: 'Reserve Bank of India',
    explanation: 'The RBI, India’s central bank, was set up in 1935.' },
  { id: 's12', categoryId: 'tech', text: 'In computing, what does the abbreviation “AI” stand for?', accepted: ['artificial intelligence'], display: 'Artificial intelligence',
    explanation: 'Artificial intelligence is the field of building systems that perform tasks needing human-like reasoning.' },
  { id: 's13', categoryId: 'history', text: 'Who was the first Prime Minister of independent India?', accepted: ['nehru', 'jawaharlal nehru', 'pandit nehru', 'pt nehru'], display: 'Jawaharlal Nehru',
    explanation: 'Nehru served from 1947 until his death in 1964.' },
  { id: 's14', categoryId: 'ca', text: 'Which Indian mission landed near the Moon’s south pole in August 2023?', accepted: ['chandrayaan 3', 'chandrayaan-3', 'chandrayaan3', 'chandrayaan'], display: 'Chandrayaan-3',
    explanation: 'Its Vikram lander touched down on 23 August 2023, now marked as National Space Day.' },
];
