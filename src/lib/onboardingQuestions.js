/**
 * Questionário de qualificação do onboarding.
 *
 * Fica no código, e não no banco, de propósito: as respostas são gravadas
 * em colunas tipadas de user_onboarding_profiles, então cada pergunta
 * carrega a `column` que ela alimenta. Se o questionário vivesse numa
 * tabela editável pelo admin, Bastaria alguém reordenar uma etapa para o
 * vínculo com a coluna quebrar em silêncio.
 *
 * A página de relatório (/admin/onboarding) renderiza os textos e as barras
 * a partir daqui — é a mesma fonte que o gate usa para perguntar.
 *
 * Cada `value` precisa ser único dentro da pergunta: o relatório agrupa por
 * value, e valor repetido faz duas respostas diferentes aparecerem somadas
 * na mesma barra (foi o que acontecia na pesquisa "utilizacao").
 */

export const INTEREST_CATEGORIES = {
  STREAMING: ['streaming'],
  MUSIC: ['musica'],
  HEALTH: ['saude'],
  // Idiomas, finanças e cursos propriamente ditos (Duolingo, Busuu,
  // Nath Finanças, Descomplica, Brainly...).
  EDUCATION: ['cursos'],
  AI: ['ia', 'produtividade', 'ferramentas'],
  OTHER: ['leitura', 'games', 'seguranca'],
};

/* Nome legível de cada categoria de streaming_services. O relatório do
   onboarding usa para separar as plataformas dentro de cada pergunta — sem
   isso, o card de "filmes e séries" acaba mostrando junto o Spotify e o
   ChatGPT, porque o banco só guarda a categoria do serviço. */
export const CATEGORY_LABELS = {
  streaming: 'Filmes e séries',
  musica: 'Música',
  cursos: 'Educação e idiomas',
  ia: 'Inteligência artificial',
  produtividade: 'Produtividade',
  ferramentas: 'Ferramentas',
  leitura: 'Leitura',
  games: 'Games',
  saude: 'Saúde e bem-estar',
  seguranca: 'Segurança',
};

export const categoryLabel = (category) => CATEGORY_LABELS[category] || category || 'Outras';

/* Todas as categorias: a pergunta de serviços do fluxo aceita qualquer
   serviço do catálogo. */
const ALL_CATEGORIES = [
  ...INTEREST_CATEGORIES.STREAMING,
  ...INTEREST_CATEGORIES.MUSIC,
  ...INTEREST_CATEGORIES.HEALTH,
  ...INTEREST_CATEGORIES.EDUCATION,
  ...INTEREST_CATEGORIES.AI,
  ...INTEREST_CATEGORIES.OTHER,
];

/**
 * Fluxo do onboarding — versão enxuta (06/12/2026).
 *
 * Três passos, na ordem em que a pessoa decide:
 *
 *   1. group_intent  → entrar / criar / ambos
 *   2. services      → quais serviços interessam
 *   3. main_barrier  → maior dificuldade + comentário opcional
 *
 * Cada pergunta extra custa uma tela e derrubava o cadastro no meio. Avatar,
 * convidados e bifurcação saíram do fluxo: o avatar é pedido depois pelo
 * AvatarGate e os convidados podem ser adicionados dentro do grupo.
 *
 * O comentário do passo 3 é gravado em `expectations` (coluna que já existe)
 * via `commentField` — sem depender de a pessoa escolher "outro motivo".
 */
export const ONBOARDING_STEPS = [
  {
    id: 'group_intent',
    type: 'single',
    column: 'group_intent',
    title: 'Bem-vindo ao DividePass!',
    helper: 'Como você quer começar a economizar hoje?',
    options: [
      {
        value: 'entrar',
        label: 'Entrar em um grupo',
        description: 'Pague até 80% menos em assinaturas',
        icon: 'users',
        badge: 'Mais popular',
      },
      {
        value: 'criar',
        label: 'Criar meu grupo',
        description: 'Divida sua assinatura e receba',
        icon: 'crown',
      },
      {
        value: 'ambos',
        label: 'Quero fazer ambos',
        description: 'Entrar e criar grupos',
        icon: 'shuffle',
      },
    ],
  },

  {
    id: 'services',
    type: 'platforms',
    kind: 'interested',
    title: 'Quais serviços você tem interesse?',
    helper: 'Selecione um ou mais para mostrarmos os melhores grupos.',
    categories: ALL_CATEGORIES,
  },

  {
    id: 'main_barrier',
    type: 'single',
    column: 'main_barrier',
    commentField: 'expectations',
    commentPlaceholder: 'Algum comentário extra? (Opcional)',
    title: 'Qual sua maior dificuldade ao dividir?',
    helper: 'Vamos personalizar sua experiência para resolver isso.',
    // Mantidos do questionário antigo para dar campo ao "Outro motivo".
    customField: 'main_barrier_other',
    customOption: 'outro',
    options: [
      {
        value: 'sem_parceiros',
        label: 'Não tenho com quem dividir',
        description: 'Preciso de pessoas confiáveis para dividir assinaturas.',
      },
      {
        value: 'receio_senha',
        label: 'Receio de compartilhar senhas',
        description: 'Preocupação com segurança e privacidade dos acessos.',
      },
      {
        value: 'falta_confianca',
        label: 'Falta de confiança nos membros',
        description: 'Receio de que as pessoas não paguem ou saiam sem avisar.',
      },
      {
        value: 'cobrar_organizar',
        label: 'Dificuldade em cobrar e organizar',
        description: 'Falta de tempo para cobrar pagamentos e prazos.',
      },

      /* Respostas do fluxo antigo: continuam no relatório com o rótulo
         original, mas não são mais oferecidas. `hidden` filtra na tela. */
      { value: 'nao_conheco_pessoas', label: 'Não conheço pessoas para dividir', hidden: true },
      { value: 'esquecem_pagar', label: 'Pessoas esquecem de pagar', hidden: true },
      { value: 'alguem_sai', label: 'Alguém pode sair do grupo', hidden: true },
      { value: 'organizar_pagamentos', label: 'Dificuldade para organizar os pagamentos', hidden: true },
      { value: 'nunca_pensei', label: 'Nunca pensei nisso', hidden: true },
      { value: 'dificuldade_tudo', label: 'Tenho dificuldade com tudo isso', hidden: true },
      { value: 'outro', label: 'Outro motivo', hidden: true },
    ],
  },
];

