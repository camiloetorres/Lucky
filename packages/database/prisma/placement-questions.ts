// =============================================================================
// Banco de preguntas del test adaptativo (IRT / modelo de Rasch)
//
// `difficulty` es el parámetro b de Rasch, de -2.5 (muy fácil) a +2.5 (muy
// difícil). El motor elige la pregunta cuya dificultad más se acerque a la
// habilidad estimada del usuario, así que hace falta densidad en TODA la
// escala: si hay un hueco, el test no puede afinar ahí.
//
// Composición objetivo (ROBIN-CONTEXT): 40% gramática, 30% vocabulario,
// 30% listening.
//
// Las preguntas se centran en lo que de verdad falla un hispanohablante:
// falsos amigos, sujeto omitido, have/be para la edad, la "e" fantasma,
// orden adjetivo-sustantivo, do/does/did y las preposiciones. Ese sesgo es
// deliberado: es lo que hace que el test mida mejor que uno genérico.
//
// El listening no lleva grabación: `audioText` es lo que se locuta con la voz
// del navegador. Grabar 45 clips son semanas; esto funciona hoy y mide igual
// la comprensión.
// =============================================================================

import { CefrLevel, SkillType, type Prisma } from '@prisma/client';

type Q = Prisma.PlacementQuestionCreateInput;

/** Atajo para no repetir la forma en 150 preguntas. */
function q(
  slug: string,
  skill: SkillType,
  difficulty: number,
  cefrHint: CefrLevel,
  prompt: string,
  options: string[],
  correct: number,
  explanationEs: string,
  audioText?: string,
): Q {
  const ids = ['a', 'b', 'c', 'd'];
  return {
    slug,
    skill,
    difficulty,
    cefrHint,
    prompt,
    options: options.map((text, i) => ({ id: ids[i], text })),
    correctOption: ids[correct]!,
    explanationEs,
    ...(audioText ? { audioText } : {}),
  };
}

const G = SkillType.GRAMMAR;
const V = SkillType.VOCABULARY;
const L = SkillType.LISTENING;
const { A1, A2, B1, B2, C1 } = CefrLevel;

// -----------------------------------------------------------------------------
// GRAMÁTICA (~60)
// -----------------------------------------------------------------------------

