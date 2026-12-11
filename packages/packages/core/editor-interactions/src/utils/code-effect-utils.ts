import { type CodeEffectOption, type CodeEffectProp } from '../types';

const DEFAULT_SELECTED = 0;

export const getSelectedIndex = ( codeEffect: CodeEffectProp ): number => {
	const selected = codeEffect.value.selected?.value ?? DEFAULT_SELECTED;
	const isInRange = Number.isInteger( selected ) && selected >= 0 && selected < codeEffect.value.options.value.length;

	return isInRange ? selected : DEFAULT_SELECTED;
};

export const getSelectedOption = ( codeEffect: CodeEffectProp ): CodeEffectOption | undefined =>
	codeEffect.value.options?.value?.[ getSelectedIndex( codeEffect ) ];
