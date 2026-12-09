import {
	isStructureLockInlineEditingAllowed,
	registerStructureLockInlineEditingGuard,
	unregisterStructureLockInlineEditingGuard,
} from '../inline-editing-gate';
import { createStructureLockFixture } from './structure-lock-fixture';

const PROP = 'title';

describe( 'isStructureLockInlineEditingAllowed', () => {
	const guard = jest.fn();

	afterEach( () => {
		unregisterStructureLockInlineEditingGuard( guard );
		jest.clearAllMocks();
	} );

	it( 'allows an element outside a locked structure without asking the guards', () => {
		// Arrange.
		const { open } = createStructureLockFixture();
		guard.mockReturnValue( false );
		registerStructureLockInlineEditingGuard( guard );

		// Act.
		const result = isStructureLockInlineEditingAllowed( open, PROP );

		// Assert.
		expect( result ).toBe( true );
		expect( guard ).not.toHaveBeenCalled();
	} );

	it( 'allows a locked element when no guard is registered', () => {
		// Arrange.
		const { nested } = createStructureLockFixture();

		// Act.
		const result = isStructureLockInlineEditingAllowed( nested, PROP );

		// Assert.
		expect( result ).toBe( true );
	} );

	it.each( [ true, false ] )( 'follows the guard for a locked element: %s', ( allowed ) => {
		// Arrange.
		const { nested } = createStructureLockFixture();
		guard.mockReturnValue( allowed );
		registerStructureLockInlineEditingGuard( guard );

		// Act.
		const result = isStructureLockInlineEditingAllowed( nested, PROP );

		// Assert.
		expect( result ).toBe( allowed );
		expect( guard ).toHaveBeenCalledWith( { element: nested, prop: PROP } );
	} );
} );