const GRAMMAR: Q[] = [
  // ---------- A1: -2.5 a -1.5 ----------
  q('gram-a1-01', G, -2.2, A1, 'She ___ a doctor.', ['am', 'is', 'are', 'be'], 1,
    'Con "she" (tercera persona singular) el verbo to be es "is".'),
  q('gram-a1-02', G, -2.4, A1, 'I ___ from Colombia.', ['is', 'are', 'am', 'be'], 2,
    'Con "I" el verbo to be siempre es "am".'),
  q('gram-a1-03', G, -2.3, A1, 'They ___ my friends.', ['is', 'am', 'are', 'be'], 2,
    'Con "they" (plural) el verbo to be es "are".'),
  q('gram-a1-04', G, -2.0, A1, '___ raining today.', ['Is', "It's", 'Are', 'Have'], 1,
    'El inglés NO puede omitir el sujeto. En español dices "está lloviendo"; en inglés hace falta "it".'),
  q('gram-a1-05', G, -1.9, A1, 'I ___ 25 years old.', ['have', 'am', 'is', 'do'], 1,
    'La edad se dice con to be, no con have. "I have 25 years" es calco del español.'),
  q('gram-a1-06', G, -1.6, A1, 'There ___ three books on the table.', ['is', 'are', 'have', 'has'], 1,
    '"Books" es plural, así que se usa "there are".'),
  q('gram-a1-07', G, -1.8, A1, 'This is ___ book.', ['a', 'an', 'the a', 'one'], 0,
    'Ante consonante se usa "a". "An" va ante sonido vocálico.'),
  q('gram-a1-08', G, -1.7, A1, 'I have ___ apple.', ['a', 'an', 'the a', 'some a'], 1,
    '"Apple" empieza por sonido vocálico, así que lleva "an".'),
  q('gram-a1-09', G, -2.1, A1, 'He ___ coffee every morning.', ['drink', 'drinks', 'drinking', 'is drink'], 1,
    'En presente simple, con he/she/it el verbo lleva -s.'),
  q('gram-a1-10', G, -1.5, A1, '___ you speak English?', ['Are', 'Is', 'Do', 'Have'], 2,
    'Para preguntas en presente simple se usa el auxiliar "do".'),
  q('gram-a1-11', G, -1.6, A1, 'My sister ___ like fish.', ["doesn't", "don't", "isn't", "aren't"], 0,
    'Con he/she/it el negativo en presente simple es "doesn\'t".'),
  q('gram-a1-12', G, -2.0, A1, 'These are ___.', ['my books', 'books my', 'the my books', 'books mine'], 0,
    'El posesivo va antes del sustantivo, al revés que en español.'),

  // ---------- A2: -1.5 a -0.5 ----------
  q('gram-a2-01', G, -1.3, A2, 'Yesterday I ___ to the cinema.', ['go', 'goes', 'went', 'going'], 2,
    '"Yesterday" pide pasado simple: go → went (irregular).'),
  q('gram-a2-02', G, -1.1, A2, 'She ___ her keys last night.', ['lose', 'losed', 'lost', 'has lose'], 2,
    'Pasado simple de "lose" es "lost", irregular.'),
  q('gram-a2-03', G, -1.4, A2, 'We ___ TV when you called.', ['watch', 'watched', 'were watching', 'are watching'], 2,
    'Una acción en curso interrumpida por otra pide pasado continuo.'),
  q('gram-a2-04', G, -0.9, A2, '___ you go to the party last Friday?', ['Do', 'Did', 'Are', 'Were'], 1,
    'Para preguntas en pasado simple el auxiliar es "did", y el verbo va en infinitivo.'),
  q('gram-a2-05', G, -1.2, A2, 'This house is ___ than that one.', ['big', 'bigger', 'more big', 'the biggest'], 1,
    'Los adjetivos cortos forman el comparativo con -er, no con "more".'),
  q('gram-a2-06', G, -0.8, A2, 'It is the ___ film I have ever seen.', ['good', 'better', 'best', 'more good'], 2,
    'Superlativo irregular: good → better → best.'),
  q('gram-a2-07', G, -1.0, A2, 'I live ___ Bogotá.', ['at', 'on', 'in', 'to'], 2,
    'Con ciudades y países se usa "in".'),
  q('gram-a2-08', G, -0.7, A2, 'The meeting is ___ Monday.', ['in', 'at', 'on', 'to'], 2,
    'Con días de la semana se usa "on".'),
  q('gram-a2-09', G, -0.9, A2, 'She works ___ a nurse.', ['like', 'as', 'how', 'of'], 1,
    '"As" es para roles y funciones. "Like" es para comparar. En español las dos son "como".'),
  q('gram-a2-10', G, -1.1, A2, 'There ___ any milk in the fridge.', ["isn't", "aren't", "haven't", "doesn't"], 0,
    '"Milk" es incontable, así que va en singular.'),
  q('gram-a2-11', G, -0.6, A2, 'How ___ money do you need?', ['many', 'much', 'lot', 'some'], 1,
    'Con incontables se usa "much"; con contables, "many".'),
  q('gram-a2-12', G, -1.2, A2, 'I want ___ English every day.', ['practise', 'to practise', 'practising', 'practises'], 1,
    'Tras "want" va el infinitivo con "to".'),
  q('gram-a2-13', G, -0.8, A2, 'He is ___ tall ___ his brother.', ['so / that', 'as / as', 'more / than', 'too / to'], 1,
    'La igualdad se expresa con "as ... as".'),
  q('gram-a2-14', G, -0.5, A2, 'They have a ___.', ['house big', 'big house', 'house of big', 'bigger house of'], 1,
    'En inglés el adjetivo va ANTES del sustantivo, al revés que en español.'),

  // ---------- B1: -0.5 a 0.7 ----------
  q('gram-b1-01', G, -0.3, B1, 'I ___ in this company since 2019.', ['work', 'worked', 'have worked', 'am working'], 2,
    '"Since" con algo que sigue pasando pide present perfect.'),
  q('gram-b1-02', G, 0.1, B1, 'She ___ already finished the report.', ['have', 'has', 'is', 'was'], 1,
    'Present perfect con he/she/it usa "has".'),
  q('gram-b1-03', G, -0.1, B1, 'If it rains tomorrow, we ___ at home.', ['stay', 'will stay', 'stayed', 'would stay'], 1,
    'Primer condicional: if + presente, will + infinitivo.'),
  q('gram-b1-04', G, 0.3, B1, 'I wish I ___ more time.', ['have', 'had', 'will have', 'am having'], 1,
    'Tras "I wish" se usa pasado para hablar del presente irreal.'),
  q('gram-b1-05', G, 0.0, B1, 'The report ___ by the team last week.', ['wrote', 'was written', 'has written', 'is writing'], 1,
    'Voz pasiva en pasado: was/were + participio.'),
  q('gram-b1-06', G, 0.4, B1, 'He told me ___ late.', ['not be', 'to not be', 'not to be', "don't be"], 2,
    'En estilo indirecto el infinitivo negativo es "not to + verbo".'),
  q('gram-b1-07', G, -0.2, B1, 'I am used ___ early.', ['to get up', 'to getting up', 'get up', 'to got up'], 1,
    '"Be used to" va seguido de gerundio, no de infinitivo.'),
  q('gram-b1-08', G, 0.5, B1, 'She suggested ___ a break.', ['to take', 'taking', 'take', 'that take'], 1,
    '"Suggest" va con gerundio, nunca con infinitivo.'),
  q('gram-b1-09', G, 0.2, B1, 'This is the man ___ helped me.', ['which', 'who', 'whose', 'what'], 1,
    'Para personas el relativo es "who".'),
  q('gram-b1-10', G, 0.6, B1, "I haven't seen him ___ three months.", ['since', 'for', 'ago', 'during'], 1,
    '"For" con duración; "since" con punto de partida.'),
  q('gram-b1-11', G, 0.1, B1, 'You ___ smoke here. It is forbidden.', ["don't have to", "mustn't", "shouldn't have", 'could not'], 1,
    '"Mustn\'t" es prohibición. "Don\'t have to" es que no es necesario: no son lo mismo.'),
  q('gram-b1-12', G, 0.4, B1, 'He said he ___ tired.', ['is', 'was', 'has been', 'will be'], 1,
    'En estilo indirecto el presente pasa a pasado.'),
  q('gram-b1-13', G, -0.4, B1, 'Neither of them ___ the answer.', ['know', 'knows', 'are knowing', 'have know'], 1,
    '"Neither of" lleva verbo en singular.'),
  q('gram-b1-14', G, 0.5, B1, 'I would rather ___ at home tonight.', ['to stay', 'staying', 'stay', 'stayed'], 2,
    '"Would rather" va con infinitivo sin "to".'),

  // ---------- B2: 0.7 a 1.8 ----------
  q('gram-b2-01', G, 0.9, B2, 'If I ___ known, I would have called you.', ['have', 'had', 'would have', 'did'], 1,
    'Tercer condicional: if + past perfect, would have + participio.'),
  q('gram-b2-02', G, 1.2, B2, 'By next June, I ___ here for five years.', ['will work', 'will be working', 'will have worked', 'have worked'], 2,
    'Future perfect: algo completado antes de un momento futuro.'),
  q('gram-b2-03', G, 1.0, B2, 'She is said ___ the best candidate.', ['being', 'to be', 'that is', 'she is'], 1,
    'Pasiva impersonal: "is said to be".'),
  q('gram-b2-04', G, 1.4, B2, 'Hardly ___ when the meeting started.', ['I had arrived', 'had I arrived', 'I arrived', 'did I arrive'], 1,
    'Tras adverbios negativos al principio, el orden se invierte.'),
  q('gram-b2-05', G, 0.8, B2, 'I had my car ___ yesterday.', ['repair', 'repaired', 'to repair', 'repairing'], 1,
    'Causativo "have something done": alguien lo hizo por ti.'),
  q('gram-b2-06', G, 1.6, B2, 'Not only ___ late, but he also forgot the documents.', ['he was', 'was he', 'he is', 'has he'], 1,
    '"Not only" al principio fuerza la inversión del sujeto y el auxiliar.'),
  q('gram-b2-07', G, 1.1, B2, 'The project, ___ took two years, was a success.', ['that', 'which', 'what', 'who'], 1,
    'En oraciones explicativas entre comas se usa "which", nunca "that".'),
  q('gram-b2-08', G, 1.3, B2, "It's high time we ___ a decision.", ['make', 'made', 'will make', 'have made'], 1,
    '"It\'s high time" va con pasado aunque hable del presente.'),
  q('gram-b2-09', G, 0.9, B2, 'He denied ___ the money.', ['to take', 'taking', 'take', 'to have take'], 1,
    '"Deny" va siempre con gerundio.'),
  q('gram-b2-10', G, 1.5, B2, 'Were it not for your help, I ___ failed.', ['will have', 'would have', 'had', 'have'], 1,
    'Condicional formal sin "if": "were it not for" equivale a "if it weren\'t for".'),
  q('gram-b2-11', G, 1.7, B2, 'The more you practise, ___ you become.', ['the better', 'better', 'the best', 'more better'], 0,
    'Estructura comparativa doble: "the more..., the better...".'),
  q('gram-b2-12', G, 1.0, B2, 'I regret ___ you that your application was rejected.', ['to inform', 'informing', 'inform', 'informed'], 0,
    '"Regret to inform" es dar una mala noticia ahora; "regret informing" es arrepentirse de haberlo hecho.'),

  // ---------- C1: 1.8 a 2.5 ----------
  q('gram-c1-01', G, 2.3, C1, 'Rarely ___ such a well-argued proposal.', ['I have seen', 'have I seen', 'I saw', 'did I saw'], 1,
    'Inversión obligatoria tras adverbio negativo en posición inicial.'),
  q('gram-c1-02', G, 1.9, C1, 'He insisted that she ___ present at the meeting.', ['is', 'was', 'be', 'will be'], 2,
    'Subjuntivo tras "insist that": el verbo va en infinitivo sin conjugar.'),
  q('gram-c1-03', G, 2.1, C1, 'Little ___ that the decision would change everything.', ['he knew', 'did he know', 'he did know', 'knew he'], 1,
    '"Little" en posición inicial exige inversión con el auxiliar.'),
  q('gram-c1-04', G, 2.0, C1, '___ having little experience, she got the job.', ['Despite', 'Although', 'However', 'In spite'], 0,
    '"Despite" va con gerundio; "although" necesita sujeto y verbo.'),
  q('gram-c1-05', G, 2.4, C1, 'Such ___ the demand that they doubled production.', ['was', 'it was', 'had been', 'is'], 0,
    'Estructura enfática "such was the X that...", con inversión.'),
  q('gram-c1-06', G, 1.8, C1, 'She would sooner resign ___ compromise her principles.', ['to', 'than', 'that', 'rather'], 1,
    '"Would sooner ... than" expresa preferencia entre dos opciones.'),
  q('gram-c1-07', G, 2.2, C1, 'Provided that the terms ___ acceptable, we will sign.', ['will be', 'are', 'would be', 'have been'], 1,
    'Tras "provided that" se usa presente para hablar del futuro.'),
  q('gram-c1-08', G, 2.0, C1, 'The findings, ___ published last year, remain controversial.', ['that were', 'which were', 'what were', 'who were'], 1,
    'Explicativa entre comas: solo "which" es válido.'),
];

