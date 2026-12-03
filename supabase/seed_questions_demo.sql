-- ============================================================================
-- seed_questions_demo.sql
-- 40 demo questions: English, Mathematics, Physics, Chemistry (10 each).
--
-- Seed DATA, not a schema change, so it is not a numbered migration.
-- Safe to run twice: a question whose text already exists for that subject
-- is skipped. Everything is in one transaction: if any line fails,
-- nothing is inserted.
-- ============================================================================

begin;

-- A throwaway helper that only lives for this run (pg_temp = this session only).
-- One call = 1 question + 4 options + its answer key.
create function pg_temp.add_question(
  p_subject_slug text,
  p_topic        text,
  p_difficulty   public.difficulty,
  p_body         text,
  p_a text, p_b text, p_c text, p_d text,
  p_correct      char(1),
  p_explanation  text
)
returns void
language plpgsql
as $$
declare
  v_subject  uuid;
  v_question uuid;
  v_correct  uuid;
begin
  select id into v_subject from public.subjects where slug = p_subject_slug;
  if v_subject is null then
    raise exception 'No subject with slug "%". Run: select slug, name from public.subjects;', p_subject_slug;
  end if;

  -- Already seeded? Skip, so running the file again adds no duplicates.
  if exists (select 1 from public.questions where subject_id = v_subject and body = p_body) then
    return;
  end if;

  insert into public.questions (subject_id, topic, difficulty, body)
  values (v_subject, p_topic, p_difficulty, p_body)
  returning id into v_question;

  insert into public.question_options (question_id, label, content) values
    (v_question, 'A', p_a),
    (v_question, 'B', p_b),
    (v_question, 'C', p_c),
    (v_question, 'D', p_d);

  select id into v_correct
    from public.question_options
   where question_id = v_question and label = p_correct;

  insert into public.answer_keys (question_id, correct_option_id, explanation)
  values (v_question, v_correct, p_explanation);
end;
$$;

-- ── English ─────────────────────────────────────────────────────────────────

select pg_temp.add_question('english', 'Vocabulary', 'easy',
  'Choose the option nearest in meaning to the word in capitals: The manager''s decision was ARBITRARY.',
  'random and unreasoned', 'careful', 'final', 'popular', 'A',
  'Arbitrary means based on personal choice or chance rather than reason, so "random and unreasoned" is closest.');

select pg_temp.add_question('english', 'Vocabulary', 'medium',
  'Choose the option opposite in meaning to the word in capitals: The witness gave a LUCID account.',
  'confused', 'clear', 'brief', 'detailed', 'A',
  'Lucid means clear and easy to understand. Its opposite is confused.');

select pg_temp.add_question('english', 'Concord', 'medium',
  'Neither the teacher nor the students ___ present.',
  'was', 'were', 'is', 'has been', 'B',
  'With "neither ... nor", the verb agrees with the nearer subject. "Students" is plural, so "were".');

select pg_temp.add_question('english', 'Concord', 'easy',
  'Each of the boys ___ his own book.',
  'have', 'has', 'are having', 'were having', 'B',
  '"Each" is singular, so it takes the singular verb "has".');

select pg_temp.add_question('english', 'Spelling', 'easy',
  'Choose the correctly spelt word.',
  'accommodate', 'acommodate', 'accomodate', 'acomodate', 'A',
  'Accommodate has a double "c" and a double "m".');

select pg_temp.add_question('english', 'Prepositions', 'easy',
  'He is very good ___ mathematics.',
  'in', 'at', 'on', 'with', 'B',
  'The standard expression is "good at" a subject or skill.');

select pg_temp.add_question('english', 'Idioms', 'medium',
  'To "bury the hatchet" means to',
  'make peace', 'hide a weapon', 'start a fight', 'dig a grave', 'A',
  'To bury the hatchet is to end a quarrel and become friendly again.');

select pg_temp.add_question('english', 'Mood', 'hard',
  'If I ___ you, I would apologise.',
  'am', 'was', 'were', 'be', 'C',
  'Imaginary conditions use the subjunctive "were" for every subject: "If I were you".');

select pg_temp.add_question('english', 'Plurals', 'medium',
  'The plural of "criterion" is',
  'criterions', 'criteria', 'criterias', 'criterion', 'B',
  '"Criterion" comes from Greek; its plural is "criteria".');

select pg_temp.add_question('english', 'Prepositions', 'easy',
  'She has been living in Lafia ___ 2015.',
  'for', 'since', 'from', 'by', 'B',
  '"Since" goes with a point in time (2015); "for" goes with a length of time (ten years).');

-- ── Mathematics ─────────────────────────────────────────────────────────────

