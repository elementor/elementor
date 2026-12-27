import { createHooksRegistry, createMockElement, setupHooksRegistry } from 'test-utils';

import { registerFieldFocusHandler } from '../field-focus-request';
import { initLockedSelection } from '../init-locked-selection';
import {
	registerStructureLockInlineEditingGuard,
	unregisterStructureLockInlineEditingGuard,
} from '../inline-editing-gate';
import { createStructureLockFixture } from './structure-lock-fixture';

const SELECT = 'document/elements/select';

describe( 'initLockedSelection', () => {
	const hooksRegistry = createHooksRegistry();
	const focusHandler = jest.fn();

	const runHook = ( args: Record< string, unknown > ) => hooksRegistry.getByCommand( SELECT )?.apply( args );

	beforeEach( () => {
		setupHooksRegistry( hooksRegistry );
		registerFieldFocusHandler( focusHandler );

		initLockedSelection();
	} );

	afterEach( () => {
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
} );
