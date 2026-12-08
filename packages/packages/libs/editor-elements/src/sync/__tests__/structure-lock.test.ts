import { createMockElement } from 'test-utils';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { getContainer } from '../get-container';
import {
	findStructureLockOwner,
	isContainerStructureLocked,
	isInsertionBlockedByStructureLock,
	isInsideStructureLock,
	STRUCTURE_LOCK_CHANGE_EVENT,
	updateElementStructureLocked,
} from '../structure-lock';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
} ) );

jest.mock( '../get-container' );

function createTree( { outerLocked = false, innerLocked = false } = {} ) {
	const outer = createMockElement( { model: { id: 'outer', elType: 'e-flexbox', structure_locked: outerLocked } } );
	const inner = createMockElement( {
		model: { id: 'inner', elType: 'e-div-block', structure_locked: innerLocked },
		parent: outer,
	} );
	const leaf = createMockElement( { model: { id: 'leaf', elType: 'widget' }, parent: inner } );

	return { outer, inner, leaf };
}

describe( 'isContainerStructureLocked', () => {
	it.each( [
		[ 'true', true, true ],
		[ 'false', false, false ],
		[ 'a string', 'true', false ],
		[ 'absent', undefined, false ],
	] )( 'returns the expected value for %s', ( _, value, expected ) => {
		// Arrange.
		const container = createMockElement( { model: { structure_locked: value as never } } );

		// Act.
		const result = isContainerStructureLocked( container );

		// Assert.
		expect( result ).toBe( expected );
	} );
} );

describe( 'findStructureLockOwner', () => {
	it( 'returns null when no ancestor is locked', () => {
		// Arrange.
		const { leaf } = createTree();

		// Act.
		const result = findStructureLockOwner( leaf );

		// Assert.
		expect( result ).toBeNull();
	} );

	it( 'returns the outermost locked ancestor', () => {
		// Arrange.
		const { outer, leaf } = createTree( { outerLocked: true, innerLocked: true } );

		// Act.
		const result = findStructureLockOwner( leaf );

		// Assert.
		expect( result ).toBe( outer );
	} );

	it( 'does not count the element itself', () => {
		// Arrange.
		const { outer } = createTree( { outerLocked: true } );

		// Act.
		const result = findStructureLockOwner( outer );

		// Assert.
		expect( result ).toBeNull();
	} );
} );

describe( 'isInsideStructureLock', () => {
	it( 'is false for the lock owner itself', () => {
		// Arrange.
		const { outer } = createTree( { outerLocked: true } );

		// Act & Assert.
		expect( isInsideStructureLock( outer ) ).toBe( false );
	} );

	it( 'is true for descendants of a locked container, including nested locked ones', () => {
		// Arrange.
		const { inner, leaf } = createTree( { outerLocked: true, innerLocked: true } );

		// Act & Assert.
		expect( isInsideStructureLock( inner ) ).toBe( true );
		expect( isInsideStructureLock( leaf ) ).toBe( true );
	} );

	it( 'is false in an unlocked tree', () => {
		// Arrange.
		const { leaf } = createTree();

		// Act & Assert.
		expect( isInsideStructureLock( leaf ) ).toBe( false );
	} );
} );

describe( 'isInsertionBlockedByStructureLock', () => {
	it( 'blocks insertion into a locked container and its descendants', () => {
		// Arrange.
		const { outer, inner } = createTree( { outerLocked: true } );

		// Act & Assert.
		expect( isInsertionBlockedByStructureLock( outer ) ).toBe( true );
		expect( isInsertionBlockedByStructureLock( inner ) ).toBe( true );
	} );

	it( 'allows insertion into an unlocked tree', () => {
		// Arrange.
		const { inner } = createTree();

		// Act & Assert.
		expect( isInsertionBlockedByStructureLock( inner ) ).toBe( false );
	} );
} );

describe( 'updateElementStructureLocked', () => {
	it( 'sets the lock, announces the change and marks the document as modified', () => {
		// Arrange.
		const container = createMockElement( { model: { id: 'outer' } } );
		const listener = jest.fn();

		jest.mocked( getContainer ).mockReturnValue( container );
		window.addEventListener( STRUCTURE_LOCK_CHANGE_EVENT, listener );

		// Act.
		updateElementStructureLocked( { elementId: 'outer', locked: true } );

		// Assert.
		expect( isContainerStructureLocked( container ) ).toBe( true );
		expect( listener ).toHaveBeenCalledWith(
			expect.objectContaining( { detail: { elementId: 'outer', locked: true } } )
		);
		expect( runCommandSync ).toHaveBeenCalledWith(
			'document/save/set-is-modified',
			{ status: true },
			{ internal: true }
		);

		window.removeEventListener( STRUCTURE_LOCK_CHANGE_EVENT, listener );
	} );

	it( 'throws when the element does not exist', () => {
		// Arrange.
		jest.mocked( getContainer ).mockReturnValue( null );

		// Act & Assert.
		expect( () => updateElementStructureLocked( { elementId: 'missing', locked: true } ) ).toThrow();
	} );
} );