select pg_temp.add_question('mathematics', 'Indices', 'easy',
  'Evaluate 2³ × 2⁴.',
  '64', '128', '256', '4096', 'B',
  'Same base: add the powers. 2³ × 2⁴ = 2⁷ = 128.');

select pg_temp.add_question('mathematics', 'Linear equations', 'easy',
  'Solve for x: 3x − 7 = 11.',
  '4', '5', '6', '18', 'C',
  'Add 7 to both sides: 3x = 18. Divide by 3: x = 6.');

select pg_temp.add_question('mathematics', 'Logarithms', 'easy',
  'Evaluate log₁₀ 1000.',
  '2', '3', '10', '100', 'B',
  '10³ = 1000, so log₁₀ 1000 = 3.');

select pg_temp.add_question('mathematics', 'Number bases', 'medium',
  'Convert 1011₂ to base ten.',
  '9', '10', '11', '13', 'C',
  '1×2³ + 0×2² + 1×2¹ + 1×2⁰ = 8 + 0 + 2 + 1 = 11.');

select pg_temp.add_question('mathematics', 'Simple interest', 'medium',
  'Find the simple interest on ₦5,000 at 4% per annum for 3 years.',
  '₦200', '₦400', '₦600', '₦800', 'C',
  'I = PRT/100 = (5000 × 4 × 3) / 100 = 60000 / 100 = ₦600.');

select pg_temp.add_question('mathematics', 'Polygons', 'medium',
  'What is the sum of the interior angles of a hexagon?',
  '540°', '720°', '900°', '1080°', 'B',
  'Sum = (n − 2) × 180°. A hexagon has n = 6, so (6 − 2) × 180° = 4 × 180° = 720°.');

select pg_temp.add_question('mathematics', 'Quadratic equations', 'medium',
  'Find the roots of x² − 5x + 6 = 0.',
  '2 and 3', '−2 and −3', '1 and 6', '−1 and 6', 'A',
  'Factorise: (x − 2)(x − 3) = 0, so x = 2 or x = 3. Check: 2 + 3 = 5 and 2 × 3 = 6.');

select pg_temp.add_question('mathematics', 'Statistics', 'easy',
  'Find the mean of 4, 7, 9, 10 and 15.',
  '7', '9', '10', '11', 'B',
  'Sum = 4 + 7 + 9 + 10 + 15 = 45. Mean = 45 ÷ 5 = 9.');

select pg_temp.add_question('mathematics', 'Probability', 'easy',
  'A bag contains 3 red balls and 5 blue balls. One ball is picked at random. What is the probability that it is red?',
  '3/5', '3/8', '5/8', '1/3', 'B',
  'There are 3 + 5 = 8 balls and 3 are red, so P(red) = 3/8.');

select pg_temp.add_question('mathematics', 'Coordinate geometry', 'medium',
  'Find the gradient of the line joining (1, 2) and (3, 8).',
  '2', '3', '4', '6', 'B',
  'Gradient = (y₂ − y₁) / (x₂ − x₁) = (8 − 2) / (3 − 1) = 6 / 2 = 3.');

-- ── Physics ─────────────────────────────────────────────────────────────────

select pg_temp.add_question('physics', 'Units', 'easy',
  'What is the SI unit of force?',
  'joule', 'watt', 'newton', 'pascal', 'C',
  'Force is measured in newtons (N). Joule is energy, watt is power, pascal is pressure.');

select pg_temp.add_question('physics', 'Motion', 'easy',
  'A car covers 150 m in 10 s. What is its average speed?',
  '1.5 m/s', '15 m/s', '150 m/s', '1500 m/s', 'B',
  'Speed = distance ÷ time = 150 m ÷ 10 s = 15 m/s.');

select pg_temp.add_question('physics', 'Motion', 'medium',
  'A body starts from rest and reaches 20 m/s in 5 s. What is its acceleration?',
  '2 m/s²', '4 m/s²', '25 m/s²', '100 m/s²', 'B',
  'a = (v − u) / t = (20 − 0) / 5 = 4 m/s².');

select pg_temp.add_question('physics', 'Mass and weight', 'easy',
  'What is the weight of a 5 kg mass? (Take g = 10 m/s²)',
  '0.5 N', '5 N', '15 N', '50 N', 'D',
  'W = mg = 5 kg × 10 m/s² = 50 N.');

select pg_temp.add_question('physics', 'Current electricity', 'medium',
  'A 12 V battery is connected across a 4 Ω resistor. What current flows?',
  '0.33 A', '3 A', '8 A', '48 A', 'B',
  'Ohm''s law: I = V / R = 12 V ÷ 4 Ω = 3 A.');

select pg_temp.add_question('physics', 'Scalars and vectors', 'easy',
  'Which of these is a scalar quantity?',
  'velocity', 'displacement', 'mass', 'force', 'C',
  'A scalar has size only. Mass has no direction; velocity, displacement and force are vectors.');

