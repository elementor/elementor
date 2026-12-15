import { createMockElement } from 'test-utils';
import { type V1Element } from '@elementor/editor-elements';

export type StructureLockFixture = {
	page: V1Element;
	locked: V1Element;
	part: V1Element;
	nested: V1Element;
	open: V1Element;
};

export function createStructureLockFixture(): StructureLockFixture {
	const page = createMockElement( { model: { id: 'page', elType: 'e-flexbox' } } );
	const locked = createMockElement( {
		model: { id: 'locked', elType: 'e-flexbox', structure_locked: true },
		parent: page,
	} );
	const part = createMockElement( { model: { id: 'part', elType: 'e-div-block' }, parent: locked } );
	const nested = createMockElement( { model: { id: 'nested', elType: 'widget' }, parent: part } );
	const open = createMockElement( { model: { id: 'open', elType: 'e-div-block' }, parent: page } );

	return { page, locked, part, nested, open };
}
