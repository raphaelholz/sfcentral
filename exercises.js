// [id, nom, muscles principaux, muscles secondaires]
const P = 'Pectoraux', D = 'Dos', E = 'Épaules', TZ = 'Trapèzes', B = 'Biceps', T = 'Triceps', AV = 'Avant-bras', AB = 'Abdos', Q = 'Quadriceps', I = 'Ischios', F = 'Fessiers', M = 'Mollets';
export const EXERCISES = [
  ['dc', 'Développé couché barre', [P], [T, E]], ['dch', 'Développé couché haltères', [P], [T, E]],
  ['di', 'Développé incliné barre', [P], [E, T]], ['dih', 'Développé incliné haltères', [P], [E, T]],
  ['dm', 'Développé machine convergente', [P], [T, E]], ['pompes', 'Pompes', [P], [T, E]],
  ['dips', 'Dips', [P, T], [E]], ['ecp', 'Écarté à la poulie', [P], []], ['pec', 'Pec deck', [P], []], ['ech', 'Écarté couché haltères', [P], []],
  ['tract', 'Traction pronation', [D], [B]], ['tracs', 'Traction supination', [D, B], []], ['tv', 'Tirage vertical', [D], [B]], ['tvs', 'Tirage vertical prise serrée', [D], [B]],
  ['th', 'Tirage horizontal à la poulie', [D], [B, TZ]], ['rb', 'Rowing barre', [D], [B, TZ]], ['rh', 'Rowing haltère', [D], [B]], ['rm', 'Rowing machine', [D], [B, TZ]], ['rt', 'Rowing T-bar', [D], [B, TZ]],
  ['po', 'Pull-over à la poulie', [D], []], ['sdt', 'Soulevé de terre', [D, F, I], [Q, TZ, AV]], ['lomb', 'Extension lombaire', [D], [F, I]],
  ['dmil', 'Développé militaire barre', [E], [T]], ['deh', 'Développé épaules haltères', [E], [T]], ['dem', 'Développé épaules machine', [E], [T]],
  ['el', 'Élévation latérale haltères', [E], []], ['elp', 'Élévation latérale à la poulie', [E], []], ['ef', 'Élévation frontale', [E], []], ['ois', 'Oiseau haltères', [E], [TZ]], ['pdr', 'Pec deck inversé', [E], [TZ]], ['fp', 'Face pull', [E], [TZ]],
  ['shr', 'Shrug', [TZ], [AV]], ['rmen', 'Rowing menton', [TZ, E], [B]],
  ['cb', 'Curl barre', [B], [AV]], ['ch', 'Curl haltères', [B], [AV]], ['ci', 'Curl incliné', [B], []], ['cm', 'Curl marteau', [B, AV], []], ['cp', 'Curl pupitre', [B], []], ['cpo', 'Curl à la poulie', [B], [AV]],
  ['ep', 'Extension triceps à la poulie', [T], []], ['eo', 'Extension triceps au-dessus de la tête', [T], []], ['bf', 'Barre au front', [T], []], ['dcs', 'Développé couché prise serrée', [T], [P, E]],
  ['cpo2', 'Curl poignets', [AV], []], ['fw', 'Marche du fermier', [AV, TZ], [AB]],
  ['sq', 'Squat barre', [Q, F], [I]], ['sqa', 'Squat avant', [Q], [F]], ['hs', 'Hack squat', [Q], [F]], ['pr', 'Presse à cuisses', [Q], [F]], ['le', 'Leg extension', [Q], []],
  ['fe', 'Fente marchée', [Q, F], [I]], ['sb', 'Squat bulgare', [Q, F], [I]], ['gob', 'Squat gobelet', [Q], [F]],
  ['sdr', 'Soulevé de terre roumain', [I, F], [D]], ['lca', 'Leg curl allongé', [I], []], ['lcs', 'Leg curl assis', [I], []], ['gm', 'Good morning', [I], [F, D]],
  ['ht', 'Hip thrust', [F], [I]], ['abd', 'Abduction de hanche', [F], []], ['kick', 'Kickback à la poulie', [F], []],
  ['md', 'Mollets debout', [M], []], ['ma', 'Mollets assis', [M], []], ['mp', 'Mollets à la presse', [M], []],
  ['cr', 'Crunch', [AB], []], ['crp', 'Crunch à la poulie', [AB], []], ['rj', 'Relevé de jambes', [AB], []], ['roue', 'Roue abdominale', [AB], []],
].map(([id, name, main, sec]) => ({ id, name, main, sec }));

export const STARTERS = [
  ['Push', [['dc', 4, '6-8'], ['dih', 3, '8-12'], ['deh', 3, '8-10'], ['el', 4, '12-15'], ['ep', 3, '10-12']]],
  ['Pull', [['tract', 4, '6-10'], ['rb', 3, '8-10'], ['th', 3, '10-12'], ['pdr', 3, '12-15'], ['ch', 3, '10-12']]],
  ['Legs', [['sq', 4, '6-8'], ['sdr', 3, '8-10'], ['le', 3, '12-15'], ['lca', 3, '10-12'], ['md', 4, '10-15']]],
];
