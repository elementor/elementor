import { createHooksRegistry, createMockElement, setupHooksRegistry } from 'test-utils';
import {
	getContainer,
	getSelectedElements,
	STRUCTURE_LOCK_CHANGE_EVENT,
	type V1Element,
} from '@elementor/editor-elements';
import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';

import { registerFieldFocusHandler } from '../field-focus-request';
import { initLockedSelection } from '../init-locked-selection';
import {
	registerStructureLockInlineEditingGuard,
	unregisterStructureLockInlineEditingGuard,
} from '../inline-editing-gate';
import { createStructureLockFixture } from './structure-lock-fixture';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getContainer: jest.fn(),
	getSelectedElements: jest.fn( () => [] ),
} ) );

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommand: jest.fn(),
} ) );

const SELECT = 'document/elements/select';

describe( 'initLockedSelection', () => {
	const hooksRegistry = createHooksRegistry();
	const focusHandler = jest.fn();
	let addEventListenerSpy: jest.SpyInstance;

	const runHook = ( args: Record< string, unknown > ) => hooksRegistry.getByCommand( SELECT )?.apply( args );

	const mockSelection = ( containers: V1Element[] ) => {
		jest.mocked( getSelectedElements ).mockReturnValue(
			containers.map( ( container ) => ( { id: container.id, type: 'widget' } ) )
		);
		jest.mocked( getContainer ).mockImplementation(
			( id ) => containers.find( ( container ) => container.id === id ) ?? null
		);
	};

	const dispatchLockChange = ( elementId: string, locked: boolean ) => {
		window.dispatchEvent( new CustomEvent( STRUCTURE_LOCK_CHANGE_EVENT, { detail: { elementId, locked } } ) );
	};

	beforeEach( () => {
		setupHooksRegistry( hooksRegistry );
		registerFieldFocusHandler( focusHandler );
		addEventListenerSpy = jest.spyOn( window, 'addEventListener' );

		initLockedSelection();
	} );

	afterEach( () => {
		addEventListenerSpy.mock.calls.forEach( ( [ type, listener ] ) =>
			window.removeEventListener( type, listener )
		);
		addEventListenerSpy.mockRestore();
		registerFieldFocusHandler( null );
		jest.clearAllMocks();
	} );

	it( 'selects the locked container instead of a nested element and requests the field focus', () => {
		// Arrange.
		const { locked, nested } = createStructureLockFixture();
		const args = { container: nested };

		// Act.
		const result = runHook( args );

		// Assert.
		expect( result ).toBe( true );
		expect( args.container ).toBe( locked );
		expect( focusHandler ).toHaveBeenCalledWith( { ownerId: locked.id, targetId: nested.id } );
	} );

	it( 'selects the locked container without requesting the field focus for an inline-editable element', () => {
		// Arrange.
		const { locked, part } = createStructureLockFixture();
		const heading = createMockElement( {
			model: { id: 'heading', elType: 'widget', widgetType: 'e-heading' },
			settings: { title: { $$type: 'string', value: 'Title' } },
			parent: part,
		} );
		const args = { container: heading };

		// Act.
		runHook( args );

		// Assert.
		expect( args.container ).toBe( locked );
		expect( focusHandler ).not.toHaveBeenCalled();
	} );

	it( 'requests the field focus for a text element whose inline editing the lock disallows', () => {
		// Arrange.
		const { locked, part } = createStructureLockFixture();
		const heading = createMockElement( {
			model: { id: 'heading', elType: 'widget', widgetType: 'e-heading' },
			settings: { title: { $$type: 'string', value: 'Title' } },
			parent: part,
		} );
		const denyGuard = () => false;
		registerStructureLockInlineEditingGuard( denyGuard );
		const args = { container: heading };

		// Act.
		runHook( args );
		unregisterStructureLockInlineEditingGuard( denyGuard );

		// Assert.
		expect( args.container ).toBe( locked );
		expect( focusHandler ).toHaveBeenCalledWith( { ownerId: locked.id, targetId: heading.id } );
	} );

	it( 'keeps the selection of the locked container itself', () => {
		// Arrange.
		const { locked } = createStructureLockFixture();
		const args = { container: locked };

		// Act.
		runHook( args );

		// Assert.
		expect( args.container ).toBe( locked );
		expect( focusHandler ).not.toHaveBeenCalled();
	} );

	it( 'keeps the selection of an element outside a locked structure', () => {
		// Arrange.
		const { open } = createStructureLockFixture();
		const args = { container: open };

		// Act.
		runHook( args );

		// Assert.
		expect( args.container ).toBe( open );
	} );

	it( 'selects a nested element once its container is unlocked', () => {
		// Arrange.
		const { locked, nested } = createStructureLockFixture();
		locked.model.set( 'structure_locked', false );
		const args = { container: nested };

		// Act.
		runHook( args );

		// Assert.
		expect( args.container ).toBe( nested );
	} );

	it( 'redirects every container of a multi-selection without duplicates', () => {
		// Arrange.
		const { locked, part, nested, open } = createStructureLockFixture();
		const args = { containers: [ part, nested, open ] };

		// Act.
		runHook( args );

		// Assert.
		expect( args.containers ).toEqual( [ locked, open ] );
	} );

	it( 'reselects a nested selection when its container gets locked', () => {
		// Arrange.
		const { locked, nested } = createStructureLockFixture();
		mockSelection( [ nested ] );

		// Act.
		dispatchLockChange( locked.id, true );

		// Assert.
		expect( runCommand ).toHaveBeenCalledWith( SELECT, { containers: [ nested ] } );
	} );

	it( 'keeps the selection when a container gets unlocked', () => {
		// Arrange.
		const { locked, nested } = createStructureLockFixture();
		locked.model.set( 'structure_locked', false );
		mockSelection( [ nested ] );

		// Act.
		dispatchLockChange( locked.id, false );

		// Assert.
		expect( runCommand ).not.toHaveBeenCalled();
	} );

	it( 'keeps a selection outside the locked container', () => {
		// Arrange.
		const { locked, open } = createStructureLockFixture();
		mockSelection( [ locked, open ] );

		// Act.
		dispatchLockChange( locked.id, true );

		// Assert.
		expect( runCommand ).not.toHaveBeenCalled();
	} );
} );
