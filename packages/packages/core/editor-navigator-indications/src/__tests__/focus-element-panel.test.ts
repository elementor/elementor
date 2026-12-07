import { getSessionStorageItem } from '@elementor/session';

import { focusElementPanel } from '../legacy/focus-element-panel';
import { type LegacyModel, type LegacyWindow } from '../legacy/types';

const key = ( id: string, name: string ) => `elementor/editor-state/${ id }/${ name }`;

describe( 'focusElementPanel', () => {
	const run = jest.fn();
	const trigger = jest.fn();
	const model = { get: jest.fn(), trigger } as LegacyModel;

	beforeEach( () => {
		( window as LegacyWindow ).$e = { run };
	} );

	afterEach( () => {
		delete ( window as LegacyWindow ).$e;
		sessionStorage.clear();
		jest.clearAllMocks();
	} );

	it( 'stores the panel state the editing panel reads when it opens the element', () => {
		// Act.
		focusElementPanel( model, { elementId: 'e1', tab: 'style', styleId: 's1', sectionTitle: 'Custom CSS' } );

		// Assert.
		expect( getSessionStorageItem( key( 'e1', 'tab' ) ) ).toBe( 'style' );
		expect( getSessionStorageItem( key( 'e1', 'active-style-id' ) ) ).toBe( 's1' );
		expect( getSessionStorageItem( key( 'e1', 'Custom CSS' ) ) ).toBe( true );
	} );

	it( 'deselects before selecting, so an element that is already open mounts its panel again', () => {
		// Act.
		focusElementPanel( model, { elementId: 'e1', tab: 'interactions' } );

		// Assert.
		expect( run ).toHaveBeenCalledWith( 'document/elements/deselect-all' );
		expect( trigger ).toHaveBeenCalledWith( 'request:edit', { scrollIntoView: true } );
		expect( run.mock.invocationCallOrder[ 0 ] ).toBeLessThan( trigger.mock.invocationCallOrder[ 0 ] );
	} );
} );
