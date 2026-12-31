/**
 * Perform challenge gate (E5.M1) — modal mini-game + shift timer freeze.
 * Skills under challenges/skills/; emergencies under challenges/emergencies/.
 * Author map: challenges/README.md
 */
import { GameConfig } from '../game-config.js';
import gameState from '../game-state.js';
import ModalModule from '../modal.js';
import {
    buildMedIdentityPrompt,
    checkMedIdentityAnswer,
    renderMedIdentityHtml,
    applyMedIdentityCheat,
    readMedIdentitySataSelection,
    revealMedIdentitySataOutcome
} from './skills/med-identity/challenge.js';
import {
    isAccucheckTask,
    buildAccucheckPrompt,
    checkAccucheckAnswer,
    renderAccucheckHtml,
    renderAccucheckMcqHtml,
    buildAccucheckMcqQuiz,
    applyAccucheckCheat,
    getAccucheckPoolSize,
    getAccucheckMcqQuestionIds,
    getAccucheckSlidingScaleQuestionId
} from './skills/accucheck/challenge.js';
import {
    isIvTask,
    buildIvPrompt,
    checkIvAnswer,
    renderIvChallengeHtml,
    applyIvCheat
} from './skills/iv-check/challenge.js';
import {
    isBedPrepTask,
    renderBedPrepHtml,
    wireBedPrepHandlers,
    buildBedPrepRound
} from './skills/bed-prep/challenge.js';
import {
    isIvpbTask,
    renderIvpbHangHtml,
    wireIvpbHangHandlers,
    buildIvpbHangRound
} from './skills/ivpb-hang/challenge.js';
import {
    isIvReplaceTask,
    renderIvReplaceHtml,
    wireIvReplaceHandlers,
    buildIvReplaceRound
} from './skills/iv-replace/challenge.js';
import {
    isPeritonealDialysisTask,
    renderPeritonealDialysisHtml,
    wirePeritonealDialysisHandlers,
    buildPeritonealDialysisRound
} from './skills/peritoneal-dialysis/challenge.js';
import {
    renderCodeBlueHtml,
    wireCodeBlueHandlers,
    pickCodeBlueQuestion,
    getCodeBlueExpectedCite as citeCodeBlueQuestion,
    getCodeBluePoolSize,
    getCodeBlueQuestionIds
} from './emergencies/code-blue/challenge.js';
import {
    buildAdmissionQuiz,
    renderAdmissionQuizHtml
} from './skills/admission/challenge.js';
import {
    isIcpTask,
    buildIcpQuiz,
    renderIcpQuizHtml,
    getIcpPoolSize,
    getIcpQuestionIds
} from './skills/icp/challenge.js';
import {
    isAlteplaseTask,
    buildAlteplaseQuiz,
    renderAlteplaseQuizHtml,
    getAlteplasePoolSize,
    getAlteplaseQuestionIds
} from './skills/alteplase/challenge.js';
import {
    isSkillMcqTask,
    buildSkillMcqQuiz,
    buildSkillMcqQuizDeckIds,
    renderSkillMcqHtml,
    getSkillMcqPoolSize,
    wireSkillMcqInteractions,
    applySkillMcqCheat
} from './skills/skill-mcq/challenge.js';
import {
    isSepsisScreenTask,
    buildSepsisScreenPrompt,
    renderSepsisScreenHtml,
    wireSepsisScreenGuideButton
} from './skills/sepsis-recognition/challenge.js';
import {
    renderChallengeLevelControl,
    readChallengeLevel,
    updateChallengeLevelProgress,
    syncChallengeModalChrome,
    lockChallengeLevelControl,
    wireChallengeLevelControl
} from './shared/copy-config.js';
import BoostersModule from '../boosters.js';
import { applySituationStill, clearSituationStill } from '../scene-backdrop.js';
import { revealChallengeAfterMedia } from '../media-placeholders.js';
import { recordChallengeOutcome, recordCheatUsed } from '../scoring.js';
import { applyIvChallengeResult, applyIvReplaceResult, syncIvTaskMetadata } from '../iv-system.js';
import {
    buildQuizSequenceForTask,
    gradeSequenceStep,
    renderSequenceStepHtml,
    wireSequenceStepHandlers
} from './skills/clinical-sequence/challenge.js';
import {
    resolveFirstTimeMiniGameForTask,
    isFirstTimeRequired,
    markFirstTimeCompleted
} from './shared/first-time-mini-games.js';

const CHALLENGE = GameConfig.timer.pauseSources.CHALLENGE;

/** Shared footer: Cheat fills the answer; player still submits (when a submit control exists). */
function challengeModalFooter({
    submitLabel = 'Submit',
    submitHandler = 'challengeGateSubmit',
    showSubmit = true,
    showCheat = true,
    showRandom = false,
    randomHandler = 'codeBlueRandom',
    randomLabel = 'Random',
    showCancel = true
} = {}) {
    const randomBtn = showRandom
        ? `<button type="button" class="px-4 py-2 rounded-lg font-medium bg-violet-500 text-white hover:bg-violet-600 mr-2"
            onclick="window.${randomHandler} && window.${randomHandler}()">${randomLabel}</button>`
        : '';
    const submitBtn = showSubmit
        ? `<button type="button" class="px-4 py-2 rounded-lg font-medium bg-blue-500 text-white hover:bg-blue-600 mr-2"
            onclick="window.${submitHandler} && window.${submitHandler}()">${submitLabel}</button>`
        : '';
    const cheatBtn = showCheat
        ? `<button type="button" class="px-4 py-2 rounded-lg font-medium bg-amber-500 text-white hover:bg-amber-600 mr-2"
            onclick="window.challengeGateCheat && window.challengeGateCheat()">Cheat</button>`
        : '';
    return `
      ${cheatBtn}
      ${randomBtn}
      ${submitBtn}
      ${showCancel ? `<button type="button" class="px-4 py-2 rounded-lg font-medium bg-gray-500 text-white hover:bg-gray-600"
        onclick="window.challengeGateCancel && window.challengeGateCancel()">Cancel</button>` : ''}
    `;
}

/** Reveal Submit / Cheat after sequence preview — player has pressed Ready. */
function revealSequenceChallengeActions({ submitLabel, submitHandler } = {}) {
    if (activeSession?.closing) return;
    const footer = document.querySelector(GameConfig.selectors.modalFooter || '#modal-footer');
    if (!footer) return;
    footer.innerHTML = challengeModalFooter({
        submitLabel: submitLabel || 'Submit next steps',
        submitHandler: submitHandler || 'challengeGateSubmit',
        showSubmit: true,
        showCheat: true
    });
}

let activeSession = null;
let cleanupBedPrep = null;
let cleanupIvpbHang = null;
let cleanupIvReplace = null;
let cleanupPdSeq = null;
let cleanupCodeBlue = null;
let cleanupChallengeLevel = null;
let cleanupPoolQuizRandom = null;
let codeBlueOpenPending = false;

function clearChallengeLevelWire() {
    if (typeof cleanupChallengeLevel === 'function') {
        cleanupChallengeLevel();
        cleanupChallengeLevel = null;
    }
    if (typeof cleanupPoolQuizRandom === 'function') {
        cleanupPoolQuizRandom();
        cleanupPoolQuizRandom = null;
    }
}

function endSession(result) {
    const session = activeSession;
    activeSession = null;
    if (typeof cleanupBedPrep === 'function') {
        cleanupBedPrep();
        cleanupBedPrep = null;
    }
    if (typeof cleanupIvpbHang === 'function') {
        cleanupIvpbHang();
        cleanupIvpbHang = null;
    }
    if (typeof cleanupIvReplace === 'function') {
        cleanupIvReplace();
        cleanupIvReplace = null;
    }
    if (typeof cleanupPdSeq === 'function') {
        cleanupPdSeq();
        cleanupPdSeq = null;
    }
    if (typeof cleanupCodeBlue === 'function') {
        cleanupCodeBlue();
        cleanupCodeBlue = null;
    }
    clearChallengeLevelWire();
    clearSituationStill();
    if (typeof session?.cleanupSeq === 'function') {
        session.cleanupSeq();
    }
    gameState.dispatch('SET_PAUSE', { paused: false, source: CHALLENGE });
    ModalModule.closeModal({ force: true });
    if (session?.resolve) {
        session.resolve(result);
    }
}