select pg_temp.add_question('physics', 'Energy', 'medium',
  'Find the kinetic energy of a 2 kg body moving at 3 m/s.',
  '3 J', '6 J', '9 J', '18 J', 'C',
  'KE = ½mv² = ½ × 2 × 3² = 1 × 9 = 9 J.');

select pg_temp.add_question('physics', 'Waves', 'medium',
  'A wave has a frequency of 50 Hz. What is its period?',
  '0.02 s', '0.2 s', '2 s', '50 s', 'A',
  'T = 1 / f = 1 ÷ 50 = 0.02 s.');

select pg_temp.add_question('physics', 'Heat', 'easy',
  'Which mode of heat transfer does NOT need a material medium?',
  'conduction', 'convection', 'radiation', 'evaporation', 'C',
  'Radiation travels as electromagnetic waves, which is how heat reaches Earth from the Sun through space.');

select pg_temp.add_question('physics', 'Work and power', 'medium',
  'A machine does 600 J of work in 20 s. What is its power?',
  '12 W', '30 W', '580 W', '12000 W', 'B',
  'P = work ÷ time = 600 J ÷ 20 s = 30 W.');

-- ── Chemistry ───────────────────────────────────────────────────────────────

select pg_temp.add_question('chemistry', 'Atomic structure', 'easy',
  'What is the atomic number of oxygen?',
  '6', '7', '8', '16', 'C',
  'Oxygen has 8 protons, so its atomic number is 8. (16 is its mass number.)');

select pg_temp.add_question('chemistry', 'Acids and bases', 'easy',
  'What is the pH of a neutral solution at 25 °C?',
  '0', '1', '7', '14', 'C',
  'pH 7 is neutral. Below 7 is acidic, above 7 is alkaline.');

select pg_temp.add_question('chemistry', 'Formulae', 'easy',
  'What is the chemical formula of common salt?',
  'KCl', 'NaCl', 'Na₂CO₃', 'CaCl₂', 'B',
  'Common salt is sodium chloride, NaCl.');

select pg_temp.add_question('chemistry', 'Tests for gases', 'easy',
  'Which gas turns limewater milky?',
  'oxygen', 'hydrogen', 'carbon(IV) oxide', 'nitrogen', 'C',
  'CO₂ reacts with limewater (calcium hydroxide) to form insoluble calcium carbonate, which looks milky.');

select pg_temp.add_question('chemistry', 'Mole concept', 'medium',
  'How many moles are in 22 g of carbon(IV) oxide? (C = 12, O = 16)',
  '0.25 mol', '0.5 mol', '1 mol', '2 mol', 'B',
  'Molar mass of CO₂ = 12 + (2 × 16) = 44 g/mol. Moles = 22 ÷ 44 = 0.5 mol.');

select pg_temp.add_question('chemistry', 'Periodic table', 'easy',
  'Which of these is a noble gas?',
  'chlorine', 'argon', 'nitrogen', 'oxygen', 'B',
  'Argon is in Group 0 (the noble gases), with a full outer shell.');

select pg_temp.add_question('chemistry', 'Chemical bonding', 'medium',
  'What type of bond holds sodium chloride together?',
  'covalent', 'ionic', 'metallic', 'hydrogen', 'B',
  'Sodium gives an electron to chlorine, forming Na⁺ and Cl⁻ ions held by electrostatic attraction: an ionic bond.');

select pg_temp.add_question('chemistry', 'Separation techniques', 'easy',
  'Which method is best for separating the dyes in black ink?',
  'distillation', 'filtration', 'chromatography', 'evaporation', 'C',
  'Chromatography separates dyes because each one moves through the paper at a different rate.');

select pg_temp.add_question('chemistry', 'Redox', 'medium',
  'In terms of electrons, oxidation is',
  'gain of electrons', 'loss of electrons', 'sharing of electrons', 'gain of protons', 'B',
  'OIL RIG: Oxidation Is Loss (of electrons), Reduction Is Gain.');

select pg_temp.add_question('chemistry', 'Relative molecular mass', 'medium',
  'Calculate the relative molecular mass of H₂SO₄. (H = 1, S = 32, O = 16)',
  '49', '96', '98', '100', 'C',
  '(2 × 1) + 32 + (4 × 16) = 2 + 32 + 64 = 98.');

commit;

-- ── Check ───────────────────────────────────────────────────────────────────
-- Expect 10 for each of the four subjects (more if earlier seed questions exist).
select s.name, count(q.id) as questions, count(k.question_id) as with_answer_key
  from public.subjects s
  join public.questions q on q.subject_id = s.id
  left join public.answer_keys k on k.question_id = q.id
 group by s.name
 order by s.name;
