/**
 * Composable clinical quiz sequence rules & shared step templates (E14.M1).
 * Later milestones append conditional rules here (Zosyn, DUPLEX, Carpuject, NPO, etc.).
 */
export const clinicalSequenceConfig = {
  /**
   * Conditional rules evaluated for every task in runChallengeGate().
   * Each rule: { id, enabledFlag?, match(task, ctx), buildSteps(task, ctx) => Step[] }
   */
  rules: []
};

export function registerClinicalQuizRule(rule) {
  if (!rule?.id) return;
  const idx = clinicalSequenceConfig.rules.findIndex((r) => r.id === rule.id);
  if (idx >= 0) {
    clinicalSequenceConfig.rules[idx] = rule;
  } else {
    clinicalSequenceConfig.rules.push(rule);
  }
}

export default clinicalSequenceConfig;