/** Fisher–Yates shuffle — fresh order each challenge run. */
function shuffleIds(ids) {
    const arr = [...(ids || [])].map(String).filter(Boolean);
    for (let i = arr.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

/**
 * Start a per-run shuffled question deck (used when “I want to feel challenged” > 1).
 * Returns the deck; first id is the opening question.
 */
function beginShuffledQuizDeck(poolIds) {
    const deck = shuffleIds(poolIds);
    if (activeSession) {
        activeSession.quizDeck = deck;
        activeSession.quizDeckIndex = 0;
    }
    return deck;
}

/** Draw next / random question from the session deck (falls back to exclude-based pick). */
function drawFromQuizDeck(rebuild, { excludeCurrentOnly = false } = {}) {
    if (typeof rebuild !== 'function' || !activeSession) return null;
    const deck = Array.isArray(activeSession.quizDeck) ? activeSession.quizDeck : null;
    const seen = activeSession.quizSeenIds || new Set();

    if (deck?.length) {
        if (excludeCurrentOnly) {
            const cur = String(activeSession.currentQuestionId || '');
            const others = deck.filter((id) => id !== cur);
            if (others.length) {
                const pick = others[Math.floor(Math.random() * others.length)];
                const next = rebuild({ questionId: pick });
                const idx = deck.indexOf(String(pick));
                if (idx >= 0) activeSession.quizDeckIndex = idx;
                return next;
            }
        } else {
            let i = (Number(activeSession.quizDeckIndex) || 0) + 1;
            while (i < deck.length) {
                const next = rebuild({ questionId: deck[i] });
                activeSession.quizDeckIndex = i;
                if (next?.quiz) return next;
                i += 1;
            }
        }
    }

    return rebuild({
        excludeId: activeSession.currentQuestionId,
        excludeIds: excludeCurrentOnly ? [] : [...seen]
    });
}

function initQuizChallengeLevel(poolSize) {
    clearChallengeLevelWire();
    if (!activeSession || poolSize <= 1) return;
    activeSession.quizPoolSize = poolSize;
    activeSession.quizTarget = 1;
    activeSession.quizCorrect = 0;
    activeSession.quizSeenIds = new Set(
        activeSession.currentQuestionId != null && activeSession.currentQuestionId !== ''
            ? [String(activeSession.currentQuestionId)]
            : []
    );
    cleanupChallengeLevel = wireChallengeLevelControl({
        onChange: (n) => {
            if (!activeSession) return;
            activeSession.quizTarget = n;
        }
    });
}

function noteQuizCorrectAndMaybeContinue({ onNeedNext, onComplete }) {
    if (!activeSession) return;
    const target = Math.max(1, Number(activeSession.quizTarget) || readChallengeLevel() || 1);
    activeSession.quizTarget = target;
    activeSession.quizCorrect = (Number(activeSession.quizCorrect) || 0) + 1;
    lockChallengeLevelControl();
    updateChallengeLevelProgress(activeSession.quizCorrect, target);
    if (activeSession.quizCorrect >= target) {
        BoostersModule.awardFromChallengeLevel(target);
        onComplete?.();
        return;
    }
    onNeedNext?.();
}

function finishCodeBlue(passed, reason, expected, patientId, opts = {}) {
    if (activeSession?.closing) return;

    const settle = () => {
        recordChallengeOutcome({
            passed,
            reason,
            expected,
            given: opts.given,
            prompt: opts.prompt || activeSession?.codeBlueQuestion?.prompt || activeSession?.taskName,
            challenge: opts.challenge || 'Code Blue'
        });
        if (passed) {
            gameState.dispatch('UPDATE_PATIENT', {
                patientId,
                patch: {
                    clinicalStatus: 'stable',
                    clinicalStatusReason: 'code blue response (practice)'
                }
            });
            gameState.dispatch('APPEND_SHIFT_LOG', {
                message: `Code Blue response successful: ${activeSession?.taskName || patientId}`,
                timeLabel: String(gameState.getStateSlice('currentTime') ?? '—')
            });
        } else {
            gameState.dispatch('UPDATE_PATIENT', {
                patientId,
                patch: {
                    clinicalStatus: 'critical',
                    clinicalStatusReason: 'code blue response incomplete (practice)'
                }
            });
            gameState.dispatch('APPEND_SHIFT_LOG', {
                message: `Code Blue response incomplete: ${activeSession?.taskName || patientId}`,
                timeLabel: String(gameState.getStateSlice('currentTime') ?? '—')
            });
        }
        gameState.dispatch('RESOLVE_CODE_BLUE', { patientId, passed });
        endSession({ passed, reason, expected });
    };

    if (passed) {
        showPassedAcknowledge(settle);
        return;
    }

    // Cancel / dismiss: close immediately without a fail acknowledge step.
    if (reason === 'cancelled') {
        settle();
        return;
    }

    ensureChallengeAnswerKey(expected);
    showFailedAcknowledge(settle, challengeIncorrectFeedback(expected));
}

/**
 * Open Code Blue challenge from E4 escalate hook (not Perform).
 * @returns {Promise<{passed:boolean, reason:string}>}
 */
export function runCodeBlueChallenge(hook) {
    if (activeSession || codeBlueOpenPending) {
        return Promise.resolve({ passed: false, reason: 'busy' });
    }
    if (GameConfig.events?.codeBlueHook?.enabled === false) {
        return Promise.resolve({ passed: false, reason: 'disabled' });
    }

    const patientId = hook?.patientId;
    const patient = gameState.getStateSlice('patients')?.get(patientId);
    const name = patient?.name || patientId || 'patient';

    codeBlueOpenPending = true;
    return new Promise((resolve) => {
        const poolSize = getCodeBluePoolSize();
        const questionDeck = beginShuffledQuizDeck(getCodeBlueQuestionIds());
        const initialQuestion = pickCodeBlueQuestion({ questionId: questionDeck[0] })
            || pickCodeBlueQuestion();
        activeSession = {
            resolve,
            taskId: null,
            taskName: `Code Blue — ${name}`,
            codeBluePatientId: patientId,
            codeBlueQuestion: initialQuestion,
            currentQuestionId: initialQuestion?.id || null,
            quizPoolSize: poolSize,
            quizTarget: 1,
            quizCorrect: 0,
            quizDeck: questionDeck,
            quizDeckIndex: 0,
            quizSeenIds: new Set(
                initialQuestion?.id != null ? [String(initialQuestion.id)] : []
            )
        };
        codeBlueOpenPending = false;

        gameState.dispatch('SET_PAUSE', { paused: true, source: CHALLENGE });
        applySituationStill('code-blue');

        ModalModule.openModal({
            title: 'Code Blue',
            content: renderCodeBlueHtml(name, initialQuestion, {
                poolSize,
                levelHtml: renderChallengeLevelControl(poolSize, 1)
            }),
            footer: challengeModalFooter({
                submitLabel: 'Submit',
                submitHandler: 'codeBlueSubmit',
                showRandom: poolSize > 1,
                randomHandler: 'codeBlueRandom',
                randomLabel: 'Random'
            }),
            overlay: true,
            persistent: false
        });

        setTimeout(() => {
            initQuizChallengeLevel(poolSize);
            cleanupCodeBlue = wireCodeBlueHandlers({
                patientName: name,
                initialQuestion,
                excludeIds: [...(activeSession.quizSeenIds || [])],
                questionDeck: activeSession.quizDeck,
                onAdvanceQuestion: (q) => {
                    if (!activeSession) return;
                    activeSession.codeBlueQuestion = q;
                    activeSession.currentQuestionId = q?.id || null;
                    if (q?.id != null) activeSession.quizSeenIds?.add(String(q.id));
                },
                onDone: ({ passed, reason, expected, given, prompt }) => {
                    if (!passed) {
                        finishCodeBlue(false, reason, expected, patientId, {
                            given,
                            prompt: prompt || activeSession?.codeBlueQuestion?.prompt || activeSession?.taskName
                        });
                        return;
                    }
                    noteQuizCorrectAndMaybeContinue({
                        onComplete: () => finishCodeBlue(true, reason, expected, patientId, {
                            given,
                            prompt: prompt || activeSession?.codeBlueQuestion?.prompt || activeSession?.taskName
                        }),
                        onNeedNext: () => {
                            if (typeof window.codeBlueNextQuestion === 'function') {
                                window.codeBlueNextQuestion();
                            }
                        }
                    });
                }
            });
        }, 0);
    });
}

function challengeCorrectFeedback() {
    return GameConfig.challengeCopy?.correctFeedback
        || GameConfig.challengeCopy?.passedFeedback
        || "You're correct.";
}

function challengeIncorrectFeedback(expected) {
    const base = GameConfig.challengeCopy?.incorrectFeedback
        || GameConfig.challengeCopy?.failureConsequence
        || 'Incorrect — the task is not done. Select it again from the task list.';
    if (expected) {
        return `Incorrect — expected “${expected}”. The task is not done. Select it again from the task list.`;
    }
    return base;
}

function challengeContinueLabel() {
    return GameConfig.challengeCopy?.continueLabel || 'Continue';
}

/** Lock quiz controls so the player must click Continue after a correct answer. */
function lockChallengeControls() {
    const content = document.querySelector(GameConfig.selectors.modalContent || '#modal-content');
    content?.querySelectorAll('button, input, select, textarea').forEach((el) => {
        el.disabled = true;
    });
}

/**
 * Show outcome feedback and swap the footer to Continue.
 * Session stays open until the player clicks Continue.
 */
function showAcknowledge(message, { ok = false, onContinue } = {}) {
    if (!activeSession) {
        onContinue?.();
        return;
    }
    activeSession.closing = true;
    activeSession.pendingAcknowledgeContinue = onContinue;
    setChallengeFeedback(message, { ok });
    lockChallengeControls();
    if (ok) {
        // After last question (incl. multi-q challenge level) — swap before→after still
        // while the player still has the modal open (Continue closes).
        revealChallengeAfterMedia(activeSession.challengeMediaKey);
    }

    const footer = document.querySelector(GameConfig.selectors.modalFooter || '#modal-footer');
    if (!footer) {
        onContinue?.();
        return;
    }
    const label = challengeContinueLabel();
    const btnClass = ok
        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
        : 'bg-rose-700 text-white hover:bg-rose-800';
    footer.innerHTML = `
      <button type="button" id="challenge-continue-btn"
        class="px-4 py-2 rounded-lg font-medium ${btnClass}"
        onclick="window.challengeGateContinue && window.challengeGateContinue()">${label}</button>
    `;
    document.querySelector('#challenge-continue-btn')?.focus();
}

function showPassedAcknowledge(onContinue) {
    showAcknowledge(challengeCorrectFeedback(), { ok: true, onContinue });
}

function showFailedAcknowledge(onContinue, message) {
    showAcknowledge(message || challengeIncorrectFeedback(), { ok: false, onContinue });
}

function continueAfterAcknowledge() {
    if (!activeSession?.pendingAcknowledgeContinue) return;
    const fn = activeSession.pendingAcknowledgeContinue;
    activeSession.pendingAcknowledgeContinue = null;
    fn();
}

function buildSafetyContent(task) {
    const name = task?.name || 'this task';
    return `
      <div class="challenge-gate space-y-3 text-left" data-challenge="safety-first">
        <p class="text-sm text-gray-900 font-semibold">Complete this challenge to perform the task.</p>
        <p class="text-sm text-gray-800">Before performing <strong>${name}</strong>, which action comes first?</p>
        <div class="flex flex-col gap-2">
          <button type="button" class="challenge-choice px-3 py-2 rounded border border-gray-200 text-left text-sm hover:bg-gray-50"
            data-challenge-correct="0">Document the dose after skipping checks</button>
          <button type="button" class="challenge-choice px-3 py-2 rounded border border-gray-200 text-left text-sm hover:bg-gray-50"
            data-challenge-correct="1">Verify patient identity and the order</button>
          <button type="button" class="challenge-choice px-3 py-2 rounded border border-gray-200 text-left text-sm hover:bg-gray-50"
            data-challenge-correct="0">Administer first; clarify later if unsure</button>
        </div>
        <p id="challenge-feedback" class="text-sm font-medium rounded px-3 py-2 hidden" role="status" aria-live="polite"></p>
      </div>
    `;
}

function setChallengeFeedback(message, { ok = false } = {}) {
    const feedback = document.querySelector('#challenge-feedback');
    if (!feedback) return;
    feedback.textContent = message;
    feedback.classList.remove(
        'hidden',
        'text-rose-600',
        'text-rose-700',
        'text-emerald-700',
        'text-emerald-800',
        'bg-rose-50',
        'bg-emerald-50',
        'border',
        'border-rose-200',
        'border-emerald-200'
    );
    feedback.classList.add(
        'border',
        ok ? 'text-emerald-800' : 'text-rose-700',
        ok ? 'bg-emerald-50' : 'bg-rose-50',
        ok ? 'border-emerald-200' : 'border-rose-200'
    );
}

/** Bullet list of expected SATA choices when the row paint did not already fill it. */
function ensureChallengeAnswerKey(expected, labels) {
    const key = document.querySelector('#challenge-answer-key');
    if (!key) return;
    if (!key.classList.contains('hidden') && key.children.length) return;
    const items = Array.isArray(labels) && labels.length
        ? labels.map(String)
        : String(expected || '')
            .split('; ')
            .map((s) => s.trim())
            .filter(Boolean);
    if (items.length < 2) return;
    const escape = (str) => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    key.innerHTML = `
      <li class="list-none -ml-5 mb-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">Correct selections</li>
      ${items.map((l) => `<li class="text-emerald-900">${escape(l)}</li>`).join('')}
    `;
    key.classList.remove('hidden');
}

function wireSafetyHandlers() {
    const root = document.querySelector('.challenge-gate');
    if (!root) return;
    root.querySelectorAll('.challenge-choice').forEach((btn) => {
        btn.addEventListener('click', () => {
            const ok = btn.getAttribute('data-challenge-correct') === '1';
            finishAttempt(ok, ok ? 'correct' : 'incorrect', undefined, {
                allowRetry: true,
                given: btn.textContent?.trim() || '—',
                prompt: activeSession?.taskName,
                challenge: 'Safety check'
            });
        });
    });
}

/**
 * Choice quizzes with a randomizable pool: optional challenge-level + Random + multi-q.
 * @param {{
 *   kind: 'icp'|'skill-mcq'|'alteplase',
 *   task: object,
 *   poolSize: number,
 *   rebuild: (opts: object) => { quiz: object, html: string }|null
 * }} cfg
 */
function wirePoolChoiceQuiz(cfg) {
    const { kind, task, poolSize, rebuild } = cfg;
    const root = document.querySelector('.challenge-gate');
    if (!root) return;

    initQuizChallengeLevel(poolSize);

    const handleGrade = ({ ok, empty, expectedLabels, given, prompt }) => {
        if (activeSession?.closing) return;
        const expected = activeSession?.quizExpected;
        const meta = {
            allowRetry: true,
            expectedLabels: expectedLabels || activeSession?.quizExpectedLabels,
            given,
            prompt: prompt || activeSession?.quizPrompt || activeSession?.taskName,
            challenge: kind === 'skill-mcq' ? 'Skill MCQ' : String(kind || 'Challenge')
        };
        if (empty) {
            setChallengeFeedback('Select at least one option, then check your answer.');
            return;
        }
        if (!ok) {
            finishAttempt(false, `${kind}-incorrect`, expected, meta);
            return;
        }
        noteQuizCorrectAndMaybeContinue({
            onComplete: () => {
                finishAttempt(true, `${kind}-correct`, expected, meta);
            },
            onNeedNext: () => {
                const next = drawFromQuizDeck(rebuild, { excludeCurrentOnly: false });
                if (!next?.quiz) {
                    finishAttempt(true, `${kind}-correct`, expected, meta);
                    return;
                }
                mountPoolChoiceQuiz(next, task, poolSize, kind);
                setChallengeFeedback(
                    `Correct — ${activeSession.quizCorrect} / ${activeSession.quizTarget}. Next question…`,
                    { ok: true }
                );
                bindChoices();
            }
        });
    };

    const bindChoices = () => {
        const gate = document.querySelector('.challenge-gate');
        if (!gate) return;
        if (kind === 'skill-mcq') {
            wireSkillMcqInteractions(handleGrade);
            return;
        }
        gate.querySelectorAll('.challenge-choice').forEach((btn) => {
            btn.addEventListener('click', () => {
                const ok = btn.getAttribute('data-challenge-correct') === '1';
                handleGrade({
                    ok,
                    given: btn.textContent?.trim() || '—'
                });
            });
        });
    };

    bindChoices();

    if (poolSize > 1) {
        window.poolQuizRandom = () => {
            if (!activeSession || activeSession.closing) return;
            const next = drawFromQuizDeck(rebuild, { excludeCurrentOnly: true });
            if (!next?.quiz) return;
            mountPoolChoiceQuiz(next, task, poolSize, kind);
            setChallengeFeedback('New question loaded — pick an answer.', { ok: true });
            bindChoices();
        };
        cleanupPoolQuizRandom = () => {
            delete window.poolQuizRandom;
        };
    }
}

function mountPoolChoiceQuiz(next, task, poolSize, kind) {
    if (!activeSession || !next?.quiz) return;
    activeSession.quizExpected = next.quiz.expected;
    activeSession.quizExpectedLabels = Array.isArray(next.quiz.expectedLabels)
        ? next.quiz.expectedLabels
        : undefined;
    activeSession.currentQuestionId = next.quiz.questionId || null;
    if (next.quiz.questionId != null) {
        activeSession.quizSeenIds?.add(String(next.quiz.questionId));
    }

    const content = document.querySelector(GameConfig.selectors.modalContent || '#modal-content');
    if (!content) return;
    const levelHost = content.querySelector('[data-challenge-level-root]');
    const selectedLevel = activeSession.quizTarget || readChallengeLevel() || 1;
    const levelHtml = levelHost
        ? levelHost.outerHTML
        : renderChallengeLevelControl(poolSize, selectedLevel);
    content.innerHTML = kind === 'icp'
        ? renderIcpQuizHtml(next.quiz, task?.name, { poolSize, levelHtml })
        : kind === 'alteplase'
            ? renderAlteplaseQuizHtml(next.quiz, task?.name, { poolSize, levelHtml })
            : kind === 'accucheck'
                ? renderAccucheckMcqHtml(next.quiz, task?.name, { poolSize, levelHtml })
                : renderSkillMcqHtml(next.quiz, task?.name, { poolSize, levelHtml });
    syncChallengeModalChrome();

    // Fresh DOM: re-bind or re-lock the challenge-level control
    if (typeof cleanupChallengeLevel === 'function') {
        cleanupChallengeLevel();
        cleanupChallengeLevel = null;
    }
    if ((Number(activeSession.quizCorrect) || 0) > 0) {
        lockChallengeLevelControl();
    } else if (poolSize > 1) {
        cleanupChallengeLevel = wireChallengeLevelControl({
            onChange: (n) => {
                if (!activeSession) return;
                activeSession.quizTarget = n;
            }
        });
        activeSession.quizTarget = readChallengeLevel() || selectedLevel;
    }
    updateChallengeLevelProgress(activeSession.quizCorrect || 0, activeSession.quizTarget || selectedLevel);

    const titleEl = document.querySelector(GameConfig.selectors.modalTitle || '#modal-title');
    if (titleEl && next.quiz.title) titleEl.textContent = next.quiz.title;
}

function finishAttempt(passed, reason, expected, opts = {}) {
    const allowRetry = opts.allowRetry === true;
    if (activeSession?.closing) return;

    const outcomeMeta = {
        given: opts.given,
        prompt: opts.prompt || activeSession?.taskName,
        challenge: opts.challenge || activeSession?.taskName || reason
    };

    if (passed) {
        recordChallengeOutcome({ passed: true, reason, expected, ...outcomeMeta });
        gameState.dispatch('APPEND_SHIFT_LOG', {
            message: activeSession?.admissionQuiz || activeSession?.bedPrep
                ? `Challenge passed: ${activeSession?.taskName || 'task'}`
                : `Challenge passed: ${activeSession?.taskName || 'task'} → performing in slot`,
            timeLabel: String(gameState.getStateSlice('currentTime') ?? '—')
        });
        const statusEl = document.querySelector(GameConfig.selectors.statusMessage);
        if (statusEl && !activeSession?.bedPrep && !activeSession?.codeBluePatientId && !activeSession?.admissionQuiz) {
            statusEl.textContent = `Performing ${activeSession?.taskName || 'task'} in a slot`;
        }
        if (activeSession?.ivPrompt && activeSession?.ivTask) {
            applyIvChallengeResult(activeSession.ivTask, activeSession.ivPrompt);
        }
        if (activeSession?.ivReplace && activeSession?.ivReplaceTask) {
            applyIvReplaceResult(activeSession.ivReplaceTask);
        }
        showPassedAcknowledge(() => {
            endSession({ passed: true, reason });
        });
        return;
    }

    // Wrong: keep modal open so the player can try again (task not started / no slot).
    if (allowRetry && activeSession) {
        if (!activeSession.failLogged) {
            activeSession.failLogged = true;
            recordChallengeOutcome({ passed: false, reason, expected, ...outcomeMeta });
            gameState.dispatch('APPEND_SHIFT_LOG', {
                message: `Challenge incorrect: ${activeSession?.taskName || 'task'} — retry in modal (no slot yet)`,
                timeLabel: String(gameState.getStateSlice('currentTime') ?? '—')
            });
        }
        setChallengeFeedback(
            expected
                ? `Incorrect — expected “${expected}”. Task not started. Try again.`
                : 'Incorrect — task not started. Try again.'
        );
        ensureChallengeAnswerKey(expected, opts.expectedLabels);
        const input = document.querySelector('#med-identity-answer, #accucheck-answer, #iv-answer');
        if (input) {
            input.focus();
            input.select();
        }
        return;
    }

    recordChallengeOutcome({ passed: false, reason, expected, ...outcomeMeta });
    ensureChallengeAnswerKey(expected, opts.expectedLabels);
    gameState.dispatch('APPEND_SHIFT_LOG', {
        message: `Challenge failed: ${activeSession?.taskName || 'task'} (no slot)`,
        timeLabel: String(gameState.getStateSlice('currentTime') ?? '—')
    });
    showFailedAcknowledge(
        () => endSession({ passed: false, reason, expected }),
        challengeIncorrectFeedback(expected)
    );
}

function wireMedIdentityHandlers() {
    const input = document.querySelector('#med-identity-answer');
    if (input) {
        input.focus();
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitMedIdentity();
            }
        });
    }
}

