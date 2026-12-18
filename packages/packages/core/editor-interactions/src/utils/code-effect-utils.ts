import { type CodeEffectEntity } from '../api/code-effects-api';
import { type CodeEffectProp } from '../types';

export const getCodeEffectRef = ( codeEffect: CodeEffectProp | undefined ): string | undefined =>
	codeEffect?.value?.ref?.value;

export const getCodeEffectEntityName = (
	codeEffect: CodeEffectProp | undefined,
	entities: CodeEffectEntity[]
): string | undefined => {
	const ref = getCodeEffectRef( codeEffect );

	if ( ! ref ) {
		return undefined;
	}

	return entities.find( ( entity ) => entity.id === ref )?.name;
};
