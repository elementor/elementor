import { createHooksRegistry, setupHooksRegistry } from 'test-utils';
import { notify } from '@elementor/editor-notifications';

import { initLockedInsertion, registerStructureLockBypassOrigin } from '../init-locked-insertion';
import { createStructureLockFixture } from './structure-lock-fixture';

jest.mock( '@elementor/editor-notifications' );

const DROP = 'preview/drop';
const CREATE = 'document/elements/create';
const PASTE = 'document/elements/paste';
const MOVE = 'document/elements/move';
const BYPASS_ORIGIN = 'test-structure-origin';
const NOTIFICATION_ID = 'structure-locked';

describe( 'initLockedInsertion', () => {
	const hooksRegistry = createHooksRegistry();

	const runHook = ( command: string, args: Record< string, unknown > ) =>
		hooksRegistry.getByCommand( command )?.apply( args );

	let unregisterBypassOrigin: () => void;

	beforeEach( () => {
		setupHooksRegistry( hooksRegistry );
		unregisterBypassOrigin = registerStructureLockBypassOrigin( BYPASS_ORIGIN );

		initLockedInsertion();
	} );

	afterEach( () => {
		unregisterBypassOrigin();
		jest.clearAllMocks();
	} );

	it.each( [ DROP, CREATE, PASTE ] )( 'blocks %s into a locked container and notifies', ( command ) => {
		// Arrange.
		const { locked } = createStructureLockFixture();

		// Act.
		const result = runHook( command, { container: locked } );

		// Assert.
		expect( result ).toBe( false );
		expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: NOTIFICATION_ID } ) );
	} );

	it.each( [ DROP, CREATE, PASTE ] )( 'blocks %s into an element inside a locked container', ( command ) => {
		// Arrange.
		const { part } = createStructureLockFixture();

		// Act.
		const result = runHook( command, { container: part } );

		// Assert.
		expect( result ).toBe( false );
	} );

	it.each( [ DROP, CREATE, PASTE ] )( 'allows %s outside a locked structure', ( command ) => {
		// Arrange.
		const { open } = createStructureLockFixture();

		// Act.
		const result = runHook( command, { container: open } );

		// Assert.
		expect( result ).toBe( true );
		expect( notify ).not.toHaveBeenCalled();
	} );

	it( 'allows creating inside a container once it is unlocked', () => {
		// Arrange.
		const { locked } = createStructureLockFixture();
		locked.model.set( 'structure_locked', false );

		// Act.
		const result = runHook( CREATE, { container: locked } );

		// Assert.
		expect( result ).toBe( true );
	} );

	it( 'blocks moving an element into a locked container', () => {
		// Arrange.
		const { locked, open } = createStructureLockFixture();

		// Act.
		const result = runHook( MOVE, { container: open, target: locked } );

		// Assert.
		expect( result ).toBe( false );
	} );

	it( 'blocks moving an element out of a locked container', () => {
		// Arrange.
		const { part, page } = createStructureLockFixture();

		// Act.
		const result = runHook( MOVE, { container: part, target: page } );

		// Assert.
		expect( result ).toBe( false );
	} );

	it( 'allows moving the locked container itself', () => {
		// Arrange.
		const { locked, page } = createStructureLockFixture();

		// Act.
		const result = runHook( MOVE, { container: locked, target: page } );

		// Assert.
		expect( result ).toBe( true );
	} );

	it( 'lets a registered origin edit a locked structure', () => {
		// Arrange.
		const { locked } = createStructureLockFixture();

		// Act.
		const result = runHook( CREATE, { container: locked, options: { origin: BYPASS_ORIGIN } } );

		// Assert.
		expect( result ).toBe( true );
	} );

	it( 'blocks an origin again once it is unregistered', () => {
		// Arrange.
		const { locked } = createStructureLockFixture();
		unregisterBypassOrigin();

		// Act.
		const result = runHook( CREATE, { container: locked, options: { origin: BYPASS_ORIGIN } } );

		// Assert.
		expect( result ).toBe( false );
	} );
} );