export function submitMedIdentity() {
    if (!activeSession?.medPrompt || activeSession.closing) return;
    const prompt = activeSession.medPrompt;

    if (prompt.mode === 'sata') {
        const selected = readMedIdentitySataSelection();
        if (!selected.length) {
            setChallengeFeedback('Select all that apply, then press Submit.');
            return;
        }
        const ok = checkMedIdentityAnswer(selected, prompt);
        const expectedLabels = ok
            ? undefined
            : revealMedIdentitySataOutcome();
        finishAttempt(
            ok,
            ok ? 'med-identity-correct' : 'med-identity-incorrect',
            prompt.expected,
            {
                allowRetry: true,
                expectedLabels,
                given: selected.join('; '),
                prompt: prompt.prompt || prompt.question || activeSession?.taskName,
                challenge: 'Med identity'
            }
        );
        return;
    }

    const input = document.querySelector('#med-identity-answer');
    const answer = input?.value || '';
    if (!String(answer).trim()) {
        setChallengeFeedback('Enter an answer, then press Submit.');
        input?.focus();
        return;
    }
    const ok = checkMedIdentityAnswer(answer, prompt);
    finishAttempt(
        ok,
        ok ? 'med-identity-correct' : 'med-identity-incorrect',
        prompt.expected,
        {
            allowRetry: true,
            given: answer,
            prompt: prompt.prompt || prompt.question || activeSession?.taskName,
            challenge: 'Med identity'
        }
    );
}

