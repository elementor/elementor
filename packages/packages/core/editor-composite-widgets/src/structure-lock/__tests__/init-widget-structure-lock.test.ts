import { findStructureLockOwner, isInsertionBlockedByStructureLock } from '@elementor/editor-elements';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { initWidgetStructureLock } from '../init-widget-structure-lock';

jest.mock( '@elementor/editor-canvas', () => ( {
	registerFieldFocusHandler: jest.fn(),
	registerStructureLockBypassOrigin: jest.fn(),
	registerStructureLockInlineEditingGuard: jest.fn(),
	registerStructureLockUi: jest.fn(),
} ) );
jest.mock( '../init-locked-widget-slots' );

describe( 'slots of a locked widget', () => {
	let fixture: ClosedStructureFixture;

	beforeAll( () => {
		initWidgetStructureLock();
	} );

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		fixture.root.model.set( 'structure_locked', true );
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it.each( [ 'slot', 'slotChild', 'nestedRoot' ] as const )( 'opens the lock for %s', ( name ) => {
		// Act & Assert.
		expect( findStructureLockOwner( fixture[ name ] ) ).toBeNull();
		expect( isInsertionBlockedByStructureLock( fixture[ name ] ) ).toBe( false );
	} );

	it( 'keeps the other parts locked', () => {
		// Act & Assert.
		expect( findStructureLockOwner( fixture.label ) ).toBe( fixture.root );
		expect( isInsertionBlockedByStructureLock( fixture.root ) ).toBe( true );
	} );

	it( 'keeps the parts of a locked widget inside the slot locked by that widget', () => {
		// Arrange.
		fixture.nestedRoot.model.set( 'structure_locked', true );

		// Act & Assert.
		expect( findStructureLockOwner( fixture.nestedPart ) ).toBe( fixture.nestedRoot );
	} );

	it( 'keeps a slot locked by a container around the widget', () => {
		// Arrange.
		fixture.document.model.set( 'structure_locked', true );

		// Act & Assert.
		expect( findStructureLockOwner( fixture.slotChild ) ).toBe( fixture.document );
	} );
} );
