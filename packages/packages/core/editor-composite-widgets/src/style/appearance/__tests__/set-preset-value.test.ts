import { ELEMENT_STYLE_CHANGE_EVENT } from '@elementor/editor-elements';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_ID,
} from '../../../closed-structure/__tests__/closed-structure-fixture';
import { type CompositeWidgetPreset } from '../../../types';
import { setPresetValue } from '../set-preset-value';

type UndoableWithUndo = typeof setPresetValue & { undo: () => void };

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
	undoable: jest.fn( ( actions ) => {
		const run = ( payload: unknown ) => {
			const doReturn = actions.do( payload );

			run.undo = () => actions.undo( payload, doReturn );

			return doReturn;
		};

		run.undo = () => {};

		return run;
	} ),
} ) );

const PRESET: CompositeWidgetPreset = {
	id: 'button_style',
	label: 'Button style',
	default: 'filled',
	options: [
		{ id: 'filled', label: 'Filled', styles: { root: { variants: [] } } },
		{ id: 'outline', label: 'Outline', styles: { root: { variants: [] } } },
	],
};

describe( 'setPresetValue', () => {
	let fixture: ClosedStructureFixture;
	let render: jest.Mock;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		render = jest.fn();
		fixture.root.view = { render } as typeof fixture.root.view;
		fixture.root.model.set( 'widget', { id: WIDGET_ID, version: 1, values: { other: 1 } } );
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it( "should store the option in the root's marker, keep its other values and re-render the widget", () => {
		// Arrange
		const onStyleChange = jest.fn();
		window.addEventListener( ELEMENT_STYLE_CHANGE_EVENT, onStyleChange );

		// Act
		setPresetValue( { rootId: fixture.root.id, preset: PRESET, optionId: 'outline' } );

		// Assert
		expect( fixture.root.model.get( 'widget' ) ).toEqual( {
			id: WIDGET_ID,
			version: 1,
			values: { other: 1, presets: { button_style: 'outline' } },
		} );
		expect( render ).toHaveBeenCalledTimes( 1 );
		expect( onStyleChange ).toHaveBeenCalledTimes( 1 );
		expect( runCommandSync ).toHaveBeenCalledWith(
			'document/save/set-is-modified',
			{ status: true },
			{ internal: true }
		);

		window.removeEventListener( ELEMENT_STYLE_CHANGE_EVENT, onStyleChange );
	} );

	it( 'should keep the marker keys it does not know', () => {
		// Arrange
		const config = { duration: { $$type: 'number', value: 3 } };
		fixture.root.model.set( 'widget', { id: WIDGET_ID, version: 1, config } );

		// Act
		setPresetValue( { rootId: fixture.root.id, preset: PRESET, optionId: 'outline' } );

		// Assert
		expect( fixture.root.model.get( 'widget' ) ).toEqual( {
			id: WIDGET_ID,
			version: 1,
			config,
			values: { presets: { button_style: 'outline' } },
		} );
	} );

	it( 'should restore the previous marker on undo', () => {
		// Arrange
		setPresetValue( { rootId: fixture.root.id, preset: PRESET, optionId: 'outline' } );

		// Act
		( setPresetValue as UndoableWithUndo ).undo();

		// Assert
		expect( fixture.root.model.get( 'widget' ) ).toEqual( { id: WIDGET_ID, version: 1, values: { other: 1 } } );
		expect( render ).toHaveBeenCalledTimes( 2 );
	} );
} );