function wireAccucheckHandlers() {
    const input = document.querySelector('#accucheck-answer');
    if (input) {
        input.focus();
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitAccucheck();
            }
        });
    }
}

/**
 * After sliding-scale pass with challenge level > 1: AccuData Inform MCQs.
 * Does not re-init challenge level (preserves quizCorrect / quizTarget).
 */
function continueAccucheckAsMcqPool() {
    if (!activeSession) return;
    const task = activeSession.accucheckTask || {
        metadata: { challenge: 'accucheck' },
        name: activeSession.taskName
    };
    const poolSize = activeSession.quizPoolSize || getAccucheckPoolSize();
    const rebuild = (opts) => {
        const quiz = buildAccucheckMcqQuiz(task, { ...opts, force: true });
        return quiz ? { quiz } : null;
    };
    const next = drawFromQuizDeck(rebuild, { excludeCurrentOnly: false });
    if (!next?.quiz) {
        finishAttempt(true, 'accucheck-correct', activeSession.accucheckPrompt?.expected, {
            allowRetry: true
        });
        return;
    }

    activeSession.accucheckPrompt = null;
    activeSession.accucheckMcq = true;
    activeSession.quizExpected = next.quiz.expected;

    const footer = document.querySelector(GameConfig.selectors.modalFooter || '#modal-footer');
    if (footer) {
        footer.innerHTML = challengeModalFooter({
            showSubmit: false,
            showRandom: poolSize > 1,
            randomHandler: 'poolQuizRandom',
            randomLabel: 'Random'
        });
    }

    mountPoolChoiceQuiz(next, task, poolSize, 'accucheck');
    wireAccucheckMcqChoices(task, poolSize, rebuild);
    setChallengeFeedback(
        `Correct — ${activeSession.quizCorrect} / ${activeSession.quizTarget}. Next question…`,
        { ok: true }
    );
}