/**
 * Sequência efetiva de passos. O fluxo atual é linear, mas a função continua
 * genérica: se um passo declarar `options[].next`, `nextWhen(answers)` ou
 * `thenNext`, o caminho desvia naquele ponto. `answers` usa o formato
 * { [id]: value } com value cru (string, array ou booleano), que é o que
 * `pickColumnValues` converte para gravar.
 */
export function buildOnboardingPath(answers) {
  const byId = Object.fromEntries(ONBOARDING_STEPS.map((s) => [s.id, s]));
  const path = [];
  const seen = new Set();
  let cursor = ONBOARDING_STEPS[0].id;

  while (cursor && byId[cursor] && !seen.has(cursor)) {
    seen.add(cursor);
    const step = byId[cursor];
    path.push(step);

    // 1. Bifurcação pela resposta escolhida.
    if (step.options?.some((o) => o.next)) {
      const chosen = step.options.find((o) => o.value === answers?.[step.id]);
      if (chosen?.next) {
        cursor = chosen.next;
        continue;
      }
      // Sem resposta ainda: segue a lista até a primeira pergunta de
      // plataforma, e o caminho se refaz quando a pessoa escolher.
      const next = ONBOARDING_STEPS[ONBOARDING_STEPS.indexOf(step) + 1];
      cursor = next?.id ?? null;
      continue;
    }

    // 2. Próximo passo que depende de outra resposta.
    if (step.nextWhen) {
      cursor = step.nextWhen(answers);
      continue;
    }

    // 3. Próximo passo fixo.
    if (step.thenNext) {
      cursor = step.thenNext;
      continue;
    }

    const next = ONBOARDING_STEPS[ONBOARDING_STEPS.indexOf(step) + 1];
    cursor = next?.id ?? null;
  }

  return path;
}

/**
 * Colunas tipadas alimentadas por um conjunto de respostas.
 * Só entra o que o passo realmente salva — os passos de plataforma vão
 * para user_onboarding_interests e ficam de fora daqui.
 */
export function pickColumnValues(answers) {
  const row = {};

  for (const step of ONBOARDING_STEPS) {
    // Precisa vir antes dos `continue` por tipo: a coluna complementar é de
    // um passo do tipo single (o "Outro motivo"), que sairia no primeiro if.
    if (step.customField && answers?.[step.id] === step.customOption) {
      const other = answers?.[step.customField];
      if (typeof other === 'string' && other.trim()) {
        row[step.customField] = other.trim();
      }
    }

    // Comentário livre do passo (o "Algum comentário extra?" do passo 3).
    if (step.commentField) {
      const comment = answers?.[step.commentField];
      if (typeof comment === 'string' && comment.trim()) {
        row[step.commentField] = comment.trim();
      }
    }

    if (!step.column) continue;
    const value = answers?.[step.id];

    if (step.type === 'yes_no') {
      if (typeof value === 'boolean') row[step.column] = value;
      continue;
    }

    if (step.type === 'multiple') {
      if (Array.isArray(value) && value.length) row[step.column] = value;
      continue;
    }

    if (step.type === 'single' || step.type === 'text') {
      if (typeof value === 'string' && value.trim()) row[step.column] = value.trim();
      continue;
    }
  }

  return row;
}

/**
 * Reconstroi o objeto `answers` a partir de uma linha de
 * user_onboarding_profiles — o inverso de pickColumnValues. Usado na
 * retomada do onboarding para preencher as etapas já respondidas.
 */
export function restoreAnswersFromProfile(row) {
  const answers = {};
  if (!row) return answers;

  for (const step of ONBOARDING_STEPS) {
    if (!step.column) continue;
    const value = row[step.column];
    if (value === null || value === undefined) continue;

    if (step.type === 'yes_no') {
      if (typeof value === 'boolean') answers[step.id] = value;
      continue;
    }
    if (step.type === 'multiple') {
      if (Array.isArray(value) && value.length) answers[step.id] = value;
      continue;
    }
    if (step.type === 'single') {
      answers[step.id] = value;
      continue;
    }

    // Texto livre (a pergunta aberta final): volta como string.
    if (step.type === 'text') {
      answers[step.id] = value;
      continue;
    }
  }

  // Campo complementar do "Outro motivo" (respostas do fluxo antigo).
  const barrier = ONBOARDING_STEPS.find((s) => s.column === 'main_barrier');
  if (barrier && answers[barrier.id] === barrier.customOption && row.main_barrier_other) {
    answers.main_barrier_other = row.main_barrier_other;
  }

  // Comentário livre do passo 3.
  if (barrier?.commentField && typeof row[barrier.commentField] === 'string') {
    answers[barrier.commentField] = row[barrier.commentField];
  }

  return answers;
}

/** Rótulo legível de uma opção, para o relatório e para o perfil. */
export function labelForValue(step, value) {
  if (!step?.options) return value;
  return step.options.find((o) => o.value === value)?.label ?? value;
}

/** Rótulo legível de uma coluna, para a aba do UserDetail. */
export function columnLabel(column) {
  const step = ONBOARDING_STEPS.find((s) => s.column === column);
  return step ? step.title : column;
}