import { type CodeEffectProp } from '../../types';
import { getCodeEffectEntityName, getCodeEffectRef } from '../code-effect-utils';

describe( 'code-effect-utils', () => {
	const codeEffect: CodeEffectProp = {
		$$type: 'code-effect',
		value: {
			ref: { $$type: 'string', value: 'ce-abc' },
		},
	};

	it( 'reads ref from element code effect prop', () => {
		expect( getCodeEffectRef( codeEffect ) ).toBe( 'ce-abc' );
	} );

	it( 'resolves entity name by ref', () => {
		const name = getCodeEffectEntityName( codeEffect, [
			{
				id: 'ce-abc',
				name: 'Bounce',
				code: '() => {}',
				fx_version: 1,
				params: [],
				scope: 'global',
				document_id: null,
				hash: 'x',
			},
		] );

		expect( name ).toBe( 'Bounce' );
	} );
} );