function wireAccucheckMcqChoices(task, poolSize, rebuild) {
    const bind = () => {
        const gate = document.querySelector('.challenge-gate');
        if (!gate) return;
        gate.querySelectorAll('.challenge-choice').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (activeSession?.closing) return;
                const ok = btn.getAttribute('data-challenge-correct') === '1';
                const expected = activeSession?.quizExpected;
                if (!ok) {
                    finishAttempt(false, 'accucheck-incorrect', expected, {
                        allowRetry: true,
                        given: btn.textContent?.trim() || '—',
                        prompt: activeSession?.taskName,
                        challenge: 'Accu-Chek'
                    });
                    return;
                }
                noteQuizCorrectAndMaybeContinue({
                    onComplete: () => {
                        finishAttempt(true, 'accucheck-correct', expected, {
                            allowRetry: true,
                            given: btn.textContent?.trim() || '—',
                            challenge: 'Accu-Chek'
                        });
                    },
                    onNeedNext: () => {
                        const next = drawFromQuizDeck(rebuild, { excludeCurrentOnly: false });
                        if (!next?.quiz) {
                            finishAttempt(true, 'accucheck-correct', expected, { allowRetry: true });
                            return;
                        }
                        mountPoolChoiceQuiz(next, task, poolSize, 'accucheck');
                        setChallengeFeedback(
                            `Correct — ${activeSession.quizCorrect} / ${activeSession.quizTarget}. Next question…`,
                            { ok: true }
                        );
                        bind();
                    }
                });
            });
        });
    };
    bind();

    if (poolSize > 1) {
        window.poolQuizRandom = () => {
            if (!activeSession || activeSession.closing) return;
            const next = drawFromQuizDeck(rebuild, { excludeCurrentOnly: true });
            if (!next?.quiz) return;
            mountPoolChoiceQuiz(next, task, poolSize, 'accucheck');
            setChallengeFeedback('New question loaded — pick an answer.', { ok: true });
            bind();
        };
        cleanupPoolQuizRandom = () => {
            delete window.poolQuizRandom;
        };
    }
}

export function submitAccucheck() {
    if (!activeSession?.accucheckPrompt || activeSession.closing) return;
    const input = document.querySelector('#accucheck-answer');
    const answer = input?.value || '';
    if (!String(answer).trim()) {
        setChallengeFeedback('Enter units from the sliding scale, then press Submit.');
        input?.focus();
        return;
    }
    const expected = activeSession.accucheckPrompt.expected;
    const ok = checkAccucheckAnswer(answer, activeSession.accucheckPrompt);
    const meta = {
        allowRetry: true,
        given: answer,
        prompt: activeSession.accucheckPrompt.prompt || activeSession.taskName,
        challenge: 'Accu-Chek'
    };
    if (!ok) {
        finishAttempt(false, 'accucheck-incorrect', expected, meta);
        return;
    }
    noteQuizCorrectAndMaybeContinue({
        onComplete: () => {
            finishAttempt(true, 'accucheck-correct', expected, meta);
        },
        onNeedNext: () => continueAccucheckAsMcqPool()
    });
}

function cheatSafetyHighlight() {
    const root = document.querySelector('.challenge-gate');
    if (!root) return false;
    let found = false;
    root.querySelectorAll('.challenge-choice').forEach((btn) => {
        btn.classList.remove('ring-2', 'ring-amber-400', 'bg-amber-50');
        if (btn.getAttribute('data-challenge-correct') === '1') {
            btn.classList.add('ring-2', 'ring-amber-400', 'bg-amber-50');
            btn.focus();
            found = true;
        }
    });
    return found;
}

/**
 * Practice aid for every challenge modal: fill/highlight the correct answer.
 * Does not submit — player still confirms.
 */
export function cheatChallenge() {
    if (!activeSession || activeSession.closing) return;

    activeSession.cheated = true;
    recordCheatUsed();
    if (activeSession.seqWire?.applyCheat) {
        activeSession.seqWire.applyCheat();
        setChallengeFeedback('Cheat filled/highlighted the answer — press Submit when ready.', { ok: true });
        return;
    }

    if (activeSession.ivPrompt) {
        applyIvCheat(activeSession.ivPrompt);
        setChallengeFeedback('Cheat filled the correct rate — press Submit when ready.', { ok: true });
        return;
    }
    if (activeSession.accucheckPrompt) {
        applyAccucheckCheat(activeSession.accucheckPrompt);
        setChallengeFeedback('Cheat filled the correct units — press Submit when ready.', { ok: true });
        return;
    }
    if (activeSession.accucheckMcq) {
        cheatSafetyHighlight();
        setChallengeFeedback('Cheat highlighted the correct answer — pick it when ready.', { ok: true });
        return;
    }
    if (activeSession.medPrompt) {
        applyMedIdentityCheat(activeSession.medPrompt);
        const sata = activeSession.medPrompt.mode === 'sata';
        setChallengeFeedback(
            sata
                ? 'Cheat checked the correct brand names — press Submit when ready.'
                : 'Cheat filled the correct answer — press Submit when ready.',
            { ok: true }
        );
        return;
    }
    if (activeSession.bedPrep) {
        if (typeof window.bedPrepCheat === 'function') {
            window.bedPrepCheat();
        }
        return;
    }
    if (activeSession.ivpbHang) {
        if (typeof window.ivpbHangCheat === 'function') {
            window.ivpbHangCheat();
        }
        return;
    }
    if (activeSession.ivReplace) {
        if (typeof window.ivReplaceCheat === 'function') {
            window.ivReplaceCheat();
        }
        return;
    }
    if (activeSession.pdSeq) {
        if (typeof window.pdSeqCheat === 'function') {
            window.pdSeqCheat();
        }
        return;
    }
    if (activeSession.codeBluePatientId) {
        if (typeof window.codeBlueCheat === 'function') {
            window.codeBlueCheat();
        }
        return;
    }
    if (activeSession.skillMcq) {
        const filled = applySkillMcqCheat();
        if (filled.ok && filled.cleared) {
            const feedback = document.querySelector('#challenge-feedback');
            if (feedback) {
                feedback.textContent = '';
                feedback.classList.add('hidden');
            }
        } else if (filled.ok) {
            setChallengeFeedback(filled.message, { ok: true });
        }
        return;
    }
    if (
        activeSession.safety
        || activeSession.icpQuiz
        || activeSession.alteplaseQuiz
        || activeSession.admissionQuiz
        || activeSession.sepsisScreen
    ) {
        if (cheatSafetyHighlight()) {
            setChallengeFeedback('Cheat highlighted the correct choice — click it to submit.', { ok: true });
        }
    }
}