// -----------------------------------------------------------------------------
// VOCABULARIO (~45). Muy cargado de falsos amigos: es el error nº1.
// -----------------------------------------------------------------------------

const VOCABULARY: Q[] = [
  // ---------- A1 ----------
  q('voc-a1-01', V, -2.3, A1, 'The opposite of "big" is ___.', ['tall', 'small', 'long', 'wide'], 1,
    '"Small" es lo contrario de "big".'),
  q('voc-a1-02', V, -2.1, A1, 'You sleep in a ___.', ['kitchen', 'bathroom', 'bedroom', 'garden'], 2,
    '"Bedroom" es el dormitorio.'),
  q('voc-a1-03', V, -2.4, A1, 'Monday, Tuesday, ___.', ['Wednesday', 'Weekend', 'Winter', 'Morning'], 0,
    'El orden de los días: Monday, Tuesday, Wednesday.'),
  q('voc-a1-04', V, -1.9, A1, 'I am ___. I want to eat something.', ['thirsty', 'hungry', 'tired', 'angry'], 1,
    '"Hungry" es hambre; "thirsty" es sed.'),
  q('voc-a1-05', V, -1.7, A1, 'My mother\'s brother is my ___.', ['cousin', 'nephew', 'uncle', 'brother-in-law'], 2,
    '"Uncle" es tío. "Cousin" es primo.'),
  q('voc-a1-06', V, -2.0, A1, 'You wear shoes on your ___.', ['hands', 'feet', 'head', 'ears'], 1,
    '"Feet" son los pies.'),

  // ---------- A2 ----------
  q('voc-a2-01', V, -1.3, A2, '"Actually, I disagree." — What does "actually" mean here?', ['Currently', 'In fact', 'Right now', 'Actively'], 1,
    'FALSO AMIGO: "actually" es "en realidad", NO "actualmente". Actualmente es "currently".'),
  q('voc-a2-02', V, -1.0, A2, 'I need to ___ a meeting for Friday.', ['assist', 'attend', 'schedule', 'realize'], 2,
    '"Schedule" es agendar. Ojo: "assist" es ayudar, no asistir.'),
  q('voc-a2-03', V, -1.2, A2, 'She was very ___ when she forgot his name.', ['pregnant', 'embarrassed', 'embarrassing', 'ashamed of'], 1,
    'FALSO AMIGO: "embarrassed" es avergonzado. "Embarazada" se dice "pregnant".'),
  q('voc-a2-04', V, -0.8, A2, 'Please use the emergency ___.', ['success', 'exit', 'output', 'issue'], 1,
    'FALSO AMIGO: "exit" es salida. "Éxito" se dice "success".'),
  q('voc-a2-05', V, -1.1, A2, 'I borrowed this book from the ___.', ['bookshop', 'library', 'librarian', 'store'], 1,
    'FALSO AMIGO: "library" es biblioteca. "Librería" se dice "bookshop".'),
  q('voc-a2-06', V, -0.6, A2, 'Can you ___ me with these boxes?', ['assist', 'attend', 'realize', 'support'], 0,
    'FALSO AMIGO: "assist" es ayudar. "Asistir a un evento" es "attend".'),
  q('voc-a2-07', V, -1.4, A2, 'The train ___ at 8:15.', ['leaves', 'lefts', 'is leave', 'leaving'], 0,
    'Horarios fijos van en presente simple: "the train leaves".'),
  q('voc-a2-08', V, -0.9, A2, 'I have to ___ a decision.', ['do', 'make', 'take', 'get'], 1,
    '"Make a decision", no "take". El español "tomar una decisión" despista.'),
  q('voc-a2-09', V, -0.7, A2, 'Could you ___ me the truth?', ['say', 'tell', 'speak', 'talk'], 1,
    '"Tell" lleva complemento de persona; "say" no. "Tell me", "say something".'),
  q('voc-a2-10', V, -1.0, A2, 'The floor is covered with a red ___.', ['folder', 'carpet', 'file', 'cover'], 1,
    'FALSO AMIGO: "carpet" es alfombra. "Carpeta" se dice "folder".'),

  // ---------- B1 ----------
  q('voc-b1-01', V, 0.0, B1, "I didn't ___ how late it was.", ['realize', 'realise to', 'perform', 'accomplish'], 0,
    'FALSO AMIGO: "realize" es darse cuenta. "Realizar" se dice "carry out" o "perform".'),
  q('voc-b1-02', V, 0.3, B1, 'That is a very ___ decision, given the risks.', ['sensible', 'sensitive', 'sensational', 'senseless'], 0,
    'FALSO AMIGO: "sensible" es sensato. "Sensible" en español se dice "sensitive".'),
  q('voc-b1-03', V, 0.2, B1, "I can't ___ this noise any longer.", ['support', 'stand', 'hold', 'sustain'], 1,
    'FALSO AMIGO: "support" es apoyar. "Soportar/aguantar" es "stand" o "bear".'),
  q('voc-b1-04', V, -0.2, B1, 'She ___ me a favour last week.', ['made', 'did', 'took', 'gave'], 1,
    '"Do a favour", no "make". Do para tareas, make para crear.'),
  q('voc-b1-05', V, 0.5, B1, 'The company decided to ___ the launch until March.', ['delay', 'retard', 'postpone', 'both A and C'], 3,
    '"Delay" y "postpone" valen. "Retard" no se usa así y es ofensivo.'),
  q('voc-b1-06', V, 0.4, B1, 'He is ___ of finishing on time.', ['able', 'capable', 'possible', 'available'], 1,
    '"Capable of + gerundio". "Able" va con "to + infinitivo".'),
  q('voc-b1-07', V, 0.1, B1, 'Let me ___ up with you next week.', ['follow', 'catch', 'take', 'look'], 0,
    '"Follow up" es dar seguimiento, muy usado en el trabajo.'),
  q('voc-b1-08', V, 0.6, B1, 'The prices have gone ___ significantly.', ['up', 'high', 'raised', 'increase'], 0,
    '"Go up" es subir. "Raise" necesita objeto directo.'),
  q('voc-b1-09', V, -0.3, B1, 'My ___ are coming to visit next month.', ['parents', 'relatives', 'both A and B', 'fathers'], 2,
    'FALSO AMIGO: "parents" son solo los padres. "Parientes" en general es "relatives".'),
  q('voc-b1-10', V, 0.5, B1, "I'm looking forward to ___ from you.", ['hear', 'hearing', 'listen', 'listening'], 1,
    '"Look forward to" va con gerundio. Y es "hear from", no "listen".'),

  // ---------- B2 ----------
  q('voc-b2-01', V, 1.0, B2, 'The evidence was ___ to convict him.', ['enough compelling', 'compelling enough', 'enough compellingly', 'compelling as enough'], 1,
    '"Enough" va DESPUÉS del adjetivo: "good enough", "compelling enough".'),
  q('voc-b2-02', V, 1.3, B2, 'Her argument was ___ — it had no logical basis.', ['sound', 'flawed', 'thorough', 'compelling'], 1,
    '"Flawed" es defectuoso. "Sound" en este contexto es sólido.'),
  q('voc-b2-03', V, 0.9, B2, 'We need to ___ the impact of these changes.', ['assess', 'assist', 'assume', 'assert'], 0,
    '"Assess" es evaluar. Ojo con la familia assist/assume/assert.'),
  q('voc-b2-04', V, 1.5, B2, 'The results were ___ with our predictions.', ['according', 'consistent', 'coherent', 'correspondent'], 1,
    '"Consistent with" es lo natural para "coincide con".'),
  q('voc-b2-05', V, 1.1, B2, 'He gave a ___ account of the events.', ['detailed', 'detallated', 'detail', 'detailing'], 0,
    '"Detailed account" es un relato detallado. "Account" aquí no es cuenta bancaria.'),
  q('voc-b2-06', V, 1.6, B2, 'The policy was met with ___ opposition.', ['fierce', 'furious', 'ferocious', 'fiery'], 0,
    '"Fierce opposition" es la colocación habitual.'),
  q('voc-b2-07', V, 1.2, B2, 'She managed to ___ the deadline despite the delays.', ['accomplish', 'meet', 'reach to', 'fulfil to'], 1,
    '"Meet a deadline" es cumplir un plazo. Es una colocación fija.'),
  q('voc-b2-08', V, 1.4, B2, 'His explanation was rather ___; nobody understood.', ['obscure', 'dark', 'obscured', 'unclear to'], 0,
    '"Obscure" es confuso o poco claro, no oscuro de luz.'),

  // ---------- C1 ----------
  q('voc-c1-01', V, 2.0, C1, 'The report ___ serious concerns about safety.', ['raises', 'rises', 'arises', 'arouses'], 0,
    '"Raise concerns" lleva objeto. "Rise" es intransitivo.'),
  q('voc-c1-02', V, 2.2, C1, 'His remarks were widely seen as ___.', ['disingenuous', 'ingenious', 'ingenuous', 'genuine'], 0,
    '"Disingenuous" es falsamente sincero. "Ingenuous" es ingenuo; "ingenious", ingenioso.'),
  q('voc-c1-03', V, 1.9, C1, 'The two accounts of the incident are at ___.', ['odds', 'ends', 'stake', 'large'], 0,
    '"At odds" significa en desacuerdo o contradictorios.'),
  q('voc-c1-04', V, 2.4, C1, 'She was ___ to admit she had been wrong.', ['loath', 'loathe', 'loathed', 'loathing'], 0,
    '"Loath to" es reacio a. "Loathe" con e es el verbo detestar.'),
  q('voc-c1-05', V, 2.1, C1, 'The proposal was shelved ___ further review.', ['pending', 'depending', 'pendant', 'suspending'], 0,
    '"Pending" es a la espera de.'),
  q('voc-c1-06', V, 2.3, C1, 'The evidence is, at best, ___.', ['tenuous', 'tenacious', 'tentative', 'tender'], 0,
    '"Tenuous" es débil o poco sólido, hablando de pruebas o argumentos.'),
];

