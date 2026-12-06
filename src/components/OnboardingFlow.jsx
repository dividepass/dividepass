import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Check,
  UsersRound,
  Crown,
  Shuffle,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import logoImg from '../assets/logo.png';
import {
  buildOnboardingPath,
  pickColumnValues,
  restoreAnswersFromProfile,
  ONBOARDING_STEPS,
} from '../lib/onboardingQuestions';
import PlatformPicker, { NONE_PLATFORM } from './PlatformPicker';
import Confetti from './Confetti';
import './OnboardingFlow.css';

/* Ícones das opções do passo 1. O questionário guarda só o nome ("users",
   "crown"...) para continuar sendo dado puro, sem importar React. */
const CHOICE_ICONS = {
  users: UsersRound,
  crown: Crown,
  shuffle: Shuffle,
};

/**
 * Erro de coluna ausente: 42703 (Postgres, quando a coluna existe mas o
 * INSERT não pode usá-la) ou PGRST204 (PostgREST, quando a coluna ainda
 * NÃO existe no schema cache). É o sinal de que a migration do fluxo novo
 * ainda não foi aplicada no banco.
 */
const isColunaFaltando = (err) => {
  const msg = err?.message || '';
  return (
    err?.code === '42703' ||
    err?.code === 'PGRST204' ||
    /does not exist/i.test(msg) ||
    /could not find the '.*' column/i.test(msg)
  );
};

const SCREEN_SURVEY = 'survey';
const SCREEN_DONE = 'done';

/**
 * Conteúdo do onboarding: três passos para a pessoa começar a usar.
 *
 * É uma página dedicada, não um modal: com overlay dava para dispensar com
 * um clique e nunca mais voltar. Como rota, o guard do UserLayout devolve
 * qualquer tentativa de sair para o dashboard.
 *
 * O fluxo não tem como ser pulado: `users.onboarding_completed_at` só é
 * gravado ao terminar todas as etapas, e é esse campo que os gates de PWA e
 * push leem para não atrapalharem.
 */