/** @deprecated use cheatChallenge */
export function cheatAccucheck() {
    cheatChallenge();
}

export function submitIvChallenge() {
    if (!activeSession?.ivPrompt || activeSession.closing) return;
    const input = document.querySelector('#iv-answer');
    const answer = input?.value || '';
    if (!String(answer).trim()) {
        setChallengeFeedback('Enter the rate, then press Submit.');
        input?.focus();
        return;
    }
    const ok = checkIvAnswer(answer, activeSession.ivPrompt);
    finishAttempt(
        ok,
        ok ? 'iv-correct' : 'iv-incorrect',
        activeSession.ivPrompt.expected,
        {
            allowRetry: true,
            given: answer,
            prompt: activeSession.ivPrompt.prompt || activeSession.taskName,
            challenge: 'IV rate'
        }
    );
}

function wireIvHandlers() {
    const input = document.querySelector('#iv-answer');
    if (input) {
        input.focus();
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitIvChallenge();
            }
        });
    }
}

export function submitChallengeAnswer() {
    if (activeSession?.ivPrompt) {
        submitIvChallenge();
        return;
    }
    if (activeSession?.accucheckPrompt) {
        submitAccucheck();
        return;
    }
    submitMedIdentity();
}

/**
 * Open challenge modal; freezes shift clock via pause source `challenge`.
 * @returns {Promise<{passed:boolean, reason:string, expected?:string}>}
 */
function runClinicalSequenceModal(task, steps, opts = {}) {
    return new Promise((resolve) => {
        const requiredFirstTime = Boolean(opts.requiredFirstTime);
        const firstTimeId = opts.firstTimeId || null;
        let idx = 0;
        let stepWire = null;

        const finishSeq = (passed, reason) => {
            if (stepWire?.cleanup) stepWire.cleanup();
            stepWire = null;
            const cheated = Boolean(activeSession?.cheated);
            if (passed && firstTimeId) {
                markFirstTimeCompleted(firstTimeId, { cheated });
            }
            activeSession = null;
            gameState.dispatch('SET_PAUSE', { paused: false, source: CHALLENGE });
            ModalModule.closeModal({ force: true });
            resolve({ passed, reason, cheated, firstTimeId });
        };

        const mountStep = () => {
            if (stepWire?.cleanup) stepWire.cleanup();
            const step = steps[idx];
            const isChoice = String(step.type || 'choice').toLowerCase() === 'choice';
            activeSession = {
                resolve: (res) => resolve(res),
                taskId: task?.id || null,
                taskName: task?.name || null,
                requiredFirstTime,
                firstTimeId,
                cheated: activeSession?.cheated || false,
                seqStep: step,
                seqWire: null,
                cleanupSeq: () => { if (stepWire?.cleanup) stepWire.cleanup(); }
            };
            gameState.dispatch('SET_PAUSE', { paused: true, source: CHALLENGE });
            ModalModule.openModal({
                title: step.title || task?.name || 'Clinical check',
                content: renderSequenceStepHtml(step, idx, steps.length, task?.name),
                footer: challengeModalFooter({
                    submitLabel: idx === steps.length - 1 ? 'Submit' : 'Next',
                    submitHandler: 'clinicalSeqSubmit',
                    showSubmit: !isChoice,
                    showCheat: true,
                    showCancel: !requiredFirstTime
                }),
                overlay: true,
                persistent: requiredFirstTime
            });

            const evaluate = (val) => {
                const res = gradeSequenceStep(step, val);
                recordChallengeOutcome({
                    passed: res.passed,
                    reason: res.passed ? 'clinical-seq-pass' : 'clinical-seq-fail',
                    expected: res.expected,
                    given: Array.isArray(val) ? val.join(', ') : String(val ?? ''),
                    prompt: step.prompt,
                    challenge: step.title || task?.name || 'Clinical sequence'
                });
                if (!res.passed) {
                    setChallengeFeedback(
                        res.rationale
                            ? `Incorrect — ${res.rationale} Try again.`
                            : 'Incorrect — review and try again.'
                    );
                    return;
                }
                if (typeof step.onPass === 'function') {
                    try { step.onPass({ task, answer: val }); } catch { /* ignore */ }
                }
                setChallengeFeedback(res.rationale ? `Correct! ${res.rationale}` : 'Correct!', { ok: true });
                idx += 1;
                if (idx >= steps.length) {
                    setTimeout(() => finishSeq(true, 'clinical-sequence'), 280);
                } else {
                    setTimeout(mountStep, 280);
                }
            };

            setTimeout(() => {
                stepWire = wireSequenceStepHandlers(step, {
                    onSubmit: (choiceVal) => evaluate(choiceVal),
                    onWrongHotspot: () => {
                        setChallengeFeedback('Not the inner seal — click the two spots along the inner seal.');
                    }
                });
                if (activeSession) activeSession.seqWire = stepWire;
                if (typeof window !== 'undefined') {
                    window.clinicalSeqSubmit = () => {
                        if (!stepWire) return;
                        evaluate(stepWire.readAnswer());
                    };
                }
            }, 0);
        };

        mountStep();
    });
}