// -----------------------------------------------------------------------------
// LISTENING (~45). `audioText` es lo que se locuta; el prompt es la pregunta.
// -----------------------------------------------------------------------------

const LISTENING: Q[] = [
  // ---------- A1 ----------
  q('listen-a1-01', L, -2.2, A1, '¿Qué acabas de escuchar?',
    ['Good morning', 'Good evening', 'Good night', 'Goodbye'], 0,
    'Se dijo "Good morning".', 'Good morning!'),
  q('listen-a1-02', L, -2.0, A1, '¿Cómo se llama?',
    ['Anna', 'Emma', 'Hannah', 'Amanda'], 1,
    'Dijo "My name is Emma".', 'Hello, my name is Emma.'),
  q('listen-a1-03', L, -1.8, A1, '¿Cuántos hermanos tiene?',
    ['One', 'Two', 'Three', 'Four'], 1,
    'Dijo "two brothers".', 'I have two brothers and one sister.'),
  q('listen-a1-04', L, -1.6, A1, '¿Qué número escuchaste?',
    ['13', '30', '3', '33'], 1,
    'THIRTY lleva el acento en la primera sílaba: THIR-ty. Thirteen lo lleva al final.',
    'The price is thirty dollars.'),
  q('listen-a1-05', L, -1.9, A1, '¿De qué color es el coche?',
    ['Red', 'Black', 'Blue', 'Green'], 2,
    'Dijo "a blue car".', 'My father has a blue car.'),
  q('listen-a1-06', L, -1.5, A1, '¿Qué día es la fiesta?',
    ['Tuesday', 'Thursday', 'Saturday', 'Sunday'], 1,
    'Dijo "on Thursday". Ojo con Tuesday y Thursday, que suenan parecido.',
    'The party is on Thursday.'),

  // ---------- A2 ----------
  q('listen-a2-01', L, -1.2, A2, '¿A qué hora sale el tren?',
    ['7:15', '7:50', '7:05', '7:45'], 1,
    'Dijo "seven fifty", o sea 7:50. FIFTY suena distinto de fifteen: el acento va delante.',
    'The train leaves at seven fifty from platform four.'),
  q('listen-a2-02', L, -1.0, A2, '¿Cómo se deletrea su apellido?',
    ['Smith', 'Smyth', 'Smithe', 'Smit'], 1,
    'Deletreó S-M-Y-T-H, con Y.',
    'My surname is Smyth. That is S, M, Y, T, H.'),
  q('listen-a2-03', L, -0.8, A2, '¿Qué va a hacer este fin de semana?',
    ['Work', 'Visit her parents', 'Travel abroad', 'Stay at home'], 1,
    'Dijo que va a visitar a sus padres.',
    "This weekend I'm going to visit my parents in the countryside."),
  q('listen-a2-04', L, -1.1, A2, '¿Cuánto cuesta?',
    ['15 pounds', '50 pounds', '55 pounds', '13 pounds'], 0,
    'Dijo "fifteen pounds": el acento cae al final, FIF-TEEN.',
    "It's fifteen pounds, please."),
  q('listen-a2-05', L, -0.6, A2, '¿Dónde está el banco?',
    ['Next to the school', 'Opposite the school', 'Behind the school', 'Inside the school'], 1,
    '"Opposite" es enfrente, no al lado.',
    'The bank is opposite the school, across the road.'),
  q('listen-a2-06', L, -0.9, A2, '¿Qué tiempo hará mañana?',
    ['Sunny', 'Rainy', 'Snowy', 'Windy'], 1,
    'Dijo que va a llover.',
    "Tomorrow it's going to rain all day, so take an umbrella."),
  q('listen-a2-07', L, -0.7, A2, '¿Cuál es el número de teléfono?',
    ['440 8213', '414 8213', '440 8230', '404 8213'], 0,
    'Dijo four four zero, eight two one three.',
    'You can call me on four four zero, eight two one three.'),

  // ---------- B1 ----------
  q('listen-b1-01', L, 0.0, B1, '¿Por qué llega tarde?',
    ['He missed the bus', 'His car broke down', 'He overslept', 'There was traffic'], 1,
    'Dijo que se le averió el coche.',
    "Sorry I'm late. My car broke down on the motorway and I had to wait for help."),
  q('listen-b1-02', L, 0.3, B1, '¿Qué recomienda el hablante?',
    ['Booking early', 'Travelling in summer', 'Going by car', 'Staying longer'], 0,
    'Recomienda reservar con antelación.',
    "If you want a good price, I'd strongly recommend booking well in advance."),
  q('listen-b1-03', L, -0.2, B1, '¿Cuál es el problema con la habitación?',
    ['It is too small', 'The heating does not work', 'It is noisy', 'There is no wifi'], 1,
    'Dijo que la calefacción no funciona.',
    "I'd like to report a problem. The heating in my room isn't working at all."),
  q('listen-b1-04', L, 0.5, B1, '¿Qué NÚMERO de habitación es?',
    ['214', '240', '244', '224'], 3,
    'Dijo two two four.',
    'Your room is number two two four, on the second floor.'),
  q('listen-b1-05', L, 0.2, B1, '¿Cuándo es la fecha límite?',
    ['15 March', '5 March', '15 May', '5 May'], 0,
    'Dijo "the fifteenth of March".',
    'Please remember the deadline is the fifteenth of March.'),
  q('listen-b1-06', L, 0.6, B1, '¿Qué opina del curso?',
    ['It was too easy', 'It was useful but too short', 'It was a waste of time', 'It was too expensive'], 1,
    'Dijo que fue útil pero demasiado corto.',
    'The course was genuinely useful, although I do think it was far too short.'),
  q('listen-b1-07', L, 0.4, B1, '¿Qué cambio menciona al final?',
    ['The meeting is cancelled', 'The meeting moved to Friday', 'The meeting is now online', 'The meeting starts earlier'], 1,
    'Se corrige a sí mismo: primero dice jueves y luego rectifica a viernes.',
    "The meeting is on Thursday — sorry, no, it's been moved to Friday."),

  // ---------- B2 ----------
  q('listen-b2-01', L, 0.9, B2, '¿Cuál es la actitud del hablante hacia la propuesta?',
    ['Enthusiastic', 'Skeptical', 'Indifferent', 'Confused'], 1,
    'Suena escéptico: reconoce lo bueno pero duda de los números.',
    "Well, the proposal certainly looks appealing on paper, but I'm not entirely convinced the numbers add up."),
  q('listen-b2-02', L, 1.2, B2, '¿Qué implica el hablante?',
    ['The plan will succeed', 'The plan needs more funding', 'The plan was already rejected', 'The plan is her idea'], 1,
    'No lo dice directamente, pero implica que sin más presupuesto no sale.',
    "I'm not saying the plan is bad. I'm saying that without a considerably bigger budget, we simply can't deliver it."),
  q('listen-b2-03', L, 1.0, B2, '¿Qué dato corrige el hablante?',
    ['The year', 'The percentage', 'The location', 'The name'], 1,
    'Se corrige del 40% al 14%.',
    'Sales rose by forty per cent — apologies, that should be fourteen per cent.'),
  q('listen-b2-04', L, 1.5, B2, '¿Cuál es la conclusión principal?',
    ['Remote work is more productive', 'Results depend on the type of job', 'Offices should close', 'Employees prefer offices'], 1,
    'La conclusión es que depende del tipo de trabajo, no una respuesta general.',
    'The research suggests there is no single answer: remote work boosts output for some roles and clearly harms it for others.'),
  q('listen-b2-05', L, 1.3, B2, '¿Qué tono usa el hablante?',
    ['Sincere praise', 'Mild sarcasm', 'Open anger', 'Genuine surprise'], 1,
    'Es sarcasmo suave: dice que fue brillante justo después de que saliera mal.',
    "Oh, brilliant. Another system update that breaks everything we fixed last week."),
  q('listen-b2-06', L, 1.7, B2, '¿Qué matiz añade "admittedly"?',
    ['Certeza total', 'Una concesión', 'Una negación', 'Una pregunta'], 1,
    '"Admittedly" concede un punto al otro lado antes de seguir con el propio argumento.',
    'Admittedly, the initial costs are high. That said, the savings over five years are substantial.'),

  // ---------- C1 ----------
  q('listen-c1-01', L, 2.0, C1, '¿Qué postura defiende realmente el hablante?',
    ['Apoya la regulación sin reservas', 'Se opone a la regulación', 'Apoya la regulación pero critica el calendario', 'No tiene una postura'], 2,
    'Está a favor de regular, pero le parece que los plazos son irreales.',
    'Let me be clear: nobody here disputes the need for regulation. What I question is whether an eighteen-month timeline is remotely realistic.'),
  q('listen-c1-02', L, 2.3, C1, '¿Qué significa "to hedge their bets" aquí?',
    ['Apostar fuerte', 'Cubrirse ante varios escenarios', 'Retirarse del mercado', 'Copiar a la competencia'], 1,
    '"Hedge your bets" es repartir el riesgo para no depender de un solo resultado.',
    "Rather than commit to one supplier, they've chosen to hedge their bets and split the contract three ways."),
  q('listen-c1-03', L, 1.9, C1, '¿Qué relación establece "notwithstanding"?',
    ['Causa', 'Concesión', 'Consecuencia', 'Condición'], 1,
    '"Notwithstanding" introduce una concesión: a pesar de eso.',
    'Notwithstanding the setbacks of the past quarter, the board remains confident in the strategy.'),
  q('listen-c1-04', L, 2.2, C1, '¿Qué implica el hablante sobre el informe?',
    ['Que es excelente', 'Que le falta rigor', 'Que es demasiado largo', 'Que llegó tarde'], 1,
    '"Leaves something to be desired" es una crítica cortés: no está a la altura.',
    'The presentation was polished, though the underlying methodology leaves rather a lot to be desired.'),
  q('listen-c1-05', L, 2.4, C1, '¿Qué expresa "I would be inclined to think"?',
    ['Certeza absoluta', 'Una opinión matizada', 'Desacuerdo total', 'Una orden'], 1,
    'Es una forma cauta y educada de dar una opinión sin imponerla.',
    "Given what we've seen so far, I would be inclined to think the effect is real, but I'd want more data before saying so publicly."),
];

export const PLACEMENT_QUESTIONS: Q[] = [...GRAMMAR, ...VOCABULARY, ...LISTENING];
