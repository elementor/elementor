import { getInteractionsConfig } from './get-interactions-config';
import { CODE_EFFECT } from './prop-value-utils';

export const isCodeEffectOnlyTrigger = ( trigger: string ): boolean =>
	!! getInteractionsConfig().constants?.codeEffectOnlyTriggers?.includes( trigger );

export const resolveTrigger = ( trigger: string, effect: string, fallbackTrigger: string ): string =>
	effect !== CODE_EFFECT && isCodeEffectOnlyTrigger( trigger ) ? fallbackTrigger : trigger;