export async function runChallengeGate(task) {
    if (activeSession) {
        return { passed: false, reason: 'busy' };
    }
    const ftEntry = resolveFirstTimeMiniGameForTask(task);
    const requiredFirstTime = ftEntry ? isFirstTimeRequired(ftEntry.id, ftEntry) : false;
    const seqSteps = buildQuizSequenceForTask(task);
    const isStandaloneSeq = String(task?.metadata?.challenge || '').toLowerCase() === 'clinical-sequence';

    if (seqSteps.length > 0) {
        const seqRes = await runClinicalSequenceModal(task, seqSteps, {
            requiredFirstTime: isStandaloneSeq ? requiredFirstTime : false,
            firstTimeId: isStandaloneSeq ? ftEntry?.id : null
        });
        if (!seqRes?.passed) return seqRes;
        if (isStandaloneSeq) {
            if (ftEntry?.completion === 'task' && task?.id) {
                gameState.dispatch('COMPLETE_TASK', { taskId: task.id });
                return { ...seqRes, completedDirectly: true };
            }
            return seqRes;
        }
    }

    return new Promise((resolve) => {
        const liveTask = isIvTask(task) ? syncIvTaskMetadata(task) : task;
        const bedPrep = isBedPrepTask(liveTask);
        const ivReplace = !bedPrep && isIvReplaceTask(liveTask);
        const ivpbHang = !bedPrep && !ivReplace && isIvpbTask(liveTask);
        const pdSeq = !bedPrep && !ivReplace && !ivpbHang && isPeritonealDialysisTask(liveTask);

        // Per-run shuffled decks so multi-question challenge levels are not bank order.
        let icpQuiz = null;
        let alteplaseQuiz = null;
        let skillMcq = null;
        let sepsisScreenPrompt = null;
        let quizDeck = null;
        if (!bedPrep && !ivReplace && !ivpbHang && !pdSeq && isIcpTask(liveTask)) {
            quizDeck = beginShuffledQuizDeck(getIcpQuestionIds());
            icpQuiz = buildIcpQuiz(liveTask, { questionId: quizDeck[0] });
        } else if (!bedPrep && !ivReplace && !ivpbHang && !pdSeq && isAlteplaseTask(liveTask)) {
            quizDeck = beginShuffledQuizDeck(getAlteplaseQuestionIds(liveTask));
            alteplaseQuiz = buildAlteplaseQuiz(liveTask, { questionId: quizDeck[0] });
        } else if (!bedPrep && !ivReplace && !ivpbHang && !pdSeq && isSepsisScreenTask(liveTask)) {
            sepsisScreenPrompt = buildSepsisScreenPrompt(liveTask);
        } else if (!bedPrep && !ivReplace && !ivpbHang && !pdSeq && isSkillMcqTask(liveTask)) {
            // Rhythm-strip: opener matches metadata.rhythmPool when set; rest = any strip (boosters).
            quizDeck = buildSkillMcqQuizDeckIds(liveTask);
            skillMcq = quizDeck.length
                ? buildSkillMcqQuiz(liveTask, { questionId: quizDeck[0] })
                : buildSkillMcqQuiz(liveTask);
        }

        const admissionQuiz = !bedPrep && !ivReplace && !ivpbHang && !pdSeq && !icpQuiz && !alteplaseQuiz
            && !skillMcq && !sepsisScreenPrompt
            ? buildAdmissionQuiz(liveTask)
            : null;
        const useIv = !bedPrep && !ivReplace && !ivpbHang && !pdSeq && !icpQuiz && !alteplaseQuiz && !skillMcq
            && !sepsisScreenPrompt && !admissionQuiz && isIvTask(liveTask);
        const ivPrompt = useIv ? buildIvPrompt(liveTask) : null;
        const isMed = !bedPrep && !ivReplace && !ivpbHang && !pdSeq && !icpQuiz && !alteplaseQuiz && !skillMcq
            && !sepsisScreenPrompt && !admissionQuiz && !useIv
            && (!liveTask?.type || String(liveTask.type).toLowerCase() === 'med');
        const useAccucheck = isMed && isAccucheckTask(liveTask);
        const accucheckPrompt = useAccucheck ? buildAccucheckPrompt(liveTask) : null;
        const medPrompt = isMed && !useAccucheck ? buildMedIdentityPrompt(liveTask) : null;
        const useMedQuiz = Boolean(medPrompt);

        activeSession = {
            resolve,
            taskId: liveTask?.id || null,
            taskName: liveTask?.name || null,
            medPrompt: useMedQuiz ? medPrompt : null,
            accucheckPrompt,
            ivPrompt,
            ivTask: useIv ? liveTask : null,
            bedPrep,
            ivReplace,
            ivReplaceTask: ivReplace ? liveTask : null,
            ivpbHang,
            pdSeq,
            icpQuiz: Boolean(icpQuiz),
            alteplaseQuiz: Boolean(alteplaseQuiz),
            skillMcq: Boolean(skillMcq),
            sepsisScreen: Boolean(sepsisScreenPrompt),
            admissionQuiz: Boolean(admissionQuiz),
            quizDeck,
            quizDeckIndex: 0,
            safety: !bedPrep && !ivReplace && !ivpbHang && !pdSeq && !icpQuiz && !alteplaseQuiz && !skillMcq
                && !sepsisScreenPrompt && !admissionQuiz
                && !useIv && !accucheckPrompt && !useMedQuiz
        };

        gameState.dispatch('SET_PAUSE', { paused: true, source: CHALLENGE });

        if (bedPrep) {
            const bedRound = buildBedPrepRound();
            applySituationStill('bed-prep');
            ModalModule.openModal({
                title: 'Bed prep for admission',
                content: renderBedPrepHtml(task?.name, bedRound),
                // Preview first — Submit / Cheat appear after Ready.
                footer: challengeModalFooter({
                    submitLabel: 'Submit gather',
                    submitHandler: 'bedPrepSubmit',
                    showSubmit: false,
                    showCheat: false
                }),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                cleanupBedPrep = wireBedPrepHandlers({
                    round: bedRound,
                    onStarted: () => {
                        revealSequenceChallengeActions({
                            submitLabel: 'Submit gather',
                            submitHandler: 'bedPrepSubmit'
                        });
                    },
                    onDone: ({ passed, reason, expected }) => {
                        finishAttempt(passed, reason, expected);
                    }
                });
            }, 0);
        } else if (ivReplace) {
            const replaceRound = buildIvReplaceRound();
            const lineKind = liveTask?.metadata?.lineKind || liveTask?.metadata?.ivKind || 'fluid';
            ModalModule.openModal({
                title: String(lineKind).toLowerCase() === 'ivpb'
                    ? 'Replace IVPB'
                    : 'Replace IV solution',
                content: renderIvReplaceHtml(
                    liveTask?.metadata?.ivLineName || liveTask?.name,
                    replaceRound,
                    { lineKind }
                ),
                // Preview first — Submit / Cheat appear after Ready.
                footer: challengeModalFooter({
                    submitLabel: 'Submit replace',
                    submitHandler: 'ivReplaceSubmit',
                    showSubmit: false,
                    showCheat: false
                }),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                cleanupIvReplace = wireIvReplaceHandlers({
                    round: replaceRound,
                    onStarted: () => {
                        revealSequenceChallengeActions({
                            submitLabel: 'Submit replace',
                            submitHandler: 'ivReplaceSubmit'
                        });
                    },
                    onDone: ({ passed, reason, expected }) => {
                        finishAttempt(passed, reason, passed ? expected : undefined, { allowRetry: true });
                    }
                });
            }, 0);
        } else if (ivpbHang) {
            const ivpbRound = buildIvpbHangRound();
            ModalModule.openModal({
                title: 'IVPB hang sequence',
                content: renderIvpbHangHtml(liveTask?.name, ivpbRound),
                // Preview first — Submit / Cheat appear after Ready.
                footer: challengeModalFooter({
                    submitLabel: 'Submit next steps',
                    submitHandler: 'ivpbHangSubmit',
                    showSubmit: false,
                    showCheat: false
                }),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                cleanupIvpbHang = wireIvpbHangHandlers({
                    round: ivpbRound,
                    onStarted: () => {
                        revealSequenceChallengeActions({
                            submitLabel: 'Submit next steps',
                            submitHandler: 'ivpbHangSubmit'
                        });
                    },
                    onDone: ({ passed, reason, expected }) => {
                        // On fail, omit expected so retry does not spoil the sequence.
                        finishAttempt(passed, reason, passed ? expected : undefined, { allowRetry: true });
                    }
                });
            }, 0);
        } else if (pdSeq) {
            const pdRound = buildPeritonealDialysisRound();
            ModalModule.openModal({
                title: 'Peritoneal dialysis sequence',
                content: renderPeritonealDialysisHtml(liveTask?.name, pdRound),
                // Preview first — Submit / Cheat appear after Ready.
                footer: challengeModalFooter({
                    submitLabel: 'Submit next steps',
                    submitHandler: 'pdSeqSubmit',
                    showSubmit: false,
                    showCheat: false
                }),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                cleanupPdSeq = wirePeritonealDialysisHandlers({
                    round: pdRound,
                    onStarted: () => {
                        revealSequenceChallengeActions({
                            submitLabel: 'Submit next steps',
                            submitHandler: 'pdSeqSubmit'
                        });
                    },
                    onDone: ({ passed, reason, expected }) => {
                        // On fail, omit expected so retry does not spoil the sequence.
                        finishAttempt(passed, reason, passed ? expected : undefined, { allowRetry: true });
                    }
                });
            }, 0);
        } else if (icpQuiz) {
            const poolSize = getIcpPoolSize();
            activeSession.quizExpected = icpQuiz.expected;
            activeSession.currentQuestionId = icpQuiz.questionId || null;
            ModalModule.openModal({
                title: icpQuiz.title || 'ICP monitoring',
                content: renderIcpQuizHtml(icpQuiz, liveTask?.name, {
                    poolSize,
                    levelHtml: renderChallengeLevelControl(poolSize, 1)
                }),
                footer: challengeModalFooter({
                    showSubmit: false,
                    showRandom: poolSize > 1,
                    randomHandler: 'poolQuizRandom',
                    randomLabel: 'Random'
                }),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                wirePoolChoiceQuiz({
                    kind: 'icp',
                    task: liveTask,
                    poolSize,
                    rebuild: (opts) => {
                        const quiz = buildIcpQuiz(liveTask, opts);
                        return quiz ? { quiz } : null;
                    }
                });
            }, 0);
        } else if (alteplaseQuiz) {
            const poolSize = getAlteplasePoolSize(liveTask);
            activeSession.quizExpected = alteplaseQuiz.expected;
            activeSession.currentQuestionId = alteplaseQuiz.questionId || null;
            ModalModule.openModal({
                title: alteplaseQuiz.title || 'Alteplase (Cathflo) — PICC occlusion',
                content: renderAlteplaseQuizHtml(alteplaseQuiz, liveTask?.name, {
                    poolSize,
                    levelHtml: renderChallengeLevelControl(poolSize, 1)
                }),
                footer: challengeModalFooter({
                    showSubmit: false,
                    showRandom: poolSize > 1,
                    randomHandler: 'poolQuizRandom',
                    randomLabel: 'Random'
                }),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                wirePoolChoiceQuiz({
                    kind: 'alteplase',
                    task: liveTask,
                    poolSize,
                    rebuild: (opts) => {
                        const quiz = buildAlteplaseQuiz(liveTask, opts);
                        return quiz ? { quiz } : null;
                    }
                });
            }, 0);
        } else if (sepsisScreenPrompt) {
            activeSession.quizExpected = sepsisScreenPrompt.expected;
            ModalModule.openModal({
                title: sepsisScreenPrompt.title || 'Sepsis screen (Q4H)',
                content: renderSepsisScreenHtml(sepsisScreenPrompt, liveTask?.name),
                footer: challengeModalFooter({ showSubmit: false }),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                wireSepsisScreenGuideButton(document);
                wireSafetyHandlers();
            }, 0);
        } else if (skillMcq) {
            const skillId = String(liveTask?.metadata?.skillId || '').trim();
            const stripOnly = String(liveTask?.metadata?.kind || '').toLowerCase() === 'rhythm-strip';
            const poolSize = getSkillMcqPoolSize(skillId, stripOnly ? { types: ['image'] } : {});
            activeSession.quizExpected = skillMcq.expected;
            activeSession.quizExpectedLabels = Array.isArray(skillMcq.expectedLabels)
                ? skillMcq.expectedLabels
                : undefined;
            activeSession.currentQuestionId = skillMcq.questionId || null;
            ModalModule.openModal({
                title: skillMcq.title || 'Skill practice',
                content: renderSkillMcqHtml(skillMcq, liveTask?.name, {
                    poolSize,
                    levelHtml: renderChallengeLevelControl(poolSize, 1)
                }),
                footer: challengeModalFooter({
                    showSubmit: false,
                    showRandom: poolSize > 1,
                    randomHandler: 'poolQuizRandom',
                    randomLabel: 'Random'
                }),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                wirePoolChoiceQuiz({
                    kind: 'skill-mcq',
                    task: liveTask,
                    poolSize,
                    rebuild: (opts) => {
                        const quiz = buildSkillMcqQuiz(liveTask, opts);
                        return quiz ? { quiz } : null;
                    }
                });
            }, 0);
        } else if (admissionQuiz) {
            ModalModule.openModal({
                title: admissionQuiz.title || 'Admission challenge',
                content: renderAdmissionQuizHtml(admissionQuiz, liveTask?.name),
                footer: challengeModalFooter({ showSubmit: false }),
                overlay: true,
                persistent: false
            });
            setTimeout(wireSafetyHandlers, 0);
        } else if (ivPrompt) {
            ModalModule.openModal({
                title: ivPrompt.kind === 'heparin-ptt'
                    ? 'Heparin PTT / drip adjust'
                    : ivPrompt.kind === 'iv-check'
                        ? 'IV drip check'
                        : 'IV drip titration',
                content: renderIvChallengeHtml(ivPrompt, liveTask?.name),
                footer: challengeModalFooter(),
                overlay: true,
                persistent: false
            });
            setTimeout(wireIvHandlers, 0);
        } else if (accucheckPrompt) {
            const poolSize = getAccucheckPoolSize();
            const slidingId = getAccucheckSlidingScaleQuestionId();
            const mcqDeck = beginShuffledQuizDeck(getAccucheckMcqQuestionIds());
            activeSession.accucheckTask = liveTask;
            activeSession.quizPoolSize = poolSize;
            activeSession.quizDeck = mcqDeck;
            // -1 so the first drawFromQuizDeck step lands on mcqDeck[0]
            activeSession.quizDeckIndex = -1;
            activeSession.currentQuestionId = slidingId;
            activeSession.quizSeenIds = new Set([slidingId]);
            activeSession.quizExpected = accucheckPrompt.expected;
            ModalModule.openModal({
                title: 'Accucheck / sliding scale / finger stick',
                content: renderAccucheckHtml(accucheckPrompt, {
                    poolSize,
                    levelHtml: renderChallengeLevelControl(poolSize, 1)
                }),
                footer: challengeModalFooter(),
                overlay: true,
                persistent: false
            });
            setTimeout(() => {
                initQuizChallengeLevel(poolSize);
                if (activeSession) {
                    activeSession.quizDeck = mcqDeck;
                    activeSession.quizDeckIndex = -1;
                    activeSession.currentQuestionId = slidingId;
                    activeSession.quizSeenIds = new Set([slidingId]);
                    activeSession.quizExpected = accucheckPrompt.expected;
                }
                wireAccucheckHandlers();
            }, 0);
        } else if (useMedQuiz) {
            ModalModule.openModal({
                title: 'Med identity challenge',
                content: renderMedIdentityHtml(medPrompt, task?.name),
                footer: challengeModalFooter(),
                overlay: true,
                persistent: false
            });
            setTimeout(wireMedIdentityHandlers, 0);
        } else {
            ModalModule.openModal({
                title: 'Perform challenge',
                content: buildSafetyContent(task),
                footer: challengeModalFooter({ showSubmit: false }),
                overlay: true,
                persistent: false
            });
            setTimeout(wireSafetyHandlers, 0);
        }
    });
}