export default function OnboardingFlow({ onFinished }) {
  const { profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [screen, setScreen] = useState(SCREEN_SURVEY);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  /* Contador do confete: cada vez que muda, dispara de novo. */
  const [celebrar, setCelebrar] = useState(0);

  // Estados do passo de plataformas: fica separado de `answers` porque as
  // escolhas viram linhas próprias em user_onboarding_interests.
  const [platformPicks, setPlatformPicks] = useState({});
  const [customPicks, setCustomPicks] = useState({});
  const [customInputs, setCustomInputs] = useState({});

  // Retomada: carrega o que já foi salvo e pula para a etapa salva.
  const [resuming, setResuming] = useState(Boolean(profile?.onboarding_step));

  useEffect(() => {
    if (!profile?.id || !profile?.onboarding_step) return;

    let cancelled = false;

    (async () => {
      const [pRes, iRes] = await Promise.all([
        supabase.from('user_onboarding_profiles').select('*').eq('user_id', profile.id).maybeSingle(),
        supabase.from('user_onboarding_interests').select('*').eq('user_id', profile.id),
      ]);
      if (cancelled) return;

      // Respostas escalares.
      setAnswers(restoreAnswersFromProfile(pRes.data));

      // Plataformas já respondidas: cada pergunta tem um `kind` próprio
      // ('interested' no fluxo atual), então o mapeamento é direto.
      const stepByKind = Object.fromEntries(
        ONBOARDING_STEPS.filter((s) => s.type === 'platforms').map((s) => [s.kind, s.id])
      );
      const picks = {};
      for (const i of iRes.data || []) {
        const stepId = stepByKind[i.kind];
        if (!stepId || !i.platform_id) continue;
        picks[stepId] = picks[stepId] || [];
        picks[stepId].push(String(i.platform_id));
      }
      if (Object.keys(picks).length) {
        setPlatformPicks((prev) => ({ ...prev, ...picks }));
      }

      // Pula direto para a etapa salva.
      const savedPath = buildOnboardingPath(restoreAnswersFromProfile(pRes.data));
      const idx = savedPath.findIndex((s) => s.id === profile.onboarding_step);
      if (idx >= 0) {
        setIndex(idx);
      }

      setResuming(false);
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  // A sequência de passos do fluxo atual. Recalculada a cada resposta para
  // continuar correta se algum passo voltar a ter bifurcação.
  const path = useMemo(() => buildOnboardingPath(answers), [answers]);

  const step = path[index];
  const isFirst = index === 0;
  const isLast = index === path.length - 1;

  const setAnswer = (stepId, value) => {
    setError('');
    setAnswers((prev) => ({ ...prev, [stepId]: value }));
  };

  const setPlatform = (step, ids) => {
    setError('');
    setPlatformPicks((prev) => ({ ...prev, [step.id]: ids }));
    // Marcar uma plataforma invalida o "Nenhuma destas" da pergunta.
    if (customPicks[step.id]?.length && !ids.includes(NONE_PLATFORM)) {
      setCustomPicks((prev) => ({ ...prev, [step.id]: [] }));
    }
  };

  const addCustom = (step) => {
    const name = (customInputs[step.id] || '').trim();
    if (!name) return;
    setError('');
    setCustomPicks((prev) => ({ ...prev, [step.id]: [...(prev[step.id] || []), name] }));
    setCustomInputs((prev) => ({ ...prev, [step.id]: '' }));
  };

  const removeCustom = (step, name) => {
    setCustomPicks((prev) => ({ ...prev, [step.id]: (prev[step.id] || []).filter((n) => n !== name) }));
  };

  const validateStep = (s) => {
    if (!s) return true;
    if (s.type === 'info') return true;

    if (s.type === 'platforms') {
      const picked = platformPicks[s.id] || [];
      const customs = customPicks[s.id] || [];
      const hasNone = picked.includes(NONE_PLATFORM);
      const chosen = picked.filter((v) => v !== NONE_PLATFORM).length;
      if (chosen === 0 && customs.length === 0 && !hasNone) {
        setError('Escolha ao menos uma opção.');
        return false;
      }
      return true;
    }

    if (s.type === 'text') return true; // opcional

    const value = answers[s.id];
    const empty =
      value === undefined ||
      value === '' ||
      (Array.isArray(value) && value.length === 0) ||
      (s.type === 'yes_no' && typeof value !== 'boolean');
    if (empty) {
      setError('Responda para continuar.');
      return false;
    }

    if (s.type === 'single' && s.customField && value === s.customOption) {
      if (!(answers[s.customField] || '').trim()) {
        setError('Conte qual é o outro motivo.');
        return false;
      }
    }

    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setError('');

    const nextIndex = Math.min(index + 1, path.length - 1);
    const nextStep = path[nextIndex];
    setIndex(nextIndex);

    // Grava em segundo plano: respostas + a etapa para onde o usuário foi.
    // Se falhar, não trava a navegação — a retomada salva de novo depois.
    persistProgress(nextStep?.id).catch((err) => {
      console.error('Onboarding: falha ao salvar progresso', err);
    });
  };

  const handleBack = () => {
    setError('');
    setIndex((i) => Math.max(i - 1, 0));
  };

  /**
   * Grava as respostas atuais + a etapa para onde o usuário está indo.
   * Idempotente: usado a cada "Continuar" (fire-and-forget) e no finish.
   *
   * Tolerante à migration pendente: se as colunas novas ainda não existirem
   * no banco, o onboarding CONTINUA funcionando — salva o que o banco aceita
   * e avisa no console. Sem isso, "Concluir" falharia e o usuário ficaria
   * preso no primeiro acesso.
   */
  const persistProgress = async (nextStepId) => {
    if (!profile?.id) return;

    const row = pickColumnValues(answers);
    if (Object.keys(row).length) {
      const { error: profileErr } = await supabase
        .from('user_onboarding_profiles')
        .upsert({ user_id: profile.id, ...row }, { onConflict: 'user_id' });

      if (profileErr) {
        if (!isColunaFaltando(profileErr)) throw profileErr;

        // Só as colunas que já existiam no schema antigo.
        const legado = {};
        for (const col of ['main_barrier', 'main_barrier_other']) {
          if (row[col] !== undefined) legado[col] = row[col];
        }
        if (!Object.keys(legado).length) throw profileErr;

        const { error: retryErr } = await supabase
          .from('user_onboarding_profiles')
          .upsert({ user_id: profile.id, ...legado }, { onConflict: 'user_id' });
        if (retryErr) throw retryErr;

        console.warn(
          'Onboarding: colunas novas ainda não existem no banco. ' +
            'Aplique database/EXECUTAR-2026-11-02-onboarding-novo-fluxo.sql no SQL Editor do Supabase.'
        );
      }
    }

    // Plataformas são linhas individuais: uma por (usuário, plataforma, tipo).
    const interestRows = [];
    for (const s of ONBOARDING_STEPS) {
      if (s.type !== 'platforms') continue;
      const picked = platformPicks[s.id] || [];
      const real = Array.isArray(picked) ? picked.filter((v) => v !== NONE_PLATFORM) : [];

      if (real.length) {
        const { data: db } = await supabase
          .from('streaming_services')
          .select('id, name')
          .in('id', real);
        for (const p of db || []) {
          interestRows.push({
            user_id: profile.id,
            platform_id: p.id,
            platform_name: p.name,
            kind: s.kind,
            is_custom: false,
          });
        }
      }

      for (const name of customPicks[s.id] || []) {
        interestRows.push({
          user_id: profile.id,
          platform_id: null,
          platform_name: name,
          kind: s.kind,
          is_custom: true,
        });
      }
    }

    if (interestRows.length) {
      /* Uma escrita por 'kind': se o CHECK do banco ainda não aceitar um dos
         tipos, os outros tipos continuam sendo gravados. */
      const porKind = {};
      for (const r of interestRows) (porKind[r.kind] = porKind[r.kind] || []).push(r);

      for (const [kind, lista] of Object.entries(porKind)) {
        const { error: intErr } = await supabase
          .from('user_onboarding_interests')
          .upsert(lista, { onConflict: 'user_id,kind,platform_name', ignoreDuplicates: true });
        if (intErr) {
          console.warn(
            `Onboarding: não foi possível salvar as plataformas do tipo "${kind}".`,
            intErr.message
          );
        }
      }
    }

    // Marca a etapa e, se ainda não tinha, o início.
    const { error: userErr } = await supabase
      .from('users')
      .update({
        onboarding_step: nextStepId || null,
        onboarding_started_at: new Date().toISOString(),
      })
      .eq('id', profile.id);
    if (userErr) throw userErr;
  };

  const finish = async () => {
    if (!profile?.id) return;
    setUploading(true);
    setError('');

    try {
      await persistProgress(null);

      // A flag vai por último: se algo acima falhar, o gate abre de novo
      // em vez de marcar o onboarding como concluído sem estar.
      const { error: userErr } = await supabase
        .from('users')
        .update({
          onboarding_completed_at: new Date().toISOString(),
          onboarding_step: null,
        })
        .eq('id', profile.id);
      if (userErr) throw userErr;

      await refreshProfile?.();
      setScreen(SCREEN_DONE);
      setCelebrar((c) => c + 1);
      // A página pai usa isso para não redirecionar para o dashboard antes
      // de o usuário ver a confirmação de "Tudo pronto!".
      onFinished?.();
    } catch (err) {
      console.error('Onboarding: falha ao salvar', err);
      setError(err?.message || err?.error?.message || 'Não foi possível salvar suas respostas. Tente novamente.');
    } finally {
      setUploading(false);
    }
  };

  if (resuming) {
    return (
      <div className="ob-flow">
        <div className="ob-card ob-card--loading">
          <Loader2 size={28} className="spin" />
        </div>
      </div>
    );
  }

  const progresso = path.length ? ((index + 1) / path.length) * 100 : 0;
  const opcoes = step?.options?.filter((o) => !o.hidden) || [];

  return (
    <div className="ob-flow" role="region" aria-labelledby="ob-title">
      <div className="ob-card">
        <header className="ob-head">
          <div className="ob-brand">
            <img src={logoImg} alt="" className="ob-brand-mark" />
            <span className="ob-brand-name">Divide<span>Pass</span></span>
          </div>

          <div className="ob-progress">
            <span className="ob-progress-label">
              Passo {index + 1} de {path.length}
            </span>
            <div
              className="ob-progress-track"
              role="progressbar"
              aria-valuenow={index + 1}
              aria-valuemin={1}
              aria-valuemax={path.length}
            >
              <div className="ob-progress-fill" style={{ width: `${progresso}%` }} />
            </div>
          </div>
        </header>

        {screen === SCREEN_SURVEY && step && (
          <main className="ob-main">
            {step.type === 'info' ? (
              <>
                <h2 id="ob-title" className="ob-title">{step.title}</h2>
                <div className="ob-info-body">
                  {String(step.content || '')
                    .split('\n\n')
                    .filter(Boolean)
                    .map((paragraph, i) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                </div>
              </>
            ) : (
              <>
                <h2 id="ob-title" className="ob-title">{step.title}</h2>
                {step.helper && <p className="ob-sub">{step.helper}</p>}
              </>
            )}

            {step.type === 'single' && (
              <div className={`ob-choices ${step.id === 'group_intent' ? 'ob-choices--hero' : 'ob-choices--grid'}`}>
                {opcoes.map((opt) => {
                  const Icon = CHOICE_ICONS[opt.icon];
                  const selected = answers[step.id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`ob-choice ${selected ? 'selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => setAnswer(step.id, opt.value)}
                    >
                      {opt.badge && <span className="ob-choice-badge">{opt.badge}</span>}
                      <span className="ob-choice-check">{selected && <Check size={12} />}</span>

                      {Icon && (
                        <span className="ob-choice-icon">
                          <Icon size={30} />
                        </span>
                      )}

                      <span className="ob-choice-label">{opt.label}</span>
                      {opt.description && <span className="ob-choice-desc">{opt.description}</span>}
                    </button>
                  );
                })}
              </div>
            )}

            {step.type === 'platforms' && (
              <PlatformPicker
                categories={step.categories}
                value={platformPicks[step.id] || []}
                customNames={customPicks[step.id] || []}
                customInput={customInputs[step.id] || ''}
                showNoneOption
                showCustomOption
                searchable
                cardGrid
                onToggle={(ids) => setPlatform(step, ids)}
                onCustomInputChange={(v) => setCustomInputs((p) => ({ ...p, [step.id]: v }))}
                onAddCustom={() => addCustom(step)}
                onRemoveCustom={(name) => removeCustom(step, name)}
              />
            )}

            {step.type === 'yes_no' && (
              <div className="ob-yesno">
                <button
                  type="button"
                  className={`ob-yn ${answers[step.id] === true ? 'selected' : ''}`}
                  onClick={() => setAnswer(step.id, true)}
                >
                  Sim
                </button>
                <button
                  type="button"
                  className={`ob-yn ${answers[step.id] === false ? 'selected' : ''}`}
                  onClick={() => setAnswer(step.id, false)}
                >
                  Não
                </button>
              </div>
            )}

            {step.type === 'multiple' && (
              <div className="ob-options">
                {opcoes.map((opt) => {
                  const list = answers[step.id] || [];
                  const selected = list.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`ob-option ob-option-multi ${selected ? 'selected' : ''}`}
                      onClick={() =>
                        setAnswer(
                          step.id,
                          selected ? list.filter((v) => v !== opt.value) : [...list, opt.value]
                        )
                      }
                    >
                      <span className="ob-checkbox">{selected && <CheckCircle2 size={14} />}</span>
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {step.type === 'text' && (
              <div className="ob-text-block">
                <textarea
                  className="ob-textarea"
                  value={answers[step.id] || ''}
                  onChange={(e) => setAnswer(step.id, e.target.value)}
                  placeholder={step.placeholder}
                  rows={5}
                />
              </div>
            )}

            {step.commentField && (
              <label className="ob-comment">
                <MessageSquare size={16} />
                <input
                  type="text"
                  value={answers[step.commentField] || ''}
                  onChange={(e) => setAnswer(step.commentField, e.target.value)}
                  placeholder={step.commentPlaceholder || 'Algum comentário extra? (Opcional)'}
                />
              </label>
            )}

            {error && (
              <div className="ob-error">
                <AlertCircle size={14} /> {error}
              </div>
            )}
          </main>
        )}

        {screen === SCREEN_SURVEY && step && (
          <footer className="ob-foot">
            {!isFirst ? (
              <button className="ob-btn-ghost" onClick={handleBack} disabled={uploading}>
                <ArrowLeft size={16} /> Voltar
              </button>
            ) : (
              <span />
            )}

            <button
              className="ob-btn-primary"
              onClick={isLast ? finish : handleNext}
              disabled={uploading}
            >
              {uploading ? (
                <><Loader2 size={16} className="spin" /> Salvando...</>
              ) : isLast ? (
                <>Concluir <Check size={16} /></>
              ) : (
                <>Continuar <ArrowRight size={16} /></>
              )}
            </button>
          </footer>
        )}

        {screen === SCREEN_DONE && (
          <main className="ob-main ob-main--done">
            {/* Confete de conclusão: o questionário acabou e a pessoa precisa
                sentir que valeu a pena. */}
            {celebrar > 0 && (
              <div className="confetti-overlay">
                <Confetti fire={celebrar} fall={window.innerHeight} />
              </div>
            )}
            <div className="ob-icon ob-icon-done"><CheckCircle2 size={28} /></div>
            <h2 id="ob-title" className="ob-title">Tudo pronto!</h2>
            <p className="ob-sub">Agora a gente consegue montar as melhores opções para você.</p>
            <div className="ob-actions ob-actions-center">
              <button className="ob-btn-primary" onClick={() => navigate('/dashboard')}>
                Ir para o meu painel <ArrowRight size={16} />
              </button>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
