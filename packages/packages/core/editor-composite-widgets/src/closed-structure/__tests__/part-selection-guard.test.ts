import { createHooksRegistry, setupHooksRegistry } from 'test-utils';
import { notify } from '@elementor/editor-notifications';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { initPartSelectionGuard } from '../part-selection-guard';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from './closed-structure-fixture';

jest.mock( '@elementor/editor-notifications' );

const SELECT = 'document/elements/select';

describe( 'initPartSelectionGuard', () => {
	const hooksRegistry = createHooksRegistry();
	let fixture: ClosedStructureFixture;

	const runHook = ( args: Record< string, unknown > ) => hooksRegistry.getByCommand( SELECT )?.apply( args );

	beforeEach( () => {
		setupHooksRegistry( hooksRegistry );
		fixture = setupClosedStructureFixture();

		initPartSelectionGuard();
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
		jest.clearAllMocks();
	} );

	it( 'allows selecting a part when the widget allows editing its parts', () => {
		// Act.
		const result = runHook( { container: fixture.label } );

		// Assert.
		expect( result ).toBe( true );
		expect( notify ).not.toHaveBeenCalled();
	} );

	describe( 'when the widget does not allow editing its parts', () => {
		beforeEach( () => {
			setCompositeWidgetDefinitions( { [ WIDGET_ID ]: { ...WIDGET_DEFINITION, parts_editable: false } } );
		} );

		it( 'blocks selecting a part and notifies', () => {
			// Act.
			const result = runHook( { container: fixture.label } );

			// Assert.
			expect( result ).toBe( false );
			expect( notify ).toHaveBeenCalledWith( expect.objectContaining( { id: 'composite-widget-parts-locked' } ) );
		} );

		it.each( [
			[ 'the widget root', 'root' ],
			[ 'slot content', 'slotChild' ],
			[ 'a page element', 'page' ],
		] as const )( 'allows selecting %s', ( _, elementKey ) => {
			// Act.
			const result = runHook( { container: fixture[ elementKey ] } );

			// Assert.
			expect( result ).toBe( true );
		} );
	} );
} );