export function cancelChallengeGate() {
    if (!activeSession) {
        ModalModule.closeModal();
        return;
    }
    if (activeSession.requiredFirstTime) {
        setChallengeFeedback('First-time mini game: complete this challenge to continue.');
        return;
    }
    if (activeSession.codeBluePatientId) {
        finishCodeBlue(
            false,
            'cancelled',
            getCodeBlueExpectedCite(),
            activeSession.codeBluePatientId
        );
        return;
    }
    endSession({ passed: false, reason: 'cancelled' });
}

function getCodeBlueExpectedCite() {
    return citeCodeBlueQuestion(activeSession?.codeBlueQuestion);
}

export function isChallengeActive() {
    return Boolean(activeSession);
}

const ChallengeGateModule = {
    runChallengeGate,
    runCodeBlueChallenge,
    cancelChallengeGate,
    isChallengeActive,
    submitMedIdentity,
    submitAccucheck,
    cheatChallenge,
    cheatAccucheck,
    init() {
        window.challengeGateCancel = () => cancelChallengeGate();
        window.challengeGateSubmit = () => submitChallengeAnswer();
        window.challengeGateCheat = () => cheatChallenge();
        window.challengeGateContinue = () => continueAfterAcknowledge();
        gameState.subscribe('codeBlueHook', (hook, prev) => {
            if (!hook?.patientId || hook.resolved) return;
            if (prev?.patientId === hook.patientId && prev?.at === hook.at && !prev?.resolved) {
                return;
            }
            runCodeBlueChallenge(hook);
        });
    }
};

export default ChallengeGateModule;
